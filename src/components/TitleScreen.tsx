"use client";

import { MODES, SKINS, modeById, type ModeId, type SkinId } from "@/lib/game/constants";
import type { SaveData } from "@/lib/game/storage";
import { HelpIcon, SoundOff, SoundOn, TrophyIcon } from "./icons";
import { formatDistance, formatTime } from "./types";

type Props = {
  save: SaveData;
  mode: ModeId;
  skin: SkinId;
  muted: boolean;
  onMode: (mode: ModeId) => void;
  onSkin: (skin: SkinId) => void;
  onStart: () => void;
  onHow: () => void;
  onToggleMute: () => void;
};

function bestLabel(save: SaveData, mode: ModeId): string {
  const best = save.best[mode];
  if (mode === "championship") {
    return best.time !== null ? formatTime(best.time) : "未有紀錄";
  }
  if (mode === "sprint") {
    return best.score > 0 ? `${best.score.toLocaleString("en-US")} 分` : "未有紀錄";
  }
  return best.distance > 0 ? formatDistance(best.distance) : "未有紀錄";
}

export default function TitleScreen({ save, mode, skin, muted, onMode, onSkin, onStart, onHow, onToggleMute }: Props) {
  const active = modeById(mode);
  return (
    <div className="title-wrap">
      <div className="flex flex-col gap-3">
      <header className="flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="eyebrow">維多利亞港 · 日落龍舟</div>
          <h1 className="display-title mt-2 text-[clamp(38px,7.2vw,78px)]">
            維港龍舟
            <br />
            競渡 <span className="font-[var(--font-num)] text-[0.62em] tracking-[0.04em]">3D</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="display-latin text-[9px] sm:text-[11px]">DRAGON BOAT · HONG KONG</span>
            <span className="hidden h-3 w-px bg-white/20 sm:block" />
            <span className="text-[11px] font-bold tracking-[0.14em] text-[color:var(--gold)]/85">
              一槳一鼓，划出維港
            </span>
          </div>
          <p className="mt-2 hidden max-w-[440px] text-[12px] leading-relaxed text-[color:var(--cream)]/58 sm:block">
            跟住鼓點划槳、左右閃避浮標，喺夕陽同中環天際線前面衝線。三個模式、三款龍舟，即刻落槳。
          </p>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={muted ? "開啟聲音" : "靜音"}
            onClick={onToggleMute}
          >
            {muted ? <SoundOff /> : <SoundOn />}
          </button>
          <button type="button" className="icon-btn" aria-label="玩法說明" onClick={onHow}>
            <HelpIcon />
          </button>
        </div>
      </header>

      <main className="w-full max-w-[470px]">
        <div className="flex items-center justify-between pb-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.28em] text-[color:var(--cream)]/45">
            選擇賽事 · Mode
          </span>
          <span className="flex items-center gap-1 text-[9px] font-bold tracking-[0.18em] text-[color:var(--cream)]/40">
            <TrophyIcon size={12} />
            {save.runs > 0 ? `${save.runs} 場紀錄` : "第一次落槳"}
          </span>
        </div>
        <div className="grid gap-2" role="radiogroup" aria-label="賽事模式">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={mode === item.id}
              className="mode-card"
              data-active={mode === item.id}
              onClick={() => onMode(item.id)}
            >
              <span className="mode-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <b className="text-[14px] tracking-[0.02em]">{item.name}</b>
                  <span className="text-[8px] font-bold tracking-[0.2em] text-[color:var(--cream)]/40">
                    {item.en}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-[color:var(--cream)]/55">
                  {item.tagline}
                </span>
              </span>
              <span className="flex flex-col items-end gap-0.5">
                <span className="text-[8px] font-bold tracking-[0.2em] text-[color:var(--gold)]/70">最佳</span>
                <span className="font-[var(--font-num)] text-[11px] text-[color:var(--cream)]/85">
                  {bestLabel(save, item.id)}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between pb-1.5">
          <span className="text-[9px] font-bold uppercase tracking-[0.28em] text-[color:var(--cream)]/45">
            龍舟塗裝 · Livery
          </span>
          <span className="text-[9px] tracking-[0.16em] text-[color:var(--cream)]/40">
            {SKINS.find((item) => item.id === skin)?.en}
          </span>
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="龍舟塗裝">
          {SKINS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={skin === item.id}
              className="skin-chip"
              data-active={skin === item.id}
              onClick={() => onSkin(item.id)}
            >
              <span
                className="skin-swatch"
                style={{ background: `radial-gradient(circle at 34% 28%, ${item.trim}, ${item.hull} 58%, ${item.hullDeep})`, color: item.glow }}
              />
              <span className="text-[10px] font-bold tracking-[0.04em]">{item.name}</span>
            </button>
          ))}
        </div>
      </main>

      </div>

      <footer className="w-full max-w-[470px]">
        <button type="button" className="cta" onClick={onStart}>
          落槳開賽
          <small>START RACE</small>
        </button>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] tracking-[0.12em] text-[color:var(--cream)]/45">
          <span>
            <b className="text-[color:var(--gold)]/80">空白鍵</b> 或 <b className="text-[color:var(--gold)]/80">點鼓</b> 划槳
          </span>
          <span>
            <b className="text-[color:var(--gold)]/80">A / D</b> · <b className="text-[color:var(--gold)]/80">← →</b> 閃避
          </span>
          <span className="hidden sm:inline">
            <b className="text-[color:var(--gold)]/80">{active.name}</b> {active.tagline}
          </span>
        </div>
      </footer>
  </div>
  );
}
