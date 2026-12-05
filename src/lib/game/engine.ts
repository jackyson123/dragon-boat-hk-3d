/**
 * The race itself: speed, lanes, course items, rivals, lives and scoring.
 * No DOM and no Three.js here, so the whole simulation is unit-testable.
 */

import {
  CRUISE,
  FEVER_CRUISE_BONUS,
  FEVER_STROKE_BONUS,
  HAZARD_SLOW,
  LANE_COUNT,
  LANTERN_PUSH,
  RIVALS,
  SCORE,
  SPEED_PULL,
  START_LANE,
  STROKE_GOOD,
  STROKE_PERFECT,
  WAKE_SLOW,
  modeById,
  type ItemKind,
  type ModeId,
  type SkinId,
  type ModeSpec,
} from "./constants";
import { mulberry32, range, type Rng } from "./rng";
import {
  RhythmTrack,
  StrokeCounter,
  applyJudgement,
  emptyScore,
  tickScore,
  type Judgement,
  type PressOutcome,
  type ScoreState,
} from "./rhythm";

export type FinishReason = "finish" | "time" | "sunk";

export type CourseItem = {
  id: number;
  kind: ItemKind;
  /** Leftmost lane the item occupies. */
  lane: number;
  /** Number of lanes it blocks (1 for buoys/lanterns, 2 for a ferry wake). */
  span: number;
  /** Distance down the course where the boat meets it. */
  d: number;
  phase: number;
  taken: boolean;
};

export type Rival = {
  id: string;
  name: string;
  skin: SkinId;
  lane: number;
  distance: number;
  speed: number;
  base: number;
  surgeRate: number;
  surgePhase: number;
  finishTime: number | null;
};

export type RivalView = {
  id: string;
  name: string;
  skin: SkinId;
  lane: number;
  distance: number;
  gap: number;
  finished: boolean;
};

export type RunEvent =
  | {
      type: "judge";
      judgement: Judgement;
      points: number;
      combo: number;
      multiplier: number;
      fever: boolean;
      wild: boolean;
      deltaMs: number;
    }
  | { type: "fever"; started: boolean }
  | { type: "pickup"; points: number }
  | { type: "hazard"; kind: "buoy" | "wake"; lives: number; lane: number }
  | { type: "finish"; reason: FinishReason; place: number; time: number; score: number };

export type RunSnapshot = {
  mode: ModeId;
  modeName: string;
  distance: number;
  goal: number | null;
  remaining: number | null;
  elapsed: number;
  speed: number;
  lane: number;
  laneFloat: number;
  rank: number;
  rivals: RivalView[];
  score: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  fever: boolean;
  feverLeft: number;
  charge: number;
  perfects: number;
  goods: number;
  misses: number;
  hits: number;
  spm: number;
  bpm: number;
  lives: number;
  maxLives: number;
  countdown: number;
  beatPhase: number;
  lastJudgement: Judgement | null;
  lastJudgementAge: number;
  finished: boolean;
  place: number;
  reason: FinishReason | null;
};

const MAX_STEP = 1 / 60;

export class RunEngine {
  readonly mode: ModeSpec;
  readonly seed: number;
  readonly rhythm: RhythmTrack;
  readonly state: ScoreState = emptyScore();
  readonly rivals: Rival[] = [];

  private readonly rng: Rng;
  private readonly strokes = new StrokeCounter();
  private readonly events: RunEvent[] = [];
  private readonly items: CourseItem[] = [];

  private time = 0;
  private distance = 0;
  private speed = 4.2;
  private lane = START_LANE;
  private laneFloat = START_LANE;
  private hull: number;
  private hits = 0;
  private itemSeq = 0;
  private nextSpawnD = 92;
  private lastHazardLane = -1;
  private finished = false;
  private reason: FinishReason | null = null;
  private place = 0;
  private finishTime = 0;
  private lastJudgement: Judgement | null = null;
  private lastJudgementAt = -10;
  private lastBeatIndex = -1;

  constructor(config: { mode: ModeId; skin: SkinId; seed: number }) {
    this.mode = modeById(config.mode);
    this.seed = config.seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.rhythm = new RhythmTrack(this.mode.bpm);
    this.hull = this.mode.lives;

    if (this.mode.rivals > 0) {
      const lanes = [1, 3, 4, 0, 2];
      for (let i = 0; i < Math.min(this.mode.rivals, RIVALS.length); i += 1) {
        const spec = RIVALS[i];
        this.rivals.push({
          id: spec.id,
          name: spec.name,
          skin: spec.skin,
          lane: lanes[i % lanes.length],
          distance: 0,
          speed: 6.4,
          base: spec.base,
          surgeRate: 0.55 + i * 0.17,
          surgePhase: i * 1.7,
          finishTime: null,
        });
      }
    }
    this.ensureCourse();
  }

  /** Simulated seconds since the start (pauses do not advance this). */
  get elapsed(): number {
    return this.time;
  }

  get courseItems(): readonly CourseItem[] {
    return this.items;
  }

  drain(): RunEvent[] {
    return this.events.splice(0, this.events.length);
  }

  /** Fixed-step advance so physics stay identical across frame rates. */
  update(dt: number): void {
    if (this.finished || dt <= 0) return;
    let left = Math.min(dt, 0.5);
    while (left > 0) {
      const step = Math.min(MAX_STEP, left);
      this.step(step);
      left -= step;
      if (this.finished) return;
    }
  }

  advance(seconds: number): void {
    let left = seconds;
    while (left > 0 && !this.finished) {
      const step = Math.min(0.25, left);
      this.update(step);
      left -= step;
    }
  }

  press(): (PressOutcome & { points: number; combo: number; multiplier: number }) | null {
    if (this.finished) return null;
    const outcome = this.rhythm.press(this.time);
    if (!outcome) return null;

    // Beats that expired before this tap break the combo silently.
    outcome.skipped.forEach(() => this.applyMiss());
    if (outcome.wild) {
      this.applyMiss(outcome.deltaMs);
      return { ...outcome, points: 0, combo: 0, multiplier: 1 };
    }

    const result = applyJudgement(this.state, outcome.judgement);
    if (outcome.judgement === "perfect") {
      this.speed += STROKE_PERFECT + (this.state.fever ? FEVER_STROKE_BONUS : 0);
    } else if (outcome.judgement === "good") {
      this.speed += STROKE_GOOD + (this.state.fever ? FEVER_STROKE_BONUS * 0.6 : 0);
    }
    this.strokes.hit(this.time);
    this.lastJudgement = outcome.judgement;
    this.lastJudgementAt = this.time;
    this.events.push({
      type: "judge",
      judgement: outcome.judgement,
      points: result.points,
      combo: result.combo,
      multiplier: result.multiplier,
      fever: this.state.fever,
      wild: false,
      deltaMs: outcome.deltaMs,
    });
    if (result.feverStarted) this.events.push({ type: "fever", started: true });
    return {
      ...outcome,
      points: result.points,
      combo: result.combo,
      multiplier: result.multiplier,
    };
  }

  steer(direction: -1 | 1): number {
    if (this.finished) return this.lane;
    this.lane = Math.max(0, Math.min(LANE_COUNT - 1, this.lane + direction));
    return this.lane;
  }

  setLane(lane: number): void {
    this.lane = Math.max(0, Math.min(LANE_COUNT - 1, Math.round(lane)));
  }

  snapshot(): RunSnapshot {
    const goal = this.mode.distance;
    const remaining = this.mode.seconds === null ? null : Math.max(0, this.mode.seconds - this.time);
    const total = Math.round(this.state.points + this.distance * SCORE.metre);
    return {
      mode: this.mode.id,
      modeName: this.mode.name,
      distance: this.distance,
      goal,
      remaining,
      elapsed: this.time,
      speed: this.speed,
      lane: this.lane,
      laneFloat: this.laneFloat,
      rank: this.rank(),
      rivals: this.rivals.map((rival) => ({
        id: rival.id,
        name: rival.name,
        skin: rival.skin,
        lane: rival.lane,
        distance: rival.distance,
        gap: rival.distance - this.distance,
        finished: rival.finishTime !== null,
      })),
      score: total,
      combo: this.state.combo,
      bestCombo: this.state.bestCombo,
      multiplier: this.state.multiplier,
      fever: this.state.fever,
      feverLeft: this.state.feverLeft,
      charge: this.state.charge,
      perfects: this.state.perfects,
      goods: this.state.goods,
      misses: this.state.misses,
      hits: this.hits,
      spm: this.strokes.spm(this.time),
      bpm: this.rhythm.bpm,
      lives: this.hull,
      maxLives: this.mode.lives,
      countdown: Math.max(0, this.rhythm.offset - this.time),
      beatPhase: this.rhythm.phaseAt(this.time),
      lastJudgement: this.lastJudgement,
      lastJudgementAge: this.time - this.lastJudgementAt,
      finished: this.finished,
      place: this.place,
      reason: this.reason,
    };
  }

  rank(): number {
    let rank = 1;
    for (const rival of this.rivals) {
      if (rival.distance > this.distance + 0.01 || rival.finishTime !== null) rank += 1;
    }
    return rank;
  }

  private applyMiss(deltaMs = 0): void {
    const ended = this.state.fever;
    applyJudgement(this.state, "miss");
    this.lastJudgement = "miss";
    this.lastJudgementAt = this.time;
    this.events.push({
      type: "judge",
      judgement: "miss",
      points: 0,
      combo: 0,
      multiplier: 1,
      fever: false,
      wild: deltaMs !== 0,
      deltaMs,
    });
    if (ended) this.events.push({ type: "fever", started: false });
  }

  private step(dt: number): void {
    this.time += dt;

    this.rhythm.missedBeats(this.time).forEach(() => {
      const wasFever = this.state.fever;
      applyJudgement(this.state, "miss");
      this.lastJudgement = "miss";
      this.lastJudgementAt = this.time;
      this.events.push({
        type: "judge",
        judgement: "miss",
        points: 0,
        combo: 0,
        multiplier: 1,
        fever: false,
        wild: false,
        deltaMs: 0,
      });
      if (wasFever) this.events.push({ type: "fever", started: false });
    });

    // A hearty "thump" event on every beat, for the metronome, the drum skin
    // pulse and the paddlers' rhythm.
    const beatIndex = this.rhythm.indexAt(this.time);
    if (beatIndex > this.lastBeatIndex && beatIndex >= 0) {
      this.lastBeatIndex = beatIndex;
    }

    if (tickScore(this.state, dt)) this.events.push({ type: "fever", started: false });

    const cruise =
      CRUISE + (this.state.fever ? FEVER_CRUISE_BONUS : 0) + this.modeRamp();
    this.speed += (cruise - this.speed) * Math.min(1, SPEED_PULL * dt);
    this.speed = Math.max(1.2, Math.min(16, this.speed));
    this.distance += this.speed * dt;

    const laneDelta = this.lane - this.laneFloat;
    this.laneFloat += laneDelta * Math.min(1, dt * 9);

    this.updateRivals(dt);
    this.ensureCourse();
    this.collide();

    if (this.mode.distance !== null && this.distance >= this.mode.distance) {
      this.finish("finish");
    } else if (this.mode.seconds !== null && this.time >= this.mode.seconds) {
      this.finish("time");
    } else if (this.mode.lives > 0 && this.hull <= 0) {
      this.finish("sunk");
    }
  }

  private modeRamp(): number {
    if (this.mode.id === "endless") return Math.min(3.2, this.distance * 0.0022);
    if (this.mode.id === "sprint") return Math.min(1.2, this.time * 0.012);
    return 0;
  }

  private updateRivals(dt: number): void {
    if (this.rivals.length === 0) return;
    for (const rival of this.rivals) {
      if (rival.finishTime === null) {
        const lead = this.distance - rival.distance;
        const rubber = Math.max(-1.6, Math.min(2.2, lead * 0.055));
        const surge = Math.sin(this.time * rival.surgeRate + rival.surgePhase) * 0.5;
        const target = rival.base + rubber + surge;
        rival.speed += (target - rival.speed) * Math.min(1, dt * 1.35);
        rival.speed = Math.max(4, Math.min(13.5, rival.speed));
        rival.distance += rival.speed * dt;
        const goal = this.mode.distance;
        if (goal !== null && rival.distance >= goal) {
          rival.finishTime = this.time - (rival.distance - goal) / Math.max(0.5, rival.speed);
        }
      }
    }
  }

  private ensureCourse(): void {
    const horizon = this.distance + 360;
    while (this.nextSpawnD < horizon) {
      const gap = this.gapFor(this.nextSpawnD);
      this.spawnAt(this.nextSpawnD);
      this.nextSpawnD += gap;
    }
  }

  private gapFor(d: number): number {
    if (this.mode.id === "endless") return Math.max(25, 44 - d * 0.011);
    if (this.mode.id === "sprint") return 38;
    return 46;
  }

  private spawnAt(d: number): void {
    const rng = this.rng;
    const roll = rng();
    // Balance: stations of hazards and lanterns alternate so a fair line
    // always exists through the course.
    if (roll < 0.38) {
      this.addItem("lantern", Math.floor(rng() * LANE_COUNT), 1, d);
      if (rng() < 0.35) {
        const other = (this.lastHazardLane + 2 + Math.floor(rng() * 2)) % LANE_COUNT;
        this.addItem("lantern", other, 1, d + 2.5);
      }
      return;
    }

    if (roll < 0.62 && this.mode.id !== "endless") {
      const start = Math.floor(rng() * (LANE_COUNT - 1));
      this.addItem("wake", start, 2, d);
      this.lastHazardLane = start;
      if (rng() < 0.25) {
        const lane = (start + 3) % LANE_COUNT;
        this.addItem("buoy", lane, 1, d + 6);
      }
      return;
    }

    const lanes = [0, 1, 2, 3, 4];
    const first = Math.floor(rng() * LANE_COUNT);
    this.addItem("buoy", first, 1, d);
    this.lastHazardLane = first;
    if (rng() < 0.4) {
      const second = lanes[(first + 2 + Math.floor(rng() * 3)) % LANE_COUNT];
      this.addItem("buoy", second, 1, d + 7.5);
    }
    if (rng() < 0.3) {
      const safe = lanes.filter((lane) => lane !== first)[Math.floor(rng() * 4)];
      this.addItem("lantern", safe, 1, d + 3.5);
    }
  }

  private addItem(kind: ItemKind, lane: number, span: number, d: number): void {
    this.itemSeq += 1;
    this.items.push({
      id: this.itemSeq,
      kind,
      lane: Math.max(0, Math.min(LANE_COUNT - 1, lane)),
      span,
      d,
      phase: range(this.rng, 0, Math.PI * 2),
      taken: false,
    });
  }

  private collide(): void {
    while (this.items.length > 0 && this.items[0].d < this.distance - 26) {
      this.items.shift();
    }
    for (const item of this.items) {
      if (item.d > this.distance + 0.001) break;
      if (item.taken) continue;
      const inLane =
        this.laneFloat >= item.lane - 0.55 && this.laneFloat <= item.lane + item.span - 0.45;
      item.taken = true;
      if (item.kind === "lantern") {
        if (inLane) {
          this.speed += LANTERN_PUSH;
          this.state.points += SCORE.lantern;
          this.state.charge = Math.min(1, this.state.charge + 0.05);
          this.events.push({ type: "pickup", points: SCORE.lantern });
        }
        continue;
      }
      if (!inLane) continue;
      if (item.kind === "wake") {
        this.speed *= WAKE_SLOW;
        this.breakCombo();
        this.events.push({ type: "hazard", kind: "wake", lives: this.hull, lane: item.lane });
      } else {
        this.speed *= HAZARD_SLOW;
        if (this.mode.lives > 0) this.hull -= 1;
        this.hits += 1;
        this.breakCombo();
        this.events.push({ type: "hazard", kind: "buoy", lives: this.hull, lane: item.lane });
      }
    }
  }

  private breakCombo(): void {
    const wasFever = this.state.fever;
    this.state.combo = 0;
    this.state.multiplier = 1;
    this.state.fever = false;
    this.state.feverLeft = 0;
    if (wasFever) this.events.push({ type: "fever", started: false });
  }

  private finish(reason: FinishReason): void {
    if (this.finished) return;
    this.finished = true;
    this.reason = reason;
    this.finishTime = this.time;
    if (reason === "finish") {
      this.place = 1;
      for (const rival of this.rivals) {
        if (rival.finishTime !== null && rival.finishTime <= this.finishTime) this.place += 1;
      }
      this.place = Math.min(4, this.place);
    }
    const snapshot = this.snapshot();
    this.events.push({
      type: "finish",
      reason,
      place: this.place,
      time: this.finishTime,
      score: snapshot.score,
    });
  }
}
