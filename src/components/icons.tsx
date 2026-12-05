import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

export function SoundOn(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M4 10v4a1 1 0 0 0 1 1h3l4 3V6L8 9H5a1 1 0 0 0-1 1Z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}

export function SoundOff(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M4 10v4a1 1 0 0 0 1 1h3l4 3V6L8 9H5a1 1 0 0 0-1 1Z" />
      <path d="m17 9 5 6M22 9l-5 6" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M9 5v14M15 5v14" strokeWidth={2.4} />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function RestartIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M4 5v5h5" />
      <path d="M4.6 13a8 8 0 1 0 2-7" />
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="m4 11 8-6 8 6" />
      <path d="M6 10v9h12v-9" />
    </svg>
  );
}

export function HelpIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <circle cx="12" cy="12" r="8.4" />
      <path d="M9.7 9.4a2.4 2.4 0 1 1 3.2 2.3c-.6.2-.9.8-.9 1.4v.4" />
      <path d="M12 17h.01" strokeWidth={2.4} />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function TrophyIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" />
      <path d="M12 14v4M8.5 20h7" />
    </svg>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M12 3c3.5 4 5.5 6.2 5.5 9a5.5 5.5 0 0 1-11 0c0-1.4.6-2.6 1.6-3.8.3 1 .9 1.7 1.7 2.2.1-2.5.9-5 2.2-7.4Z" />
    </svg>
  );
}

export function LanternIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <ellipse cx="12" cy="12" rx="6" ry="7" />
      <path d="M9 5.5h6M12 3v2M9 19h6M12 19v2M8 12h8" />
    </svg>
  );
}

export function BuoyIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <path d="M12 3.5c2.2 0 4 1.9 4 4.2 0 3.2-4 7.8-4 7.8S8 10.9 8 7.7c0-2.3 1.8-4.2 4-4.2Z" />
      <path d="M5 14.5c2 0 2.6 1.2 7 1.2s5-1.2 7-1.2M6 19h12" />
    </svg>
  );
}

export function DrumIcon(props: IconProps) {
  return (
    <svg {...base(props)} aria-hidden="true">
      <ellipse cx="12" cy="7" rx="7" ry="3" />
      <path d="M5 7v9c0 1.7 3.1 3 7 3s7-1.3 7-3V7" />
      <path d="M8.5 9.5 6 13M15.5 9.5 18 13" />
    </svg>
  );
}
