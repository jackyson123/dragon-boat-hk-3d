import type { ModeId, SkinId } from "@/lib/game/constants";

export type Screen = "title" | "playing" | "result";

export type RunResult = {
  mode: ModeId;
  skin: SkinId;
  reason: "finish" | "time" | "sunk";
  distance: number;
  time: number;
  score: number;
  place: number;
  bestCombo: number;
  perfects: number;
  goods: number;
  misses: number;
  hits: number;
  strokes: number;
  newBest: boolean;
  newTime: boolean;
  newDistance: boolean;
  date: string;
};

export type Toast = {
  id: number;
  text: string;
  tone: "gold" | "plain" | "danger" | "jade";
};

export type JudgeFlash = {
  value: "perfect" | "good" | "miss";
  seq: number;
  points: number;
  combo: number;
};

export function formatTime(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${rest.toFixed(2).padStart(5, "0")}`;
}

export function formatDistance(metres: number): string {
  return `${Math.round(metres)}m`;
}

export function ordinal(place: number): string {
  if (place === 1) return "ST";
  if (place === 2) return "ND";
  if (place === 3) return "RD";
  return "TH";
}
