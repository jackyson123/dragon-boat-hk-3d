import { describe, expect, it } from "vitest";
import {
  emptySave,
  parseSave,
  recordRun,
  setMuted,
  setSkin,
  STORAGE_KEY,
} from "@/lib/game/storage";

describe("save parsing", () => {
  it("falls back to a fresh profile for junk", () => {
    expect(parseSave(null)).toEqual(emptySave());
    expect(parseSave("not json")).toEqual(emptySave());
    expect(parseSave('{"version":2}')).toEqual(emptySave());
    expect(parseSave('"hello"')).toEqual(emptySave());
  });

  it("reads a complete record", () => {
    const save = parseSave(
      JSON.stringify({
        version: 1,
        muted: true,
        skin: "jade",
        runs: 4,
        best: {
          championship: { score: 9100, distance: 600, time: 61.2, place: 1, date: "2026-12-05" },
          sprint: { score: 5200, distance: 480 },
          endless: {},
        },
      }),
    );
    expect(save.muted).toBe(true);
    expect(save.skin).toBe("jade");
    expect(save.runs).toBe(4);
    expect(save.best.championship.time).toBeCloseTo(61.2);
    expect(save.best.championship.place).toBe(1);
    expect(save.best.sprint.distance).toBe(480);
    expect(save.best.endless.score).toBe(0);
  });

  it("ignores impossible values instead of throwing", () => {
    const save = parseSave(
      JSON.stringify({
        version: 1,
        skin: "purple",
        runs: -9,
        best: { championship: { score: "lots", distance: Number.POSITIVE_INFINITY } },
      }),
    );
    expect(save.skin).toBe("crimson");
    expect(save.runs).toBe(0);
    expect(save.best.championship.score).toBe(0);
  });

  it("uses a namespaced storage key", () => {
    expect(STORAGE_KEY).toContain("dragon-boat-hk-3d");
  });
});

describe("recordRun", () => {
  it("stores a first championship result as a best", () => {
    const { save, newBest, newTime } = recordRun(emptySave(), {
      mode: "championship",
      score: 8000,
      distance: 600,
      time: 64.5,
      place: 1,
      date: "2026-12-05",
    });
    expect(newBest).toBe(true);
    expect(newTime).toBe(true);
    expect(save.best.championship.time).toBe(64.5);
    expect(save.runs).toBe(1);
  });

  it("keeps the fastest time and the highest score", () => {
    const first = recordRun(emptySave(), {
      mode: "championship",
      score: 7000,
      distance: 600,
      time: 70,
      place: 2,
      date: "2026-12-05",
    }).save;
    const faster = recordRun(first, {
      mode: "championship",
      score: 6000,
      distance: 600,
      time: 66,
      place: 1,
      date: "2026-12-05",
    });
    expect(faster.newTime).toBe(true);
    expect(faster.save.best.championship.time).toBe(66);
    expect(faster.save.best.championship.place).toBe(1);
    expect(faster.save.best.championship.score).toBe(7000);

    const slower = recordRun(faster.save, {
      mode: "championship",
      score: 9000,
      distance: 600,
      time: 72,
      place: 3,
      date: "2026-12-05",
    });
    expect(slower.newTime).toBe(false);
    expect(slower.newBest).toBe(true);
    expect(slower.save.best.championship.time).toBe(66);
    expect(slower.save.best.championship.score).toBe(9000);
  });

  it("records distance bests for endless and sprint", () => {
    const save = recordRun(emptySave(), {
      mode: "endless",
      score: 1200,
      distance: 900,
      time: null,
      place: 0,
      date: "2026-12-05",
    }).save;
    const better = recordRun(save, {
      mode: "endless",
      score: 900,
      distance: 1400,
      time: null,
      place: 0,
      date: "2026-12-05",
    });
    expect(better.newDistance).toBe(true);
    expect(better.save.best.endless.distance).toBe(1400);
    expect(better.save.best.endless.score).toBe(1200);
  });
});

describe("preferences", () => {
  it("toggles mute and livery without touching bests", () => {
    const save = setSkin(setMuted(emptySave(), true), "golden");
    expect(save.muted).toBe(true);
    expect(save.skin).toBe("golden");
    expect(save.best.championship.score).toBe(0);
  });
});
