import type { ModeId, SkinId } from "./game/constants";
import type { RunSnapshot } from "./game/engine";
import type { FrameSample, ScenePhase } from "./scene/GameScene";

/** The surface the end-to-end tests drive the game through. */
export type DragonBoatDebug = {
  phase: ScenePhase;
  contextLost: boolean;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  particles: number;
  items: number;
  rivals: number;
  distance: number;
  beatFlash: number;
  hazards: { kind: string; lane: number; span: number; d: number }[];
};

export type DragonBoatApi = {
  snapshot: () => RunSnapshot | null;
  debug: () => DragonBoatDebug | null;
  start: (mode: ModeId, skin?: SkinId) => void;
  press: () => void;
  steer: (direction: -1 | 1) => void;
  advance: (seconds: number) => void;
  sample: () => FrameSample | null;
  phase: () => ScenePhase;
  screen: () => "title" | "playing" | "result";
};

declare global {
  interface Window {
    __dragonBoat?: DragonBoatApi;
  }
}
