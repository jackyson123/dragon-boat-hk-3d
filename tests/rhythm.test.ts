import { describe, expect, it } from "vitest";
import {
  RhythmTrack,
  StrokeCounter,
  applyJudgement,
  comboMultiplier,
  emptyScore,
  judgeDelta,
  tickScore,
} from "@/lib/game/rhythm";
import { FEVER_SECONDS, GOOD_WINDOW, PERFECT_WINDOW } from "@/lib/game/constants";

describe("judgeDelta", () => {
  it("awards perfect inside the tight window, both early and late", () => {
    expect(judgeDelta(0)).toBe("perfect");
    expect(judgeDelta(PERFECT_WINDOW)).toBe("perfect");
    expect(judgeDelta(-PERFECT_WINDOW)).toBe("perfect");
  });

  it("awards good just outside perfect but inside good", () => {
    expect(judgeDelta(PERFECT_WINDOW + 0.001)).toBe("good");
    expect(judgeDelta(-(GOOD_WINDOW - 0.001))).toBe("good");
  });

  it("misses outside the good window", () => {
    expect(judgeDelta(GOOD_WINDOW + 0.001)).toBe("miss");
    expect(judgeDelta(-0.4)).toBe("miss");
  });
});

describe("comboMultiplier", () => {
  it("steps through the documented tiers", () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(7)).toBe(1);
    expect(comboMultiplier(8)).toBe(1.5);
    expect(comboMultiplier(15)).toBe(1.5);
    expect(comboMultiplier(16)).toBe(2);
    expect(comboMultiplier(28)).toBe(2.5);
    expect(comboMultiplier(40)).toBe(3);
    expect(comboMultiplier(400)).toBe(3);
  });
});

describe("RhythmTrack", () => {
  it("places the first beat after the count-in and keeps a steady interval", () => {
    const track = new RhythmTrack(120, 2.4);
    expect(track.interval).toBe(0.5);
    expect(track.beatTime(0)).toBe(2.4);
    expect(track.beatTime(4)).toBe(4.4);
  });

  it("judges an on-beat press as perfect", () => {
    const track = new RhythmTrack(100, 2);
    const outcome = track.press(track.beatTime(2));
    expect(outcome?.judgement).toBe("perfect");
    expect(outcome?.deltaMs).toBe(0);
    expect(outcome?.beatIndex).toBe(2);
  });

  it("judges an early press as good and a late press as a miss", () => {
    const track = new RhythmTrack(100, 2);
    expect(track.press(track.beatTime(1) - 0.11)?.judgement).toBe("good");
    const late = track.press(track.beatTime(2) + 0.2);
    expect(late?.judgement).toBe("miss");
    expect(late?.wild).toBe(false);
  });

  it("refuses to judge the count-in", () => {
    const track = new RhythmTrack(100, 2);
    expect(track.press(0.2)).toBeNull();
  });

  it("cannot score the same beat twice", () => {
    const track = new RhythmTrack(100, 2);
    const first = track.press(track.beatTime(1));
    expect(first?.judgement).toBe("perfect");
    const second = track.press(track.beatTime(1) + 0.02);
    expect(second?.judgement).toBe("miss");
    expect(second?.wild).toBe(true);
  });

  it("reports beats whose good window closed without a press", () => {
    const first = new RhythmTrack(120, 2.4);
    expect(first.missedBeats(2.4 + GOOD_WINDOW + 0.01)).toEqual([0]);

    const second = new RhythmTrack(120, 2.4);
    expect(second.missedBeats(2.4 + GOOD_WINDOW + 0.01)).toEqual([0]);
    expect(second.missedBeats(2.9 + GOOD_WINDOW + 0.01)).toEqual([1]);

    const third = new RhythmTrack(120, 2.4);
    expect(third.missedBeats(2.4 + 0.5 * 3 + GOOD_WINDOW + 0.01)).toEqual([0, 1, 2, 3]);
  });

  it("advances the skipped list when a press lands after silent beats", () => {
    const track = new RhythmTrack(120, 2);
    const outcome = track.press(2.0 + 0.5 * 4);
    expect(outcome?.skipped).toEqual([0, 1, 2, 3]);
    expect(outcome?.beatIndex).toBe(4);
    expect(outcome?.judgement).toBe("perfect");
  });
});

describe("scoring", () => {
  it("builds a combo, multiplier and points from perfect strokes", () => {
    const state = emptyScore();
    let points = 0;
    for (let i = 0; i < 8; i += 1) points += applyJudgement(state, "perfect").points;
    expect(state.combo).toBe(8);
    expect(state.multiplier).toBe(1.5);
    expect(points).toBeGreaterThan(800);
    expect(state.points).toBe(points);
  });

  it("resets the combo on a miss and cancels fever", () => {
    const state = emptyScore();
    for (let i = 0; i < 6; i += 1) applyJudgement(state, "perfect");
    state.fever = true;
    state.feverLeft = 3;
    const result = applyJudgement(state, "miss");
    expect(result.feverEnded).toBe(true);
    expect(state.combo).toBe(0);
    expect(state.multiplier).toBe(1);
    expect(state.fever).toBe(false);
  });

  it("charges fever and doubles points while it burns", () => {
    const state = emptyScore();
    let started = false;
    for (let i = 0; i < 20 && !started; i += 1) {
      started = applyJudgement(state, "perfect").feverStarted;
    }
    expect(started).toBe(true);
    expect(state.fever).toBe(true);
    const normal = emptyScore();
    normal.combo = state.combo;
    const feverPoints = applyJudgement(state, "perfect").points;
    const plainPoints = applyJudgement({ ...normal, fever: false }, "perfect").points;
    expect(feverPoints).toBeGreaterThan(plainPoints);
  });

  it("ends fever after its duration", () => {
    const state = emptyScore();
    state.fever = true;
    state.feverLeft = FEVER_SECONDS;
    expect(tickScore(state, FEVER_SECONDS - 1)).toBe(false);
    expect(state.fever).toBe(true);
    expect(tickScore(state, 2)).toBe(true);
    expect(state.fever).toBe(false);
  });

  it("decays fever charge while idle", () => {
    const state = emptyScore();
    state.charge = 0.5;
    tickScore(state, 5);
    expect(state.charge).toBeLessThan(0.5);
  });
});

describe("StrokeCounter", () => {
  it("reports strokes per minute over the rolling window", () => {
    const counter = new StrokeCounter(6);
    for (let i = 0; i < 6; i += 1) counter.hit(i * 0.5);
    expect(counter.spm(2.5)).toBe(120);
    expect(counter.spm(30)).toBe(0);
  });
});
