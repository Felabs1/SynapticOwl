"use client";

/** Icon set and owl mark from the SynapticOwl design prototype. */
import type { ReactNode } from "react";

export type IconName =
  | "arrow"
  | "back"
  | "next"
  | "pause"
  | "play"
  | "mic"
  | "settings"
  | "chevron"
  | "code"
  | "terminal"
  | "copy"
  | "check"
  | "close"
  | "spark"
  | "volume"
  | "book"
  | "question"
  | "wallet"
  | "layers"
  | "external";
export function Icon({
  name,
  size = 18,
  ...props
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const paths: Record<IconName, ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    back: (
      <>
        <path d="M6 5v14M18 5l-9 7 9 7z" />
      </>
    ),
    next: (
      <>
        <path d="M18 5v14M6 5l9 7-9 7z" />
      </>
    ),
    pause: (
      <>
        <path d="M8 5v14M16 5v14" strokeWidth="3" />
      </>
    ),
    play: <path d="m8 5 11 7-11 7z" />,
    mic: (
      <>
        <rect x="9" y="3" width="6" height="12" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
      </>
    ),
    settings: (
      <>
        <path d="m9 3-.7 2.3-2 .9L4 5.7 2 9l1.6 1.8v2.4L2 15l2 3.3 2.3-.5 2 .9L9 21h4l.7-2.3 2-.9 2.3.5 2-3.3-1.6-1.8v-2.4L20 9l-2-3.3-2.3.5-2-.9L13 3z" />
        <circle cx="11" cy="12" r="3" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
    code: (
      <>
        <path d="m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16" />
      </>
    ),
    terminal: (
      <>
        <path d="m5 6 6 6-6 6m8 0h7" />
      </>
    ),
    copy: (
      <>
        <rect x="8" y="8" width="12" height="13" rx="2" />
        <path d="M16 8V3H3v13h5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    spark: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4M18 4h4" />
      </>
    ),
    volume: (
      <>
        <path d="M10 5 5 9H2v6h3l5 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      </>
    ),
    book: (
      <>
        <path d="M12 5c-4-3-9-1-9-1v15s5-2 9 1c4-3 9-1 9-1V4s-5-2-9 1zM12 5v15" />
      </>
    ),
    question: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4M12 16v1" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="3" />
        <path d="M3 8V5l14-3v3M21 11h-6v5h6" />
        <path d="M17 13.5h.01" />
      </>
    ),
    layers: (
      <>
        <path d="m12 3 10 6-10 6L2 9zM3 14l9 5 9-5M3 18l9 5 9-5" />
      </>
    ),
    external: (
      <>
        <path d="M14 3h7v7M21 3 11 13M10 3H4v17h17v-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

export function Owl({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none">
      <path
        d="m5 7 7 5 8-3 8 3 7-5v14c0 9-8 14-15 17C13 35 5 30 5 21Z"
        fill="currentColor"
        fillOpacity=".1"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="m5 11 15 11 15-11M20 22v10" stroke="currentColor" strokeWidth="1.7" />
      <path d="m10 18 6 4-6 3zm20 0-6 4 6 3z" fill="currentColor" />
      <path d="m17 27 3 3 3-3" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}
