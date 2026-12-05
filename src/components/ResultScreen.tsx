"use client";

import { modeById, skinById } from "@/lib/game/constants";
import type { BestRecord } from "@/lib/game/storage";
import { HomeIcon, RestartIcon, TrophyIcon } from "./icons";
import type { RunResult } from "./types";
import { formatDistance, formatTime, ordinal } from "./types";

type Props = {
  result: RunResult;
  best: BestRecord;
  onAgain: () => void;
  onSwitchMode: () => void;
  onMenu: () => void;
};

export default function ResultScreen({ result, best, onAgain, onSwitchMode, onMenu }: Props) {
  const mode = modeById(result.mode);
  const skin = skinById(result.skin);
  const championship = result.mode === "championship";
  const reasonText =
    result.reason === "finish"
      ? "衝線完成 · FINISH"
      : result.reason === "time"
        ? "時間到 · TIME UP"
        : "船身入水 · HULL DOWN";

  return (
    <div className="overlay">
      <div className="panel" style={{ borderColor: `${skin.glow}55` }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow">{mode.en} · Race Complete</div>
            <h2 className="mt-2 text-2xl font-bold tracking-[0.04em] sm:text-3xl">
              {championship ? (result.place === 1 ? "維港第一！" : "比賽完成") : result.reason === "sunk" ? "今次到此為止" : "衝刺完成"}
            </h2>
            <p className="mt-1 text-[11px] tracking-[0.14em] text-[color:var(--cream)]/50">{reasonText}</p>
          </div>
          {result.newBest || result.newTime || result.newDistance ? (
            <span className="new-best">
              <TrophyIcon size={12} /> PERSONAL BEST
            </span>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2">
          {championship ? (
            <>
              <div className="flex items-end gap-2">
                <span className="result-rank">
                  {result.place}
                  <span className="text-[0.42em] tracking-[0.08em]">{ordinal(result.place)}</span>
                </span>
                <span className="pb-1 text-[11px] font-bold tracking-[0.2em] text-[color:var(--cream)]/45">
                  PLACE · 名次
                </span>
              </div>
              <div className="flex items-end gap-2">
                <span className="font-[var(--font-num)] text-3xl text-[color:var(--cream)]/92">
                  {formatTime(result.time)}
                </span>
                <span className="pb-1 text-[10px] font-bold tracking-[0.2em] text-[color:var(--cream)]/40">
                  RACE TIME
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <span className="result-rank">{Math.round(result.distance)}</span>
                <span className="pb-1 text-[11px] font-bold tracking-[0.2em] text-[color:var(--cream)]/45">
                  METRES · 距離
                </span>
              </div>
              <div className="flex items-end gap-2">
                <span className="font-[var(--font-num)] text-3xl text-[color:var(--cream)]/92">
                  {result.score.toLocaleString("en-US")}
                </span>
                <span className="pb-1 text-[10px] font-bold tracking-[0.2em] text-[color:var(--cream)]/40">
                  SCORE
                </span>
              </div>
            </>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="result-stat">
            <dt>Score 分數</dt>
            <dd>{result.score.toLocaleString("en-US")}</dd>
          </div>
          <div className="result-stat">
            <dt>Best Combo 連擊</dt>
            <dd>×{result.bestCombo}</dd>
          </div>
          <div className="result-stat">
            <dt>Perfect</dt>
            <dd>{result.perfects}</dd>
          </div>
          <div className="result-stat">
            <dt>Strokes 划槳</dt>
            <dd>{result.strokes}</dd>
          </div>
        </dl>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/5 px-2 py-1.5">
            <div className="text-[8px] tracking-[0.2em] text-emerald-200/60">GOOD</div>
            <div className="font-[var(--font-num)] text-sm text-emerald-200/90">{result.goods}</div>
          </div>
          <div className="rounded-xl border border-rose-300/20 bg-rose-300/5 px-2 py-1.5">
            <div className="text-[8px] tracking-[0.2em] text-rose-200/60">MISS</div>
            <div className="font-[var(--font-num)] text-sm text-rose-200/90">{result.misses}</div>
          </div>
          <div className="rounded-xl border border-sky-300/20 bg-sky-300/5 px-2 py-1.5">
            <div className="text-[8px] tracking-[0.2em] text-sky-200/60">碰撞</div>
            <div className="font-[var(--font-num)] text-sm text-sky-200/90">{result.hits}</div>
          </div>
        </div>

        <p className="mt-4 text-[10px] tracking-[0.12em] text-[color:var(--cream)]/40">
          {championship
            ? `個人最佳時間 ${best.time !== null ? formatTime(best.time) : "未有紀錄"} · 最佳分數 ${best.score.toLocaleString("en-US")}`
            : `個人最佳距離 ${formatDistance(best.distance)} · 最佳分數 ${best.score.toLocaleString("en-US")}`}
        </p>

        <div className="mt-5 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
          <button type="button" className="cta !py-3.5 !text-[15px]" onClick={onAgain}>
            <RestartIcon size={18} />
            再嚟一次
          </button>
          <button type="button" className="ghost-btn" onClick={onSwitchMode}>
            轉模式
          </button>
          <button type="button" className="ghost-btn" onClick={onMenu}>
            <HomeIcon size={15} />
            主頁
          </button>
        </div>
      </div>
    </div>
  );
}
