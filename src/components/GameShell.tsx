"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MODES, modeById, type ModeId, type SkinId } from "@/lib/game/constants";
import type { RunEvent, RunSnapshot } from "@/lib/game/engine";
import {
  emptySave,
  loadSave,
  recordRun,
  setMuted as persistMuted,
  setSkin as persistSkin,
  writeSave,
  type SaveData,
} from "@/lib/game/storage";
import { GameScene, type ScenePhase } from "@/lib/scene/GameScene";
import Hud from "./Hud";
import HowToPlay from "./HowToPlay";
import PauseOverlay from "./PauseOverlay";
import ResultScreen from "./ResultScreen";
import TitleScreen from "./TitleScreen";
import type { JudgeFlash, RunResult, Screen, Toast } from "./types";

export default function GameShell() {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<GameScene | null>(null);
  const saveRef = useRef<SaveData>(emptySave());
  const modeRef = useRef<ModeId>("championship");
  const skinRef = useRef<SkinId>("crimson");
  const toastSeq = useRef(0);
  const judgeSeq = useRef(0);
  const resultTimer = useRef<number | null>(null);

  const [save, setSaveState] = useState<SaveData>(() => emptySave());
  const [screen, setScreen] = useState<Screen>("title");
  const [mode, setModeState] = useState<ModeId>("championship");
  const [skin, setSkinState] = useState<SkinId>("crimson");
  const [phase, setPhase] = useState<ScenePhase>("idle");
  const [snapshot, setSnapshot] = useState<RunSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [judge, setJudge] = useState<JudgeFlash | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [howOpen, setHowOpen] = useState(false);

  const commitSave = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSaveState(next);
    writeSave(next);
  }, []);

  const pushToast = useCallback((text: string, tone: Toast["tone"]) => {
    toastSeq.current += 1;
    const id = toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 1800);
  }, []);

  const handleEvent = useCallback(
    (event: RunEvent) => {
      if (event.type === "judge") {
        if (event.judgement === "miss") {
          setJudge({ value: "miss", seq: judgeSeq.current++, points: 0, combo: 0 });
        } else {
          setJudge({
            value: event.judgement,
            seq: judgeSeq.current++,
            points: event.points,
            combo: event.combo,
          });
          if (event.combo > 0 && event.combo % 20 === 0) pushToast(`${event.combo} 連擊！`, "gold");
        }
      } else if (event.type === "fever") {
        pushToast(event.started ? "狂熱衝刺！金龍出水" : "狂熱結束", event.started ? "gold" : "plain");
      } else if (event.type === "pickup") {
        pushToast(`金燈籠 +${event.points}`, "gold");
      } else if (event.type === "hazard") {
        pushToast(
          event.kind === "buoy" ? (event.lives > 0 ? `撞到浮標 · 剩 ${event.lives} 條船身` : "撞到浮標！") : "渡輪橫浪，減速！",
          "danger",
        );
      } else if (event.type === "finish") {
        const snap = sceneRef.current?.snapshotState();
        if (!snap) return;
        const strokes = snap.perfects + snap.goods;
        const outcome = recordRun(saveRef.current, {
          mode: snap.mode,
          score: snap.score,
          distance: snap.distance,
          time: snap.reason === "finish" || snap.mode === "sprint" ? snap.elapsed : null,
          place: snap.place,
          date: new Date().toISOString().slice(0, 10),
        });
        commitSave(outcome.save);
        const next: RunResult = {
          mode: snap.mode,
          skin: snap.mode === "championship" ? skinRef.current : skinRef.current,
          reason: (snap.reason ?? "finish") as RunResult["reason"],
          distance: snap.distance,
          time: snap.elapsed,
          score: snap.score,
          place: snap.place,
          bestCombo: snap.bestCombo,
          perfects: snap.perfects,
          goods: snap.goods,
          misses: snap.misses,
          hits: snap.hits,
          strokes,
          newBest: outcome.newBest,
          newTime: outcome.newTime,
          newDistance: outcome.newDistance,
          date: new Date().toISOString().slice(0, 10),
        };
        if (resultTimer.current) window.clearTimeout(resultTimer.current);
        resultTimer.current = window.setTimeout(() => {
          setResult(next);
          setScreen("result");
          setPaused(false);
        }, 1250);
      }
    },
    [commitSave, pushToast],
  );

  const handleSnapshot = useCallback((next: RunSnapshot | null) => {
    setSnapshot(next);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new GameScene(
      host,
      {
        onSnapshot: handleSnapshot,
        onEvent: handleEvent,
        onPhase: setPhase,
        onCountdown: setCountdown,
      },
      saveRef.current.muted,
    );
    sceneRef.current = scene;
    const onResize = () => scene.resize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(host);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      observer?.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [handleEvent, handleSnapshot]);

  useEffect(() => {
    const loaded = loadSave();
    saveRef.current = loaded;
    setSaveState(loaded);
    modeRef.current = loaded.skin === "jade" ? "sprint" : "championship";
    skinRef.current = loaded.skin;
    setSkinState(loaded.skin);
    sceneRef.current?.setMuted(loaded.muted);
  }, []);

  const startRun = useCallback(
    (nextMode: ModeId = modeRef.current, nextSkin: SkinId = skinRef.current) => {
      const scene = sceneRef.current;
      if (!scene) return;
      scene.soundEngine.ui();
      modeRef.current = nextMode;
      skinRef.current = nextSkin;
      setModeState(nextMode);
      setSkinState(nextSkin);
      if (resultTimer.current) window.clearTimeout(resultTimer.current);
      setResult(null);
      setPaused(false);
      setToasts([]);
      setJudge(null);
      setCountdown(0);
      setHowOpen(false);
      scene.start({ mode: nextMode, skin: nextSkin, seed: Math.floor(Math.random() * 0x7fffffff) });
      setScreen("playing");
    },
    [],
  );

  const startRef = useRef(startRun);
  useEffect(() => {
    startRef.current = startRun;
  }, [startRun]);

  const toMenu = useCallback(() => {
    if (resultTimer.current) window.clearTimeout(resultTimer.current);
    sceneRef.current?.setPaused(false);
    sceneRef.current?.menu();
    setPaused(false);
    setResult(null);
    setSnapshot(null);
    setScreen("title");
  }, []);

  const pause = useCallback(() => {
    if (screen !== "playing") return;
    sceneRef.current?.setPaused(true);
    setPaused(true);
  }, [screen]);

  const resume = useCallback(() => {
    sceneRef.current?.setPaused(false);
    setPaused(false);
  }, []);

  const toggleMute = useCallback(() => {
    const next = persistMuted(saveRef.current, !saveRef.current.muted);
    commitSave(next);
    sceneRef.current?.setMuted(next.muted);
  }, [commitSave]);

  const chooseSkin = useCallback(
    (next: SkinId) => {
      sceneRef.current?.soundEngine.ui();
      skinRef.current = next;
      setSkinState(next);
      commitSave(persistSkin(saveRef.current, next));
      sceneRef.current?.setSkin(next);
    },
    [commitSave],
  );

  const chooseMode = useCallback((next: ModeId) => {
    sceneRef.current?.soundEngine.ui();
    modeRef.current = next;
    setModeState(next);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.code === "KeyP") {
        if (howOpen) {
          setHowOpen(false);
          return;
        }
        if (screen === "playing") {
          if (paused) resume();
          else pause();
        }
      }
      if (event.code === "Enter" && screen === "title") {
        startRun();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, paused, howOpen, pause, resume, startRun]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && screen === "playing" && !paused) pause();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [screen, paused, pause]);

  useEffect(() => {
    window.__dragonBoat = {
      snapshot: () => sceneRef.current?.snapshotState() ?? null,
      debug: () => sceneRef.current?.debugState() ?? null,
      start: (nextMode: ModeId, nextSkin?: SkinId) => startRef.current(nextMode, nextSkin),
      press: () => sceneRef.current?.press(),
      steer: (direction: -1 | 1) => sceneRef.current?.steer(direction),
      advance: (seconds: number) => sceneRef.current?.advance(seconds),
      sample: () => sceneRef.current?.sampleFrame() ?? null,
      phase: () => sceneRef.current?.debugState().phase ?? "idle",
      screen: () => screen,
    };
    return () => {
      delete window.__dragonBoat;
    };
  }, [screen]);

  const activeMode = modeById(mode);
  const resultBest = result ? save.best[result.mode] : save.best[mode];

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#071726]">
      <div ref={hostRef} className="stage" data-testid="stage" />
      <div className={`pointer-events-none absolute inset-0 z-10 ${screen === "title" ? "title-veil" : "veil"}`} />
      <div className="grain pointer-events-none absolute inset-0 z-10" />

      {screen === "title" ? (
        <TitleScreen
          save={save}
          mode={mode}
          skin={skin}
          muted={save.muted}
          onMode={chooseMode}
          onSkin={chooseSkin}
          onStart={() => startRun()}
          onHow={() => setHowOpen(true)}
          onToggleMute={toggleMute}
        />
      ) : null}

      {screen === "playing" && snapshot ? (
        <Hud
          snapshot={snapshot}
          muted={save.muted}
          paused={paused}
          judge={judge}
          countdown={countdown}
          toasts={toasts}
          onPress={() => sceneRef.current?.press()}
          onSteer={(direction) => sceneRef.current?.steer(direction)}
          onPause={pause}
          onToggleMute={toggleMute}
        />
      ) : null}

      {screen === "playing" && paused ? (
        <PauseOverlay
          muted={save.muted}
          onResume={resume}
          onRestart={() => startRun()}
          onMenu={toMenu}
          onToggleMute={toggleMute}
        />
      ) : null}

      {screen === "result" && result ? (
        <ResultScreen
          result={result}
          best={resultBest}
          onAgain={() => startRun(result.mode, result.skin)}
          onSwitchMode={() => {
            const index = MODES.findIndex((item) => item.id === result.mode);
            const next = MODES[(index + 1) % MODES.length].id;
            startRun(next, result.skin);
          }}
          onMenu={toMenu}
        />
      ) : null}

      {howOpen ? <HowToPlay onClose={() => setHowOpen(false)} /> : null}

      <span className="sr-only" aria-live="polite">
        {phase === "racing" ? `比賽進行中：${activeMode.name}` : ""}
      </span>
    </div>
  );
}
