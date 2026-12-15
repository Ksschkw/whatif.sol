"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ParamValue } from "@/lib/sims";
import Icon from "./Icon";

export type DemoMode = "app" | "landing";

type BeatId = "problem" | "meet" | "preswap_safe" | "preswap_rug" | "blink" | "lp_check" | "pay_rwa" | "wallet_memory" | "closing";

interface DemoBeat {
  readonly id: BeatId;
  readonly startSec: number;
  readonly endSec: number;
  readonly sceneTitle: string;
  readonly caption: string;
  readonly cueHint: string;
  readonly targetSelector?: string;
  readonly simId?: string;
  readonly params?: Record<string, ParamValue>;
  readonly runTest?: boolean;
  readonly memoryOn?: boolean;
  readonly illustration?: string;
  readonly customVisual?: "wallet_guardian";
  readonly badgeText?: string;
  readonly chatPrompt?: string;
  readonly chatReply?: string;
}

const TOTAL_DURATION_SEC = 165;

const DEMO_BEATS: readonly DemoBeat[] = [
  {
    id: "problem",
    startSec: 0,
    endSec: 22,
    sceneTitle: "1. The Problem",
    caption: "Everyday users want to swap, LP, or pay on Solana -- without ten-tab dashboards or hidden rug traps.",
    cueHint: "Read Beat 1: Why normies get burned by raw DEX charts, hidden freeze authority, and thin pools.",
    illustration: "/demo/rug-detective.jpg",
    badgeText: "PROBLEM",
  },
  {
    id: "meet",
    startSec: 22,
    endSec: 42,
    sceneTitle: "2. Meet WhatIf.sol",
    caption: "WhatIf.sol pulls live CoinGecko & Solana RPC data into a friendly workbench that tests ideas before you spend a cent.",
    cueHint: "Read Beat 2: Introduce WhatIf.sol + CoinGecko API + zero-hallucination math.",
    targetSelector: '[data-demo="live-bar"]',
    illustration: "/demo/gecko-guide.jpg",
    badgeText: "POWERED BY COINGECKO API",
    simId: "solana_preswap",
  },
  {
    id: "preswap_safe",
    startSec: 42,
    endSec: 62,
    sceneTitle: "3A. Pre-Swap Safety Check (Safe)",
    caption: "Search any token by ticker or mint. WhatIf.sol checks live pool depth, holder concentration, and mint/freeze authority.",
    cueHint: "Read Beat 3A: Point out JUP $250 check -- Mint revoked, Freeze revoked, SAFE TO SWAP.",
    targetSelector: '[data-demo="sample-jup"]',
    simId: "solana_preswap",
    params: {
      tradeUsd: 250,
      liquidityUsd: 450000,
      top10Pct: 22,
      sellPressurePct: 48,
      poolAgeDays: 180,
      mintRevoked: true,
      freezeRevoked: true,
    },
    runTest: true,
    badgeText: "SAFE TO SWAP",
    chatPrompt: "Is JUP safe for a $250 swap right now?",
    chatReply: "Clear for $250: $450k pool depth keeps slippage under 0.12%, and both mint and freeze authorities are revoked.",
  },
  {
    id: "preswap_rug",
    startSec: 62,
    endSec: 77,
    sceneTitle: "3B. Catching a Rug Before You Ape",
    caption: "Now try a thin memecoin: $6k liquidity, 68% held by top 10 wallets, and active freeze authority.",
    cueHint: "Read Beat 3B: Watch the workbench stamp HIGH RUG RISK before a single dollar is lost.",
    targetSelector: '[data-tour="run"]',
    simId: "solana_preswap",
    params: {
      tradeUsd: 500,
      liquidityUsd: 6000,
      top10Pct: 68,
      sellPressurePct: 74,
      poolAgeDays: 0.2,
      mintRevoked: false,
      freezeRevoked: false,
    },
    runTest: true,
    badgeText: "HIGH RUG RISK",
    chatPrompt: "What happens if I put $500 into this new pool?",
    chatReply: "Stop -- risk score 100/100. Active freeze authority lets the creator block sells, and $500 moves price by ~14%.",
  },
  {
    id: "blink",
    startSec: 77,
    endSec: 88,
    sceneTitle: "3C. Shareable Solana Blink",
    caption: "Copy a Solana Action Blink URL (/api/actions/token-check) so anyone can verify and sign an onchain safety receipt.",
    cueHint: "Read Beat 3C: Highlight Copy Blink URL and Solana Actions transaction attestation.",
    targetSelector: '[data-demo="copy-blink-btn"]',
    simId: "solana_preswap",
    badgeText: "SOLANA ACTION BLINK",
  },
  {
    id: "lp_check",
    startSec: 88,
    endSec: 109,
    sceneTitle: "4A. LP Reality Check",
    caption: "CoinGecko pool TVL, 24h volume, and 30-day OHLCV volatility answer: does LPing beat just holding if SOL drops 35%?",
    cueHint: "Read Beat 4A: Fees (+$150) vs impermanent loss (-2.26%) animated day by day.",
    targetSelector: '[data-tour="bench"]',
    simId: "solana_lp",
    params: {
      depositUsd: 1000,
      poolTvlUsd: 500000,
      dailyVolumeUsd: 800000,
      feeTierPct: 0.25,
      priceMovePct: -35,
      days: 30,
    },
    runTest: true,
    badgeText: "COINGECKO 30D OHLCV",
    chatPrompt: "If SOL drops 35% over 30 days, does my LP still beat holding?",
    chatReply: "Yes on this pool: +$150 in fees beats the 2.26% impermanent loss, leaving LP ahead by +$127.",
  },
  {
    id: "pay_rwa",
    startSec: 109,
    endSec: 128,
    sceneTitle: "4B. Pay Any Token & RWA Hedges",
    caption: "Quote live CoinGecko fiat checkout rates (EUR, NGN, GBP -> USDC) and hedge crypto drawdowns with tokenized stocks.",
    cueHint: "Read Beat 4B: Live CoinGecko fiat FX + RWA markets powering everyday payments & hedges.",
    targetSelector: '[data-demo="live-rwa-btn"]',
    simId: "solana_rwa",
    params: {
      mode: "pay",
      merchantAmount: 120,
      currency: "EUR",
      liveFxUsdPerUnit: 1.08,
      poolLiquidityUsd: 120000,
      maxSlippagePct: 1.5,
    },
    runTest: true,
    badgeText: "LIVE FX + RWAS",
  },
  {
    id: "wallet_memory",
    startSec: 128,
    endSec: 149,
    sceneTitle: "5. Wallet Digest & Walrus Memory",
    caption: "Connect Phantom or Solflare to stress-test real holdings -- while Walrus Memory remembers your rules across sessions.",
    cueHint: "Read Beat 5: Show real wallet stress test + Walrus Memory kill switch.",
    targetSelector: '[data-tour="memory"]',
    customVisual: "wallet_guardian",
    simId: "solana_wallet",
    params: {
      portfolioUsd: 2500,
      stablePct: 30,
      solPct: 45,
      altPct: 25,
      solShockPct: -35,
      targetFloorUsd: 1800,
    },
    runTest: true,
    memoryOn: true,
    badgeText: "PHANTOM + WALRUS MEMORY",
    chatPrompt: "Remember my rule: never buy tokens under $50k liquidity.",
    chatReply: "Saved to Walrus Memory. Next session opens with your $50k liquidity floor and safety limits intact.",
  },
  {
    id: "closing",
    startSec: 149,
    endSec: TOTAL_DURATION_SEC,
    sceneTitle: "6. Built for Everyday Solana Users",
    caption: "WhatIf.sol -- zero-jargon consumer safety, live CoinGecko data, Solana RPC & Blinks, and persistent Walrus Memory.",
    cueHint: "Read Beat 6: Clean close -- stop recording at 2:45.",
    illustration: "/demo/gecko-guide.jpg",
    badgeText: "WHATIF.SOL",
  },
];

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

interface TargetRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function WalletGuardianIllustration() {
  return (
    <svg viewBox="0 0 200 200" className="w-full max-w-[190px] aspect-square text-ink" aria-label="Wallet guardian under umbrella">
      <rect x="4" y="4" width="192" height="192" rx="4" fill="#fbfaf6" stroke="rgba(29,31,36,0.18)" strokeWidth="1.5" />
      <g stroke="rgba(35,51,107,0.12)" strokeWidth="1">
        <path d="M40 4 V196 M80 4 V196 M120 4 V196 M160 4 V196 M4 40 H196 M4 80 H196 M4 120 H196 M4 160 H196" />
      </g>
      {/* Gentle ink rain */}
      <g stroke="#23336b" strokeWidth="1.5" strokeLinecap="round" opacity="0.45">
        <path d="M32 22 l-4 10 M64 16 l-4 10 M136 18 l-4 10 M168 26 l-4 10 M24 58 l-4 10 M176 58 l-4 10" />
      </g>
      {/* Sturdy canopy umbrella */}
      <path d="M28 74 Q100 18 172 74 Q152 66 136 74 Q118 66 100 74 Q82 66 64 74 Q46 66 28 74 Z" fill="rgba(46,125,79,0.22)" stroke="#1d1f24" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M100 38 V152 Q100 166 86 164" fill="none" stroke="#1d1f24" strokeWidth="2.4" strokeLinecap="round" />
      {/* Shield + Wallet */}
      <path d="M62 96 H138 V144 Q138 164 100 176 Q62 164 62 144 Z" fill="rgba(35,51,107,0.12)" stroke="#23336b" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="74" y="114" width="52" height="36" rx="4" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2" />
      <path d="M108 127 H128 V137 H108 Q103 132 108 127 Z" fill="rgba(201,138,18,0.35)" stroke="#1d1f24" strokeWidth="1.6" />
      {/* Coin stack */}
      <ellipse cx="144" cy="158" rx="14" ry="5" fill="rgba(201,138,18,0.35)" stroke="#1d1f24" strokeWidth="1.6" />
      <ellipse cx="144" cy="151" rx="14" ry="5" fill="rgba(201,138,18,0.45)" stroke="#1d1f24" strokeWidth="1.6" />
      <ellipse cx="144" cy="144" rx="14" ry="5" fill="rgba(201,138,18,0.55)" stroke="#1d1f24" strokeWidth="1.6" />
    </svg>
  );
}

export default function DemoDirector({
  mode,
  onClose,
  onSwitchBench,
  onApplyDials,
  onToggleMemory,
}: {
  mode: DemoMode;
  onClose: () => void;
  onSwitchBench?: (simId: string) => void;
  onApplyDials?: (simId: string, params: Record<string, ParamValue>, runTest?: boolean) => void;
  onToggleMemory?: (on: boolean) => void;
}) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cleanRecordMode, setCleanRecordMode] = useState(false);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [cursorPt, setCursorPt] = useState<{ x: number; y: number }>({ x: 260, y: 220 });
  const [clickPulse, setClickPulse] = useState(false);
  const lastFiredBeatId = useRef<BeatId | null>(null);

  const activeBeatIndex = useMemo(() => {
    const found = DEMO_BEATS.findIndex((beat) => elapsedSec >= beat.startSec && elapsedSec < beat.endSec);
    return found === -1 ? DEMO_BEATS.length - 1 : found;
  }, [elapsedSec]);

  const beat = DEMO_BEATS[activeBeatIndex];

  // Advance master 2:45 timeline smoothly
  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 0.25 >= TOTAL_DURATION_SEC) {
          setPlaying(false);
          return TOTAL_DURATION_SEC;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => clearInterval(interval);
  }, [playing]);

  // Execute live app choreography once per beat entry
  useEffect(() => {
    if (lastFiredBeatId.current === beat.id) return;
    lastFiredBeatId.current = beat.id;

    if (mode === "app") {
      if (beat.memoryOn !== undefined && onToggleMemory) {
        onToggleMemory(beat.memoryOn);
      }
      if (beat.simId && beat.params && onApplyDials) {
        onApplyDials(beat.simId, beat.params, Boolean(beat.runTest));
      } else if (beat.simId && onSwitchBench) {
        onSwitchBench(beat.simId);
      }
    }

    const measureTarget = () => {
      if (!beat.targetSelector) {
        setTargetRect(null);
        return;
      }
      const elem = document.querySelector(beat.targetSelector);
      if (!elem) {
        setTargetRect(null);
        return;
      }
      const box = elem.getBoundingClientRect();
      if (box.width < 4 || box.height < 4) {
        setTargetRect(null);
        return;
      }
      setTargetRect({ x: box.left, y: box.top, w: box.width, h: box.height });
      setCursorPt({ x: box.left + box.width * 0.52, y: box.top + box.height * 0.52 });
      setClickPulse(true);
      setTimeout(() => setClickPulse(false), 650);
    };

    const timer = setTimeout(measureTarget, 220);
    return () => clearTimeout(timer);
  }, [beat, mode, onApplyDials, onSwitchBench, onToggleMemory]);

  const jumpToBeat = useCallback((index: number) => {
    const safeIdx = Math.max(0, Math.min(DEMO_BEATS.length - 1, index));
    lastFiredBeatId.current = null;
    setElapsedSec(DEMO_BEATS[safeIdx].startSec);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === " ") {
        event.preventDefault();
        setPlaying((prev) => !prev);
      }
      if (event.key.toLowerCase() === "h") {
        setCleanRecordMode((prev) => !prev);
      }
      if (event.key === "ArrowRight") jumpToBeat(activeBeatIndex + 1);
      if (event.key === "ArrowLeft") jumpToBeat(activeBeatIndex - 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeBeatIndex, jumpToBeat, onClose]);

  const showStoryboardModal = mode === "landing" || beat.id === "problem" || beat.id === "meet" || beat.id === "closing";

  return (
    <div className="fixed inset-0 z-[80] pointer-events-none select-none" role="dialog" aria-label="WhatIf.sol Interactive Demo">
      {/* Subtle dim backdrop during full storyboard scenes */}
      {showStoryboardModal && (
        <div className="absolute inset-0 bg-ink/35 backdrop-blur-[1.5px] pointer-events-auto" />
      )}

      {/* Animated SVG hand-drawn callout ring around real UI targets in App mode */}
      {mode === "app" && targetRect && !showStoryboardModal && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <rect
            key={`box-${beat.id}`}
            x={targetRect.x - 6}
            y={targetRect.y - 6}
            width={targetRect.w + 12}
            height={targetRect.h + 12}
            rx={8}
            fill="none"
            stroke="#d9381e"
            strokeWidth="2.8"
            strokeDasharray="10 6"
            className="animate-pulse"
          />
        </svg>
      )}

      {/* Smooth gliding pointer cursor in App mode */}
      {mode === "app" && targetRect && (
        <div
          className="absolute transition-all duration-700 ease-out pointer-events-none z-[85]"
          style={{ left: cursorPt.x, top: cursorPt.y, transform: "translate(-4px, -4px)" }}
          aria-hidden
        >
          {clickPulse && (
            <span className="absolute -left-3 -top-3 w-8 h-8 rounded-full border-2 border-red animate-ping" />
          )}
          <svg width="26" height="28" viewBox="0 0 26 28" className="drop-shadow-[2px_2px_0_rgba(0,0,0,0.35)]">
            <path
              d="M3 2 L22 14 L13 16 L17 25 L13 26.5 L9 17.5 L3 22 Z"
              fill="#fbfaf6"
              stroke="#1d1f24"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Center Storyboard Card (Problem / Meet / Closing, or full visual walkthrough on Landing) */}
      {showStoryboardModal && (
        <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
          <div
            key={beat.id}
            className="pointer-events-auto sheet ink-box max-w-2xl w-full p-5 sm:p-6 grid sm:grid-cols-[210px_1fr] gap-5 items-center bg-sheet"
          >
            <div className="ink-box-soft bg-paper p-2 flex flex-col items-center gap-2">
              {beat.illustration ? (
                <img
                  src={beat.illustration}
                  alt={beat.sceneTitle}
                  className="w-full max-w-[190px] aspect-square object-cover rounded-[3px] border border-ink/20"
                />
              ) : beat.customVisual === "wallet_guardian" ? (
                <WalletGuardianIllustration />
              ) : (
                <img
                  src="/brand/whatif-logo.jpg"
                  alt="WhatIf.sol emblem"
                  className="w-36 h-36 object-contain rounded-[3px]"
                />
              )}
              {beat.badgeText && (
                <span className="stamp text-[10.5px] text-navy">{beat.badgeText}</span>
              )}
            </div>

            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[11px] uppercase tracking-wider text-navy">
                  {beat.sceneTitle}
                </span>
                <span className="mono text-[11px] text-ink-3">
                  {formatTime(elapsedSec)} / {formatTime(TOTAL_DURATION_SEC)}
                </span>
              </div>
              <h2 className="hand text-2xl sm:text-[26px] leading-tight text-ink">
                {beat.caption}
              </h2>

              {beat.id === "problem" && (
                <ul className="text-[13px] text-ink-2 flex flex-col gap-1.5 mt-1">
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red shrink-0" />
                    Hidden freeze authority or active mint traps
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red shrink-0" />
                    Thin liquidity that eats 15% slippage on a $500 swap
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red shrink-0" />
                    Ten-tab DEX charts too technical for everyday users
                  </li>
                </ul>
              )}

              {beat.id === "closing" && (
                <div className="ink-box-soft bg-note/70 p-3 text-[12.5px] flex flex-col gap-1">
                  <div className="flex items-center gap-2 font-semibold text-navy">
                    <img src="/brand/whatif-logo.jpg" alt="WhatIf.sol" className="w-5 h-5 rounded-sm" />
                    WhatIf.sol -- Consumer Apps Track
                  </div>
                  <p className="text-ink-2">
                    CoinGecko API (Onchain Solana Pools, Holders, OHLCV, RWA, FX) + Solana JSON-RPC &amp; Actions/Blinks + Walrus Memory.
                  </p>
                </div>
              )}

              {mode === "landing" && beat.chatReply && (
                <div className="ink-box-soft bg-note/60 p-2.5 text-[12.5px] flex flex-col gap-1">
                  <div className="mono text-[11px] text-ink-3">User: &ldquo;{beat.chatPrompt}&rdquo;</div>
                  <div className="text-ink font-medium">{beat.chatReply}</div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11.5px] text-ink-3">
                <span>Powered by CoinGecko API</span>
                <span>|</span>
                <span>Solana RPC &amp; Blinks</span>
                <span>|</span>
                <span>Walrus Memory</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simulated Plain-English Chat Callout Card during live App beats */}
      {mode === "app" && !showStoryboardModal && beat.chatReply && (
        <div className="fixed bottom-20 left-3 sm:left-6 max-w-sm sheet ink-box p-3 bg-sheet/95 pointer-events-auto z-[82]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="hand text-[14px] text-navy flex items-center gap-1.5">
              <img src="/brand/whatif-logo.jpg" alt="" className="w-4 h-4 rounded-sm" />
              {beat.sceneTitle}
            </span>
            {beat.badgeText && <span className="stamp text-[9.5px] text-green">{beat.badgeText}</span>}
          </div>
          {beat.chatPrompt && (
            <p className="text-[12px] text-ink-3 italic mb-1">&ldquo;{beat.chatPrompt}&rdquo;</p>
          )}
          <p className="text-[13px] text-ink leading-snug">{beat.chatReply}</p>
        </div>
      )}

      {/* Clean bottom subtitle + Voiceover Cue + Director Controls */}
      <div className="fixed bottom-3 inset-x-3 flex justify-center pointer-events-none z-[90]">
        {cleanRecordMode ? (
          <div className="pointer-events-auto sheet ink-box-soft px-3 py-1 bg-sheet/90 flex items-center gap-3 text-[12px]">
            <span className="mono text-navy">
              {formatTime(elapsedSec)} / {formatTime(TOTAL_DURATION_SEC)}
            </span>
            <span className="text-ink-2 hidden sm:inline">{beat.sceneTitle}</span>
            <button
              onClick={() => setCleanRecordMode(false)}
              className="underline decoration-dotted text-ink-3 hover:text-ink"
              title="Show controls (or press H)"
            >
              Show controls
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto sheet ink-box px-3.5 py-2.5 max-w-3xl w-full bg-sheet/95 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="stamp text-[10px] text-navy">{beat.sceneTitle}</span>
              <span className="mono text-[12px] text-ink-2">
                {formatTime(elapsedSec)} / {formatTime(TOTAL_DURATION_SEC)}
              </span>
              <span className="text-[12px] text-ink-3 flex-1 truncate hidden sm:inline">
                {beat.cueHint}
              </span>
              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  onClick={() => jumpToBeat(activeBeatIndex - 1)}
                  className="btn-ink px-2 py-0.5 text-[12px]"
                  title="Previous beat (Left arrow)"
                >
                  Prev
                </button>
                <button
                  onClick={() => {
                    if (elapsedSec >= TOTAL_DURATION_SEC) {
                      lastFiredBeatId.current = null;
                      setElapsedSec(0);
                      setPlaying(true);
                    } else {
                      setPlaying((prev) => !prev);
                    }
                  }}
                  className="btn-ink px-2.5 py-0.5 text-[12px] bg-note"
                  title="Play or pause (Space)"
                >
                  {elapsedSec >= TOTAL_DURATION_SEC ? "Replay" : playing ? "Pause" : "Play"}
                </button>
                <button
                  onClick={() => jumpToBeat(activeBeatIndex + 1)}
                  className="btn-ink px-2 py-0.5 text-[12px]"
                  title="Next beat (Right arrow)"
                >
                  Next
                </button>
                <button
                  onClick={() => setCleanRecordMode(true)}
                  className="border border-dashed border-ink/40 hover:border-ink rounded px-2 py-0.5 text-[11.5px] text-ink-2"
                  title="Minimize director bar while screen recording (press H)"
                >
                  Clean Record (H)
                </button>
                <button
                  onClick={onClose}
                  className="p-1 text-ink-3 hover:text-ink"
                  aria-label="Exit Demo"
                  title="Exit Demo (Esc)"
                >
                  <Icon name="xmark" />
                </button>
              </div>
            </div>

            {/* Interactive beat progress track */}
            <div className="flex gap-1 items-center">
              {DEMO_BEATS.map((item, idx) => {
                const spanPct = ((item.endSec - item.startSec) / TOTAL_DURATION_SEC) * 100;
                const fillPct =
                  elapsedSec >= item.endSec
                    ? 100
                    : elapsedSec <= item.startSec
                      ? 0
                      : ((elapsedSec - item.startSec) / (item.endSec - item.startSec)) * 100;
                return (
                  <button
                    key={item.id}
                    onClick={() => jumpToBeat(idx)}
                    style={{ width: `${spanPct}%` }}
                    className="h-2 rounded-full bg-ink/15 overflow-hidden hover:ring-1 hover:ring-navy text-left"
                    title={`${item.sceneTitle} (${formatTime(item.startSec)})`}
                    aria-label={`Jump to ${item.sceneTitle}`}
                  >
                    <div
                      className="h-full bg-navy transition-all duration-200"
                      style={{ width: `${fillPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
