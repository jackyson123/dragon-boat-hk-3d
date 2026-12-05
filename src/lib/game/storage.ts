/** Persisted profile: mute, chosen livery and one personal best per mode. */

import type { ModeId, SkinId } from "./constants";

export type BestRecord = {
  score: number;
  distance: number;
  time: number | null;
  place: number;
  date: string;
};

export type SaveData = {
  version: 1;
  muted: boolean;
  skin: SkinId;
  runs: number;
  best: Record<ModeId, BestRecord>;
};

export const STORAGE_KEY = "dragon-boat-hk-3d:v1";

export function emptyBest(): BestRecord {
  return { score: 0, distance: 0, time: null, place: 0, date: "" };
}

export function emptySave(): SaveData {
  return {
    version: 1,
    muted: false,
    skin: "crimson",
    runs: 0,
    best: {
      championship: emptyBest(),
      sprint: emptyBest(),
      endless: emptyBest(),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Accepts only well-formed saved data; anything else falls back to a fresh profile. */
export function parseSave(raw: string | null): SaveData {
  if (!raw) return emptySave();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== 1) return emptySave();
    const base = emptySave();
    if (typeof data.muted === "boolean") base.muted = data.muted;
    if (data.skin === "crimson" || data.skin === "jade" || data.skin === "golden") {
      base.skin = data.skin;
    }
    if (typeof data.runs === "number" && Number.isFinite(data.runs)) {
      base.runs = Math.max(0, Math.floor(data.runs));
    }
    if (isRecord(data.best)) {
      for (const mode of ["championship", "sprint", "endless"] as ModeId[]) {
        const record = data.best[mode];
        if (!isRecord(record)) continue;
        const best = base.best[mode];
        if (typeof record.score === "number" && Number.isFinite(record.score)) {
          best.score = Math.max(0, Math.round(record.score));
        }
        if (typeof record.distance === "number" && Number.isFinite(record.distance)) {
          best.distance = Math.max(0, record.distance);
        }
        if (typeof record.time === "number" && Number.isFinite(record.time) && record.time > 0) {
          best.time = record.time;
        }
        if (typeof record.place === "number" && Number.isFinite(record.place)) {
          best.place = Math.max(0, Math.round(record.place));
        }
        if (typeof record.date === "string") best.date = record.date.slice(0, 24);
      }
    }
    return base;
  } catch {
    return emptySave();
  }
}

export function loadSave(): SaveData {
  if (typeof window === "undefined") return emptySave();
  try {
    return parseSave(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return emptySave();
  }
}

export function writeSave(save: SaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or a full quota: the run still finishes, it just is not remembered.
  }
}

export type RunResultInput = {
  mode: ModeId;
  score: number;
  distance: number;
  time: number | null;
  place: number;
  date: string;
};

export type RecordOutcome = { save: SaveData; newBest: boolean; newDistance: boolean; newTime: boolean };

/** Records a finished run and reports which personal bests it beat. */
export function recordRun(save: SaveData, run: RunResultInput): RecordOutcome {
  const next: SaveData = {
    ...save,
    runs: save.runs + 1,
    best: { ...save.best },
  };
  const current = save.best[run.mode];
  const best: BestRecord = { ...current };
  let newBest = false;
  let newDistance = false;
  let newTime = false;

  if (run.score > current.score) {
    best.score = Math.round(run.score);
    newBest = true;
    best.date = run.date;
  }
  if (run.distance > current.distance) {
    best.distance = Math.round(run.distance);
    newDistance = true;
    best.date = run.date;
  }
  // A race is judged on its time first, then its finishing place.
  if (run.mode === "championship" && run.time !== null) {
    if (current.time === null || run.time < current.time) {
      best.time = run.time;
      best.place = run.place;
      newTime = true;
      best.date = run.date;
    }
  } else if (run.place > 0 && best.place === 0) {
    best.place = run.place;
  }

  next.best[run.mode] = best;
  return { save: next, newBest, newDistance, newTime };
}

export function setMuted(save: SaveData, muted: boolean): SaveData {
  return { ...save, muted };
}

export function setSkin(save: SaveData, skin: SkinId): SaveData {
  return { ...save, skin };
}
