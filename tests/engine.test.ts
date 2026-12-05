import { describe, expect, it } from "vitest";
import { RunEngine } from "@/lib/game/engine";
import { LANE_COUNT, START_LANE, laneX } from "@/lib/game/constants";
import type { RunSnapshot } from "@/lib/game/engine";

function playPerfect(engine: RunEngine, seconds: number): void {
  const step = 0.05;
  let next = engine.rhythm.offset;
  for (let t = 0; t < seconds; t += step) {
    engine.update(step);
    while (next <= engine.elapsed + 1e-6) {
      engine.press();
      next += engine.rhythm.interval;
    }
  }
}

function freeLanesNear(items: readonly { lane: number; span: number; d: number; kind: string }[], at: number): number {
  const blocked = new Set<number>();
  for (const item of items) {
    if (Math.abs(item.d - at) <= 3 && item.kind !== "lantern") {
      for (let i = 0; i < item.span; i += 1) blocked.add(item.lane + i);
    }
  }
  return LANE_COUNT - blocked.size;
}

describe("RunEngine basics", () => {
  it("starts in the middle lane at the start line", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 7 });
    const snap = engine.snapshot();
    expect(snap.lane).toBe(START_LANE);
    expect(snap.distance).toBe(0);
    expect(snap.goal).toBe(600);
    expect(snap.rivals).toHaveLength(3);
    expect(snap.lives).toBe(0);
    expect(snap.countdown).toBeGreaterThan(0);
  });

  it("clamps steering to the five lanes", () => {
    const engine = new RunEngine({ mode: "sprint", skin: "jade", seed: 3 });
    for (let i = 0; i < 8; i += 1) engine.steer(1);
    expect(engine.snapshot().lane).toBe(LANE_COUNT - 1);
    for (let i = 0; i < 12; i += 1) engine.steer(-1);
    expect(engine.snapshot().lane).toBe(0);
  });

  it("moves the boat forward once the race starts", () => {
    const engine = new RunEngine({ mode: "sprint", skin: "golden", seed: 11 });
    engine.advance(3);
    expect(engine.snapshot().distance).toBeGreaterThan(10);
    expect(engine.snapshot().speed).toBeGreaterThan(5);
  });
});

describe("rhythm integration", () => {
  it("a perfect stroke raises speed and score", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 5 });
    engine.advance(engine.rhythm.offset - 0.01);
    const before = engine.snapshot();
    const outcome = engine.press();
    expect(outcome?.judgement).toBe("perfect");
    const after = engine.snapshot();
    expect(after.speed).toBeGreaterThan(before.speed);
    expect(after.combo).toBe(1);
    expect(after.score).toBeGreaterThan(0);
  });

  it("missing beats breaks the combo", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 5 });
    engine.advance(engine.rhythm.offset + 0.01);
    engine.press();
    expect(engine.snapshot().combo).toBe(1);
    engine.advance(engine.rhythm.interval * 3.2);
    expect(engine.snapshot().combo).toBe(0);
    expect(engine.snapshot().misses).toBeGreaterThanOrEqual(2);
  });

  it("rewards a full perfect run with a fast race", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 42 });
    playPerfect(engine, 90);
    const snap = engine.snapshot();
    expect(snap.finished).toBe(true);
    expect(snap.reason).toBe("finish");
    expect(snap.distance).toBeGreaterThanOrEqual(600);
    expect(snap.bestCombo).toBeGreaterThan(25);
    expect(snap.score).toBeGreaterThan(6000);
    expect(snap.place).toBeGreaterThanOrEqual(1);
    engine.setLane(0);
    expect(laneX(0)).toBe(-16.4);
  });
});

describe("course", () => {
  it("generates items ahead of the boat", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 9 });
    engine.advance(1);
    expect(engine.courseItems.length).toBeGreaterThan(3);
    expect(engine.courseItems[0].d).toBeGreaterThan(60);
  });

  it("never blocks every lane at once", () => {
    const engine = new RunEngine({ mode: "endless", skin: "jade", seed: 2026 });
    engine.advance(4);
    const items = engine.courseItems;
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      if (item.kind === "lantern") continue;
      expect(freeLanesNear(items, item.d)).toBeGreaterThan(0);
    }
  });

  it("is deterministic for a seed", () => {
    const a = new RunEngine({ mode: "endless", skin: "jade", seed: 77 });
    const b = new RunEngine({ mode: "endless", skin: "jade", seed: 77 });
    a.advance(2);
    b.advance(2);
    expect(a.courseItems.map((item) => [item.kind, item.lane, item.d])).toEqual(
      b.courseItems.map((item) => [item.kind, item.lane, item.d]),
    );
  });

  it("costs a life and a combo when a buoy is hit in endless", () => {
    const engine = new RunEngine({ mode: "endless", skin: "crimson", seed: 31 });
    engine.advance(engine.rhythm.offset + 0.01);
    engine.press();
    const buoy = engine.courseItems.find((item) => item.kind === "buoy");
    expect(buoy).toBeDefined();
    engine.setLane(buoy!.lane);
    // Steer into it and run until it is crossed.
    while (engine.snapshot().distance < buoy!.d + 1 && !engine.snapshot().finished) {
      engine.advance(0.05);
    }
    const snap = engine.snapshot();
    expect(snap.lives).toBe(2);
    expect(snap.combo).toBe(0);
  });

  it("sinks after three buoy hits in endless", () => {
    const engine = new RunEngine({ mode: "endless", skin: "crimson", seed: 12 });
    let guard = 0;
    while (!engine.snapshot().finished && guard < 4000) {
      guard += 1;
      engine.advance(0.05);
      const buoy = engine.courseItems.find(
        (item) => item.kind === "buoy" && item.d > engine.snapshot().distance - 1,
      );
      if (buoy) engine.setLane(buoy.lane);
      else engine.steer(1);
    }
    const snap = engine.snapshot();
    expect(snap.finished).toBe(true);
    expect(snap.reason).toBe("sunk");
    expect(snap.lives).toBeLessThanOrEqual(0);
  });
});

describe("rivals", () => {
  it("rubber-bands toward the player", () => {
    const engine = new RunEngine({ mode: "championship", skin: "crimson", seed: 3 });
    engine.advance(6);
    const behind = engine.snapshot().rivals[0];
    // Push the player far ahead, then let the rivals respond.
    for (let i = 0; i < 40; i += 1) engine.press();
    engine.advance(6);
    const after: RunSnapshot = engine.snapshot();
    expect(after.rivals[0].gap).toBeLessThan(behind.gap + 8);
  });

  it("finishes a championship and resolves a place between 1 and 4", () => {
    const engine = new RunEngine({ mode: "championship", skin: "golden", seed: 1 });
    engine.advance(200);
    const snap = engine.snapshot();
    expect(snap.finished).toBe(true);
    expect(snap.reason).toBe("finish");
    expect(snap.place).toBeGreaterThanOrEqual(1);
    expect(snap.place).toBeLessThanOrEqual(4);
    expect(snap.elapsed).toBeLessThan(200);
  });
});
