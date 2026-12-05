"use client";

import { modeById, skinById } from "@/lib/game/constants";
import type { RunSnapshot } from "@/lib/game/engine";
import { FlameIcon, PauseIcon, SoundOff, SoundOn } from "./icons";
import type { JudgeFlash, Toast } from "./types";
import { formatTime, ordinal } from "./types";

type Props = {
  snapshot: RunSnapshot;
  muted: boolean;
  paused: boolean;
  judge: JudgeFlash | null;
  countdown: number;
  toasts: Toast[];
  onPress: () => void;
  onSteer: (direction: -1 | 1) => void;
  onPause: () => void;
  onToggleMute: () => void;
};

export default function Hud({
  snapshot,
  muted,
  paused,
  judge,
  countdown,
  toasts,
  onPress,
  onSteer,
  onPause,
  onToggleMute,
}: Props) {
  const mode = modeById(snapshot.mode);
  const goal = snapshot.goal;
  const progress = goal
    ? Math.min(1, snapshot.distance / goal)
    : mode.seconds
      ? Math.min(1, 1 - (snapshot.remaining ?? 0) / mode.seconds)
      : (snapshot.distance % 200) / 200;

  const distanceLabel = goal
    ? `${Math.round(snapshot.distance)}m / ${goal}m`
    : mode.seconds
      ? `${Math.ceil(snapshot.remaining ?? 0)}s 剩餘`
      : `${Math.round(snapshot.distance)}m`;

  const rivals = [...snapshot.rivals].sort((a, b) => b.distance - a.distance);
  const board = [
    { id: "you", name: "YOU", distance: snapshot.distance, me: true, color: skinById(snapshot.mode === "championship" ? "crimson" : "crimson").glow },
    ...rivals.map((rival) => ({
      id: rival.id,
      name: rival.name,
      distance: rival.distance,
      me: false,
      color: skinById(rival.skin).glow,
    })),
  ].sort((a, b) => b.distance - a.distance);
  const playerRank = board.findIndex((row) => row.me) + 1;

  const charge = Math.max(0, Math.min(1, snapshot.charge));
  const ringScale = 1.46 - 0.46 * snapshot.beatPhase;
  const ringOpacity = 0.12 + 0.8 * (1 - snapshot.beatPhase);
  const showLaunch = snapshot.countdown <= 0 && snapshot.elapsed > 2.6 && snapshot.elapsed < 3.15;

  return (
    <>
      {snapshot.fever ? <div className="fever-vignette" /> : null}

      <div className="hud-top">
        <div className="hud-left flex min-w-0 items-start gap-2">
          {snapshot.mode === "championship" ? (
            <>
              <div className="medal" data-rank={playerRank} aria-label={`第 ${playerRank} 名`}>
                {playerRank}
                <span>{ordinal(playerRank)}</span>
              </div>
              <div className="board" aria-label="排名">
                {board.map((row, index) => (
                  <div key={row.id} className="board-row" data-me={row.me}>
                    <span className="w-3 font-[var(--font-num)] text-[9px] opacity-60">{index + 1}</span>
                    <span className="board-dot" style={{ background: row.color, color: row.color }} />
                    <span className="truncate">{row.name}</span>
                    <span className="board-gap">
                      {row.me ? "—" : `${row.distance - snapshot.distance >= 0 ? "+" : ""}${(row.distance - snapshot.distance).toFixed(1)}m`}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="glass-dim rounded-xl px-3 py-1.5">
              <div className="text-[8px] font-bold tracking-[0.22em] text-[color:var(--cream)]/45">SCORE 分數</div>
              <div className="font-[var(--font-num)] text-[18px] leading-tight text-[color:var(--gold)]">
                {snapshot.score.toLocaleString("en-US")}
              </div>
            </div>
          )}
        </div>

        <div className="hud-center progress-wrap">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-[0.2em] text-[color:var(--cream)]/50">
              {snapshot.mode === "endless" ? (
                <span className="lives" aria-label={`剩餘 ${snapshot.lives} 條船身`}>
                  {Array.from({ length: snapshot.maxLives }).map((_, index) => (
                    <span key={index} className="life-drum" data-spent={index >= snapshot.lives} />
                  ))}
                </span>
              ) : null}
              {mode.name}
            </span>
            <span className="font-[var(--font-num)] text-[11px] tracking-[0.04em] text-[color:var(--cream)]/90">
              {distanceLabel}
            </span>
          </div>
          <div className="progress-rail">
            <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
            <div className="marker-ticks">
              {[0.25, 0.5, 0.75].map((tick) => (
                <span key={tick} style={{ left: `${tick * 100}%` }} />
              ))}
            </div>
            <div className="progress-knob" style={{ left: `${progress * 100}%` }} aria-hidden="true">
              🐉
            </div>
          </div>
        </div>

        <div className="hud-right">
          <div className="flex items-center gap-1.5">
            <button type="button" className="icon-btn hud-mute" aria-label={muted ? "開啟聲音" : "靜音"} onClick={onToggleMute}>
              {muted ? <SoundOff size={16} /> : <SoundOn size={16} />}
            </button>
            <button type="button" className="icon-btn" aria-label="暫停" onClick={onPause} disabled={paused}>
              <PauseIcon size={16} />
            </button>
          </div>
          <div className="stat-chip" data-stat="time">
            <i>TIME</i>
            <span>{formatTime(snapshot.elapsed)}</span>
          </div>
          <div className="stat-chip" data-stat="spm">
            <i>SPM</i>
            <span>{snapshot.spm}</span>
          </div>
          <div className="stat-chip" data-stat="bpm">
            <i>BPM</i>
            <span>{snapshot.bpm}</span>
          </div>
          {snapshot.combo > 1 ? (
            <div className="combo-badge" data-fever={snapshot.fever}>
              {snapshot.fever ? <FlameIcon size={14} /> : null}
              <b>×{snapshot.multiplier}</b>
              <i>{snapshot.fever ? `狂熱 ${snapshot.feverLeft.toFixed(1)}s` : `${snapshot.combo} COMBO`}</i>
            </div>
          ) : null}
        </div>
      </div>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast" data-tone={toast.tone}>
            {toast.text}
          </div>
        ))}
      </div>

      <button type="button" className="steer steer-left" aria-label="向左閃避" onPointerDown={() => onSteer(-1)}>
        <span className="steer-disc">
          <span className="steer-arrow">‹</span>
        </span>
        <span className="steer-label">LEFT</span>
      </button>
      <button type="button" className="steer steer-right" aria-label="向右閃避" onPointerDown={() => onSteer(1)}>
        <span className="steer-disc">
          <span className="steer-arrow">›</span>
        </span>
        <span className="steer-label">RIGHT</span>
      </button>

      <div className="beat-cluster">
        <div className="judge-line">
          {judge ? (
            <span
              key={judge.seq}
              className={`judge-pop ${judge.value === "perfect" ? "judge-perfect" : judge.value === "good" ? "judge-good" : "judge-miss"}`}
            >
              {judge.value === "perfect" ? "PERFECT!" : judge.value === "good" ? "GOOD" : "MISS"}
              {judge.value !== "miss" && judge.points > 0 ? (
                <span className="ml-2 text-[11px] tracking-[0.1em] opacity-70">+{judge.points}</span>
              ) : null}
            </span>
          ) : null}
        </div>

        <div className="beat-ring">
          <div className="beat-halo" style={{ opacity: snapshot.fever ? 0.9 : 0.45 }} />
          <div className="beat-target" />
          <div
            className="beat-approach"
            style={{ transform: `scale(${ringScale})`, opacity: ringOpacity }}
          />
          <button
            type="button"
            className="drum"
            aria-label="划槳"
            onPointerDown={(event) => {
              event.preventDefault();
              onPress();
            }}
            onContextMenu={(event) => event.preventDefault()}
          >
            <span className="drum-glyph">鼓</span>
            <span className="drum-hint">SPACE · TAP</span>
          </button>
          {snapshot.fever ? (
            <div
              className="charge-ring"
              style={{
                background: `conic-gradient(from -90deg, rgba(255,157,40,0.95) ${(snapshot.feverLeft / 6) * 360}deg, rgba(255,255,255,0.06) 0deg)`,
              }}
            />
          ) : charge > 0.01 ? (
            <div
              className="charge-ring"
              style={{
                background: `conic-gradient(from -90deg, rgba(255,214,110,0.9) ${charge * 360}deg, rgba(255,255,255,0.06) 0deg)`,
              }}
            />
          ) : null}
        </div>
        <span className="beat-label">
          {snapshot.fever ? `FEVER · ${snapshot.feverLeft.toFixed(1)}s` : "跟拍划槳 · ON BEAT"}
        </span>
      </div>

      {countdown > 0 ? (
        <div className="countdown" aria-live="assertive">
          <span key={`c-${countdown}`}>{countdown}</span>
        </div>
      ) : showLaunch ? (
        <div className="countdown" aria-live="assertive">
          <span key="launch" className="text-[clamp(46px,9vw,96px)]">划！</span>
        </div>
      ) : null}
    </>
  );
}
