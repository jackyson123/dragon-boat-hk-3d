/**
 * Rhythm model: a fixed-tempo beat grid, judgement windows, combo/fever scoring.
 * Everything here is pure and time-driven so the HUD, the 3D scene and the
 * Vitest suite all share one source of truth.
 */

import {
  COUNT_IN,
  FEVER_DECAY,
  FEVER_GOOD_CHARGE,
  FEVER_PERFECT_CHARGE,
  FEVER_SECONDS,
  GOOD_WINDOW,
  PERFECT_WINDOW,
  SCORE,
} from "./constants";

export type Judgement = "perfect" | "good" | "miss";

export type PressOutcome = {
  judgement: Judgement;
  /** Signed timing error in milliseconds; negative is early. */
  deltaMs: number;
  beatIndex: number;
  /** Beats that expired before this press and were never hit. */
  skipped: number[];
  /** A tap far away from any beat (or a double tap). */
  wild: boolean;
};

export function judgeDelta(deltaSeconds: number): Judgement {
  const abs = Math.abs(deltaSeconds);
  if (abs <= PERFECT_WINDOW) return "perfect";
  if (abs <= GOOD_WINDOW) return "good";
  return "miss";
}

export function comboMultiplier(combo: number): number {
  if (combo >= 40) return 3;
  if (combo >= 28) return 2.5;
  if (combo >= 16) return 2;
  if (combo >= 8) return 1.5;
  return 1;
}

export class RhythmTrack {
  readonly bpm: number;
  readonly interval: number;
  readonly offset: number;
  private readonly judged = new Set<number>();
  private cursor = 0;
  private lastResolved = -1;

  constructor(bpm: number, offset = COUNT_IN) {
    this.bpm = bpm;
    this.interval = 60 / bpm;
    this.offset = offset;
  }

  beatTime(index: number): number {
    return this.offset + index * this.interval;
  }

  /** Index of the last beat that has sounded at `time` (may be negative during count-in). */
  indexAt(time: number): number {
    return Math.floor((time - this.offset) / this.interval + 1e-9);
  }

  /** 0 at a beat, approaching 1 just before the next. */
  phaseAt(time: number): number {
    const raw = (time - this.offset) / this.interval;
    return raw - Math.floor(raw);
  }

  /** Seconds until the next beat (0 exactly on a beat). */
  timeToNextBeat(time: number): number {
    const raw = (time - this.offset) / this.interval;
    const next = Math.ceil(raw - 1e-9);
    return this.beatTime(next) - time;
  }

  /** Number of beats that should have sounded since the run began. */
  get resolvedCount(): number {
    return Math.max(0, this.cursor);
  }

  /** Beat indices whose GOOD window closed without a press. */
  missedBeats(time: number): number[] {
    const out: number[] = [];
    while (this.beatTime(this.cursor) + GOOD_WINDOW < time) {
      const index = this.cursor;
      this.cursor += 1;
      this.lastResolved = index;
      if (!this.judged.has(index)) out.push(index);
    }
    return out;
  }

  /** Judge one press at `time`. Returns null during the count-in. */
  press(time: number): PressOutcome | null {
    if (time < this.offset - GOOD_WINDOW) return null;
    const candidate = Math.round((time - this.offset) / this.interval);
    const delta = time - this.beatTime(candidate);
    const deltaMs = Math.round(delta * 1000);

    const skipped: number[] = [];
    while (this.cursor < candidate) {
      skipped.push(this.cursor);
      this.cursor += 1;
    }

    if (candidate < 0) {
      return { judgement: "miss", deltaMs, beatIndex: candidate, skipped, wild: true };
    }
    if (this.judged.has(candidate) || candidate <= this.lastResolved) {
      return { judgement: "miss", deltaMs, beatIndex: candidate, skipped, wild: true };
    }

    const judgement = judgeDelta(delta);
    if (judgement === "miss") {
      // Still a real tap near the grid, just late/early enough to count as a miss.
      this.judged.add(candidate);
      this.cursor = Math.max(this.cursor, candidate + 1);
      this.lastResolved = candidate;
      return { judgement, deltaMs, beatIndex: candidate, skipped, wild: false };
    }

    this.judged.add(candidate);
    this.cursor = Math.max(this.cursor, candidate + 1);
    this.lastResolved = candidate;
    return { judgement, deltaMs, beatIndex: candidate, skipped, wild: false };
  }
}

export type ScoreState = {
  combo: number;
  bestCombo: number;
  multiplier: number;
  fever: boolean;
  feverLeft: number;
  charge: number;
  perfects: number;
  goods: number;
  misses: number;
  points: number;
};

export function emptyScore(): ScoreState {
  return {
    combo: 0,
    bestCombo: 0,
    multiplier: 1,
    fever: false,
    feverLeft: 0,
    charge: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    points: 0,
  };
}

export type ScoreResult = {
  points: number;
  feverStarted: boolean;
  feverEnded: boolean;
  combo: number;
  multiplier: number;
};

/** Applies a judgement to the score state, mutating it, and reports what changed. */
export function applyJudgement(state: ScoreState, judgement: Judgement): ScoreResult {
  if (judgement === "miss") {
    const feverEnded = state.fever;
    state.combo = 0;
    state.multiplier = 1;
    state.misses += 1;
    state.fever = false;
    state.feverLeft = 0;
    state.charge = Math.max(0, state.charge - 0.12);
    return { points: 0, feverStarted: false, feverEnded, combo: 0, multiplier: 1 };
  }

  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.multiplier = comboMultiplier(state.combo);
  if (judgement === "perfect") state.perfects += 1;
  else state.goods += 1;

  const base = judgement === "perfect" ? SCORE.perfect : SCORE.good;
  const points = Math.round(base * state.multiplier * (state.fever ? 2 : 1));
  state.points += points;

  let feverStarted = false;
  if (!state.fever) {
    state.charge += judgement === "perfect" ? FEVER_PERFECT_CHARGE : FEVER_GOOD_CHARGE;
    if (state.charge >= 1) {
      state.charge = 0;
      state.fever = true;
      state.feverLeft = FEVER_SECONDS;
      feverStarted = true;
    }
  }

  return {
    points,
    feverStarted,
    feverEnded: false,
    combo: state.combo,
    multiplier: state.multiplier,
  };
}

export function tickScore(state: ScoreState, dt: number): boolean {
  let feverEnded = false;
  if (state.fever) {
    state.feverLeft = Math.max(0, state.feverLeft - dt);
    if (state.feverLeft === 0) {
      state.fever = false;
      feverEnded = true;
    }
  } else if (state.charge > 0) {
    state.charge = Math.max(0, state.charge - FEVER_DECAY * dt);
  }
  return feverEnded;
}

/** Rolling strokes-per-minute over the last few seconds (for the HUD). */
export class StrokeCounter {
  private times: number[] = [];
  constructor(private readonly window = 6) {}

  hit(time: number): void {
    this.times.push(time);
    this.trim(time);
  }

  private trim(now: number): void {
    while (this.times.length > 0 && now - this.times[0] > this.window) this.times.shift();
  }

  spm(now: number): number {
    this.trim(now);
    if (this.times.length < 2) return 0;
    const span = Math.max(0.75, now - this.times[0]);
    return Math.round(((this.times.length - 1) / span) * 60);
  }

  get count(): number {
    return this.times.length;
  }
}
