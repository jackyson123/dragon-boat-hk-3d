"use client";

import { HomeIcon, PlayIcon, RestartIcon, SoundOff, SoundOn } from "./icons";

type Props = {
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onToggleMute: () => void;
};

export default function PauseOverlay({ muted, onResume, onRestart, onMenu, onToggleMute }: Props) {
  return (
    <div className="overlay">
      <div className="panel max-w-[440px]">
        <div className="eyebrow">Paused · 暫停</div>
        <h2 className="mt-2 text-2xl font-bold tracking-[0.04em]">抖啖氣，飲啖水</h2>
        <p className="mt-1 text-[11px] leading-relaxed tracking-[0.08em] text-[color:var(--cream)]/50">
          鼓聲停咗，賽事計時都停埋。撳返落去繼續划。
        </p>
        <div className="mt-5 grid gap-2">
          <button type="button" className="cta !py-3.5 !text-[15px]" onClick={onResume}>
            <PlayIcon size={18} />
            繼續比賽
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="ghost-btn" onClick={onRestart}>
              <RestartIcon size={15} />
              重新開始
            </button>
            <button type="button" className="ghost-btn" onClick={onMenu}>
              <HomeIcon size={15} />
              返回主頁
            </button>
          </div>
          <button type="button" className="ghost-btn" onClick={onToggleMute}>
            {muted ? <SoundOff size={15} /> : <SoundOn size={15} />}
            {muted ? "開啟聲音" : "靜音"}
          </button>
        </div>
        <p className="mt-4 text-center text-[9px] tracking-[0.22em] text-[color:var(--cream)]/30">
          ESC / P 繼續 · SPACE 划槳
        </p>
      </div>
    </div>
  );
}
