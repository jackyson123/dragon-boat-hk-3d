/** Shared tuning values and content tables for Dragon Boat HK 3D. */

export type ModeId = "championship" | "sprint" | "endless";
export type SkinId = "crimson" | "jade" | "golden";
export type ItemKind = "buoy" | "wake" | "lantern";

export type ModeSpec = {
  id: ModeId;
  name: string;
  en: string;
  tagline: string;
  detail: string;
  bpm: number;
  distance: number | null;
  seconds: number | null;
  lives: number;
  rivals: number;
  icon: string;
};

export type SkinSpec = {
  id: SkinId;
  name: string;
  en: string;
  hull: string;
  hullDeep: string;
  trim: string;
  trimDeep: string;
  dragon: string;
  dragonDeep: string;
  scale: string;
  banner: string;
  glow: string;
  shirt: string;
};

export const MODES: ModeSpec[] = [
  {
    id: "championship",
    name: "維港錦標賽",
    en: "Championship",
    tagline: "600 米 · 四龍爭標",
    detail: "同另外三條龍舟鬥快衝過 600 米維港賽道，跟住鼓點划，搶第一名。",
    bpm: 104,
    distance: 600,
    seconds: null,
    lives: 0,
    rivals: 3,
    icon: "🏆",
  },
  {
    id: "sprint",
    name: "60 秒衝刺",
    en: "60s Time Attack",
    tagline: "一分鐘 · 最遠距離",
    detail: "60 秒內划得最遠、儲最高分。每一槳都要準，狂熱連擊係關鍵。",
    bpm: 118,
    distance: null,
    seconds: 60,
    lives: 0,
    rivals: 0,
    icon: "⏱️",
  },
  {
    id: "endless",
    name: "無盡巡遊",
    en: "Endless Harbour",
    tagline: "浪接浪 · 考你閃避",
    detail: "維港越夜越多人，浮標同渡輪橫浪越嚟越密。三條船身，划得幾遠得幾遠。",
    bpm: 100,
    distance: null,
    seconds: null,
    lives: 3,
    rivals: 0,
    icon: "🌊",
  },
];

export function modeById(id: ModeId): ModeSpec {
  return MODES.find((mode) => mode.id === id) ?? MODES[0];
}

export const SKINS: SkinSpec[] = [
  {
    id: "crimson",
    name: "傳統赤紅",
    en: "Crimson Dragon",
    hull: "#b7261d",
    hullDeep: "#71110f",
    trim: "#f2b64a",
    trimDeep: "#a9711c",
    dragon: "#e8b04a",
    dragonDeep: "#8f5a14",
    scale: "#f6d089",
    banner: "#c9281c",
    glow: "#ff7a3c",
    shirt: "#b02a1f",
  },
  {
    id: "jade",
    name: "翡翠青龍",
    en: "Emerald Jade",
    hull: "#0f6b57",
    hullDeep: "#083a31",
    trim: "#d8c26a",
    trimDeep: "#8b7526",
    dragon: "#5fd3a8",
    dragonDeep: "#1d6b52",
    scale: "#b8f0d8",
    banner: "#14806a",
    glow: "#63ffc4",
    shirt: "#0e5c4b",
  },
  {
    id: "golden",
    name: "黃金帝皇",
    en: "Golden Champion",
    hull: "#c8912f",
    hullDeep: "#7a4d0b",
    trim: "#fff0b8",
    trimDeep: "#b98b2a",
    dragon: "#ffe08a",
    dragonDeep: "#a06a12",
    scale: "#fff6d2",
    banner: "#9c6a12",
    glow: "#ffd15c",
    shirt: "#8e5f10",
  },
];

export function skinById(id: SkinId): SkinSpec {
  return SKINS.find((skin) => skin.id === id) ?? SKINS[0];
}

/** Five racing lanes; the middle one is the start lane. */
export const LANE_COUNT = 5;
export const LANE_WIDTH = 8.2;
export const START_LANE = 2;
export const laneX = (lane: number) => (lane - START_LANE) * LANE_WIDTH;

export const RIVALS = [
  { id: "victoria", name: "VICTORIA", skin: "jade" as SkinId, base: 8.55 },
  { id: "kowloon", name: "KOWLOON", skin: "golden" as SkinId, base: 8.35 },
  { id: "tai-pan", name: "TAI PAN", skin: "crimson" as SkinId, base: 8.15 },
];

/** Physics tuning: metres, seconds. */
export const CRUISE = 7.15;
export const SPEED_PULL = 1.55;
export const STROKE_PERFECT = 2.4;
export const STROKE_GOOD = 1.35;
export const FEVER_CRUISE_BONUS = 1.85;
export const FEVER_STROKE_BONUS = 0.55;
export const HAZARD_SLOW = 0.66;
export const WAKE_SLOW = 0.84;
export const LANTERN_PUSH = 2.5;

export const PERFECT_WINDOW = 0.075;
export const GOOD_WINDOW = 0.155;
export const COUNT_IN = 2.6;

export const FEVER_SECONDS = 6;
export const FEVER_PERFECT_CHARGE = 0.09;
export const FEVER_GOOD_CHARGE = 0.038;
export const FEVER_DECAY = 0.016;

export const COLORS = {
  sun: "#ffb24a",
  sunCore: "#ffe9b0",
  horizon: "#ff8a42",
  skyTop: "#173a63",
  skyMid: "#5b6f9c",
  waterDeep: "#08313f",
  waterLight: "#1f7f92",
  gold: "#f5c451",
  red: "#c9281c",
  jade: "#28a887",
  cream: "#fdf3df",
};

/** Deterministic daily/seed helper for the test API. */
export const SCORE = {
  perfect: 120,
  good: 60,
  lantern: 320,
  metre: 2,
};
