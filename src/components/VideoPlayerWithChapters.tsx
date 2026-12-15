"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";

export interface VideoChapter {
  readonly time: string;
  readonly seconds: number;
  readonly label: string;
}

export const DEMO_VIDEO_ID = "oKfa7xXFqIY";

export const DEMO_CHAPTERS: readonly VideoChapter[] = [
  { time: "0:00", seconds: 0, label: "Landing overview" },
  { time: "0:15", seconds: 15, label: "Trading mistakes" },
  { time: "0:39", seconds: 39, label: "CoinGecko + trending" },
  { time: "0:55", seconds: 55, label: "Jupiter + AI chat" },
  { time: "1:14", seconds: 74, label: "Chart view + Blinks" },
  { time: "1:24", seconds: 84, label: "Pools vs holding" },
  { time: "1:42", seconds: 102, label: "USDC pay + stock tokens" },
  { time: "2:00", seconds: 120, label: "Wallet + saved limits" },
  { time: "2:30", seconds: 150, label: "Closing summary" },
];

/** Embedded demo player with click-to-seek chapter pills matching the 2:50 walkthrough. */
export default function VideoPlayerWithChapters() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hasJumped, setHasJumped] = useState(false);

  const active = DEMO_CHAPTERS[activeIdx] ?? DEMO_CHAPTERS[0];
  const src = `https://www.youtube-nocookie.com/embed/${DEMO_VIDEO_ID}?rel=0&start=${active.seconds}${hasJumped ? "&autoplay=1" : ""}`;

  return (
    <>
      <div className="mt-6 btn-ink p-1.5 sm:p-2 bg-sheet">
        <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
          <iframe
            key={`${DEMO_VIDEO_ID}-${active.seconds}-${hasJumped ? "play" : "init"}`}
            className="absolute inset-0 w-full h-full"
            src={src}
            title={`WhatIf.sol demo video — ${active.label}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </div>

      {/* Chapter jump buttons */}
      <div className="mt-4 sheet ink-box-soft p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="hand text-[17px] text-navy">Jump to a chapter</span>
          <span className="mono text-[11px] text-ink-3">2:50 walkthrough · {DEMO_CHAPTERS.length} chapters</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {DEMO_CHAPTERS.map((ch, idx) => {
            const selected = idx === activeIdx;
            return (
              <button
                key={ch.time}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setHasJumped(true);
                }}
                className={`text-left px-2.5 py-2 rounded border transition flex items-center gap-2 ${
                  selected
                    ? "bg-note border-navy text-navy font-medium shadow-[2px_2px_0_var(--shadow)]"
                    : "bg-paper/70 border-ink/25 text-ink hover:border-ink"
                }`}
              >
                <span className="mono text-[11.5px] px-1.5 py-0.5 rounded bg-sheet border border-ink/20 text-navy shrink-0">
                  {ch.time}
                </span>
                <span className="text-[13px] truncate">{ch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-6">
        <Link href="/" className="btn-ink px-4 py-2 text-[16px] flex items-center gap-2">
          ← Back to WhatIf.sol
        </Link>
        <Link href="/?demo=1" className="btn-ink px-4 py-2 text-[16px] bg-note flex items-center gap-2">
          <Icon name="bolt" className="text-red" /> Play the 2:30 animated tour
        </Link>
        <a
          href={`https://youtu.be/${DEMO_VIDEO_ID}`}
          target="_blank"
          rel="noreferrer"
          className="hand text-[16px] underline decoration-dotted underline-offset-4"
        >
          Open on YouTube
        </a>
      </div>
    </>
  );
}
