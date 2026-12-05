"use client";

import { BuoyIcon, CloseIcon, DrumIcon, FlameIcon, LanternIcon } from "./icons";

type Props = { onClose: () => void };

const STEPS = [
  {
    icon: <DrumIcon size={18} />,
    title: "跟住鼓點划槳",
    en: "Hit the beat",
    body: "畫面中央嘅鼓環每一拍收窄一次。環到嗰一刻撳鼓（Space / 點擊 / 點螢幕鼓），PERFECT 會划得最遠。",
  },
  {
    icon: <BuoyIcon size={18} />,
    title: "左右閃避",
    en: "Steer clear",
    body: "用 A / D、← / → 或兩邊槳掣換線。撞到紅色浮標會減速兼斷連擊，渡輪橫浪就會拖慢你。",
  },
  {
    icon: <LanternIcon size={18} />,
    title: "食金燈籠",
    en: "Collect lanterns",
    body: "金色燈籠俾你一下加速同額外分數，仲會儲少少狂熱能量。",
  },
  {
    icon: <FlameIcon size={18} />,
    title: "連擊入狂熱",
    en: "Build the fever",
    body: "連續準確划槳會儲滿狂熱計，入咗 FEVER 就會加速、分數雙倍，畫面泛金光。",
  },
];

export default function HowToPlay({ onClose }: Props) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="玩法說明">
      <div className="panel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow">How to play · 玩法</div>
            <h2 className="mt-2 text-2xl font-bold tracking-[0.04em]">一槳一鼓，划出維港</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <CloseIcon />
          </button>
        </div>

        <div className="mt-5 grid gap-4">
          {STEPS.map((step, index) => (
            <div key={step.title} className="howto-step">
              <span className="howto-num">{index + 1}</span>
              <span className="mt-0.5 text-[color:var(--gold)]">{step.icon}</span>
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <b className="text-[13px] tracking-[0.03em]">{step.title}</b>
                  <span className="text-[8px] font-bold tracking-[0.2em] text-[color:var(--cream)]/40">
                    {step.en}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[color:var(--cream)]/58">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="text-[9px] font-bold tracking-[0.22em] text-[color:var(--cream)]/40">三個模式</div>
          <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--cream)]/55">
            維港錦標賽：600 米四龍爭標，計名次同時間。60 秒衝刺：一分鐘內划得最遠。無盡巡遊：難度遞增，三條船身划到幾遠得幾遠。
          </p>
        </div>

        <button type="button" className="cta mt-4 !py-3 !text-[14px]" onClick={onClose}>
          明白，落槳
        </button>
      </div>
    </div>
  );
}
