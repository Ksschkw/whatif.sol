"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ParamValue } from "@/lib/sims";
import { renderStoryScene, type StorySceneId } from "./DemoScenes";

export type DemoMode = "app" | "landing";

type EditorialArtKey = "rug-detective" | "gecko-guide" | "lp-scale" | "fx-world" | "whatif-logo";

const ART_PATHS: Readonly<Record<EditorialArtKey, string>> = {
  "rug-detective": "/demo/rug-detective.jpg",
  "gecko-guide": "/demo/gecko-guide.jpg",
  "lp-scale": "/demo/lp-scale.jpg",
  "fx-world": "/demo/fx-world.jpg",
  "whatif-logo": "/brand/whatif-logo.jpg",
};

interface DemoStep {
  readonly id: string;
  readonly actLabel: string;
  readonly badge: string;
  readonly title: string;
  readonly caption: string;
  readonly durationMs: number;
  readonly kind: "story" | "spotlight";
  readonly storyScene?: StorySceneId;
  readonly editorialImage?: EditorialArtKey;
  readonly targetSelector?: string;
  readonly simId?: string;
  readonly params?: Record<string, ParamValue>;
  readonly runTest?: boolean;
  readonly demoAction?: "open-browse" | "close-browse" | "load-jup";
  readonly demoView?: "scene" | "graph";
  readonly mobileTab?: "chat" | "bench";
  readonly chatCallout?: { readonly ask: string; readonly reply: string };
}

const DEMO_STEPS: readonly DemoStep[] = [
  {
    id: "act1-story-trap",
    actLabel: "ACT 1 · EVERYDAY GAPS",
    badge: "4 REAL SOLANA PROBLEMS",
    title: "BEYOND JUST MEME RUGS",
    caption: "Swaps hide freeze traps and falling-faster drops, LPs lose to IL, FX blurs, and wallets crash.",
    durationMs: 9000,
    kind: "story",
    storyScene: "blind_trap",
    editorialImage: "rug-detective",
    simId: "solana_preswap",
    demoAction: "close-browse",
    demoView: "scene",
  },
  {
    id: "act1-spot-thin",
    actLabel: "ACT 1 · EVERYDAY GAPS",
    badge: "THIN POOL + FREEZE",
    title: "BEFORE YOU SPEND $500",
    caption: "$500 into a $6k pool with active freeze triggers ~14% slippage.",
    durationMs: 8000,
    kind: "spotlight",
    targetSelector: '[data-demo="live-bar"]',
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
    demoView: "scene",
    mobileTab: "bench",
  },
  {
    id: "act1-spot-rug-stamp",
    actLabel: "ACT 1 · EVERYDAY GAPS",
    badge: "HIGH RUG RISK CAUGHT",
    title: "THE BIG RED TEST",
    caption: "WhatIf.sol flags Freeze Authority active before you lose a cent.",
    durationMs: 7000,
    kind: "spotlight",
    targetSelector: '[data-tour="run"]',
    simId: "solana_preswap",
    runTest: true,
    mobileTab: "bench",
  },
  {
    id: "act2-story-engine",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "COINGECKO + PRICE MOTION",
    title: "COINGECKO DATA + SPEED MATH",
    caption: "Live CoinGecko Demo API feeds pool depth, 48h price speed/accel, and Solana RPC into math.",
    durationMs: 8000,
    kind: "story",
    storyScene: "coingecko_engine",
    editorialImage: "gecko-guide",
    simId: "solana_preswap",
  },
  {
    id: "act2-spot-browse",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "TRENDING TOKEN BROWSER",
    title: "BROWSE TRENDING TOKENS LIVE",
    caption: "Pick any trending or top-traded Solana pool pulled live from CoinGecko.",
    durationMs: 8000,
    kind: "spotlight",
    targetSelector: '[data-demo="token-browser"], [data-demo="browse-tokens-btn"]',
    simId: "solana_preswap",
    demoAction: "open-browse",
    mobileTab: "bench",
  },
  {
    id: "act2-spot-safe-jup",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "SAFE + SPEED BADGES",
    title: "LIVE JUP CHECK + PRICE VELOCITY",
    caption: "Pulls real pool depth, mint/freeze RPC status, and 48h Price Speed & Acceleration badges.",
    durationMs: 10000,
    kind: "spotlight",
    targetSelector: '[data-demo="live-badges"], [data-demo="sample-jup"]',
    simId: "solana_preswap",
    demoAction: "load-jup",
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
    mobileTab: "bench",
    chatCallout: {
      ask: "Is JUP safe for a $250 swap?",
      reply: "Clear: live CoinGecko depth + revoked authorities + steady velocity.",
    },
  },
  {
    id: "act2-spot-agent",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "LIVE-TOKEN AI AGENT",
    title: "CHAT KNOWS THE LIVE TOKEN",
    caption: "The AI already sees whichever token you loaded, calls CoinGecko/RPC tools, and saves rules.",
    durationMs: 9000,
    kind: "spotlight",
    targetSelector: '[data-tour="chat"]',
    simId: "solana_preswap",
    mobileTab: "chat",
    chatCallout: {
      ask: "Agent, inspect this loaded token against my $50k limit.",
      reply: "Matched your live token context on CoinGecko + Solana RPC; within saved rules.",
    },
  },
  {
    id: "act2-spot-blink",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "PICTURE -> GRAPH + BLINK",
    title: "GRAPH MODE & SOLANA BLINK",
    caption: "Watch the bench flip cleanly to Graph view, or copy /api/actions/token-check for a Blink.",
    durationMs: 10000,
    kind: "spotlight",
    targetSelector: '[data-demo="view-switch"], [data-demo="copy-blink-btn"]',
    simId: "solana_preswap",
    demoView: "graph",
    mobileTab: "bench",
  },
  {
    id: "act2-story-lp",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "COINGECKO 30D OHLCV",
    title: "DOES LPING BEAT JUST HOLDING?",
    caption: "Live pool TVL, 24h volume, and 30d volatility weigh fees against impermanent loss.",
    durationMs: 8000,
    kind: "story",
    storyScene: "lp_race",
    editorialImage: "lp-scale",
    simId: "solana_lp",
    demoView: "scene",
  },
  {
    id: "act2-spot-lp",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "+$127 NET AHEAD",
    title: "SOL DROPS -35% OVER 30 DAYS",
    caption: "Projected +$150 trading fees beat -2.26% impermanent loss in Picture or Graph mode.",
    durationMs: 10000,
    kind: "spotlight",
    targetSelector: '[data-tour="bench"]',
    simId: "solana_lp",
    demoView: "scene",
    params: {
      depositUsd: 1000,
      poolTvlUsd: 500000,
      dailyVolumeUsd: 800000,
      feeTierPct: 0.25,
      priceMovePct: -35,
      days: 30,
    },
    runTest: true,
    mobileTab: "bench",
    chatCallout: {
      ask: "If SOL drops 35%, does my LP still win?",
      reply: "Yes on this pool: +$150 fees outweigh $23 IL, leaving LP +$127 ahead.",
    },
  },
  {
    id: "act2-story-rwa",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "PAY ANY TOKEN + RWAS",
    title: "EVERYDAY FX & RWA HEDGES",
    caption: "Quote EUR, NGN, or GBP checkout with live CoinGecko FX and tokenized RWAs.",
    durationMs: 8000,
    kind: "story",
    storyScene: "pay_rwa_hedge",
    editorialImage: "fx-world",
    simId: "solana_rwa",
  },
  {
    id: "act2-spot-rwa",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "LIVE COINGECKO FX",
    title: "EUR 120 CHECKOUT -> USDC",
    caption: "Verifies token pool liquidity and converts live via /simple/price and /rwas/markets.",
    durationMs: 10000,
    kind: "spotlight",
    targetSelector: '[data-demo="live-rwa-btn"]',
    simId: "solana_rwa",
    params: {
      mode: "pay",
      merchantAmount: 120,
      currency: "EUR",
      liveFxUsdPerUnit: 1.074,
      poolLiquidityUsd: 120000,
      maxSlippagePct: 1.5,
    },
    runTest: true,
    mobileTab: "bench",
  },
  {
    id: "act2-story-my-checks",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "MULTI-WALLET + MY CHECKS",
    title: "RULES THAT FOLLOW EVERYWHERE",
    caption: "Read-only Phantom/Solflare connect; personal rules save cleanly in My checks.",
    durationMs: 8000,
    kind: "story",
    storyScene: "my_checks",
    editorialImage: "whatif-logo",
    simId: "solana_wallet",
  },
  {
    id: "act2-spot-wallet",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "READ-ONLY WALLET CONNECT",
    title: "CONNECT WALLET · STRESS-TEST",
    caption: "Discovers Phantom, Solflare & more read-only (never signs), then stress-tests holdings.",
    durationMs: 10000,
    kind: "spotlight",
    targetSelector: '[data-demo="wallet-connect-btn"], [data-tour="bench"]',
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
    mobileTab: "bench",
  },
  {
    id: "act2-spot-memory",
    actLabel: "ACT 2 · WHATIF.SOL",
    badge: "TYPE DIALS + MY CHECKS",
    title: "CLICK TO TYPE DIALS · MY CHECKS",
    caption: "Click any dial number to type exact amounts, and save rules like min $50k depth in My checks.",
    durationMs: 12000,
    kind: "spotlight",
    targetSelector: '[data-tour="ledger"], [data-tour="controls"]',
    mobileTab: "bench",
    chatCallout: {
      ask: "Remember: never buy pools below $50k depth.",
      reply: "Saved to My checks. Every future check uses your limit.",
    },
  },
  {
    id: "act2-closing",
    actLabel: "EVERYDAY SOLANA SAFETY",
    badge: "TRY IT LIVE",
    title: "WHATIF.SOL",
    caption: "Four Solana checks, CoinGecko velocity & FX, Picture/Graph, Blinks, AI tools & My checks.",
    durationMs: 15000,
    kind: "story",
    storyScene: "closing",
  },
];

const TOTAL_MS = DEMO_STEPS.reduce((acc, step) => acc + step.durationMs, 0);

function formatSec(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function queryVisibleTarget(selector?: string): Element | null {
  if (!selector) return null;
  // Evaluate comma-separated candidates in priority order rather than document order
  for (const part of selector.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    for (const el of document.querySelectorAll(trimmed)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

interface CalloutPlacement {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly pointerSide: "top" | "bottom" | "none";
}

function placeCalloutSafely(rect: DOMRect, vw: number, vh: number): CalloutPlacement {
  const isMobile = vw < 640;
  const width = isMobile ? Math.min(vw - 20, 356) : Math.min(370, vw - 32);
  const estHeight = isMobile ? 168 : 190;
  const gap = 16;
  const pad = 10;
  const minTop = 58;

  // On desktop, if spotlighting a right-column workbench area with generous room on the left,
  // place the callout beside it (over chat/sidebar edge) so the live canvas stays 100% unobstructed.
  const spaceLeft = rect.left - pad;
  if (!isMobile && vw >= 1024 && spaceLeft >= width + 20) {
    return {
      top: Math.max(minTop + 12, Math.min(rect.top + 12, vh - estHeight - 20)),
      left: rect.left - width - 20,
      width,
      pointerSide: "none",
    };
  }

  const centerX = rect.left + rect.width / 2;
  const left = Math.max(pad, Math.min(centerX - width / 2, vw - width - pad));

  const spaceBelow = vh - rect.bottom - pad;
  const spaceAbove = rect.top - minTop;

  if (spaceBelow >= estHeight + gap) {
    return { top: rect.bottom + gap, left, width, pointerSide: "top" };
  }
  if (spaceAbove >= estHeight + gap) {
    return { top: Math.max(minTop, rect.top - estHeight - gap), left, width, pointerSide: "bottom" };
  }
  return {
    top: Math.max(minTop, vh - estHeight - (isMobile ? 14 : 24)),
    left: isMobile ? (vw - width) / 2 : vw - width - 20,
    width,
    pointerSide: "none",
  };
}

type Props = {
  mode: DemoMode;
  onClose: () => void;
  onSwitchBench?: (simId: string) => void;
  onApplyDials?: (simId: string, params: Record<string, ParamValue>, runTest?: boolean) => void;
  onSwitchMobileTab?: (tab: "chat" | "bench") => void;
};

export default function DemoDirector({
  mode,
  onClose,
  onSwitchBench,
  onApplyDials,
  onSwitchMobileTab,
}: Props) {
  const maskId = useId();
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cleanMode, setCleanMode] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  const appliedRef = useRef<string>("");
  const currentStep = DEMO_STEPS[stepIndex] ?? DEMO_STEPS[0];
  const callbacksRef = useRef({
    onSwitchBench,
    onApplyDials,
    onSwitchMobileTab,
    onClose,
  });
  useEffect(() => {
    callbacksRef.current = {
      onSwitchBench,
      onApplyDials,
      onSwitchMobileTab,
      onClose,
    };
  });

  const elapsedMsBeforeStep = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < stepIndex; i++) sum += DEMO_STEPS[i].durationMs;
    return sum;
  }, [stepIndex]);

  const [stepProgressMs, setStepProgressMs] = useState(0);
  const totalElapsedMs = elapsedMsBeforeStep + stepProgressMs;

  // Apply app state transitions cleanly when entering a step (never cancelled by parent re-renders)
  useEffect(() => {
    if (appliedRef.current === currentStep.id) return;
    appliedRef.current = currentStep.id;

    if (mode !== "app") return;
    const cb = callbacksRef.current;
    if (currentStep.demoAction || currentStep.demoView) {
      window.dispatchEvent(
        new CustomEvent("whatif-demo", {
          detail: { action: currentStep.demoAction, view: currentStep.demoView },
        }),
      );
    }
    if (currentStep.mobileTab) cb.onSwitchMobileTab?.(currentStep.mobileTab);
    if (currentStep.simId && currentStep.params) {
      cb.onApplyDials?.(currentStep.simId, currentStep.params, Boolean(currentStep.runTest));
    } else if (currentStep.simId && currentStep.runTest) {
      cb.onApplyDials?.(currentStep.simId, {}, true);
    } else if (currentStep.simId) {
      cb.onSwitchBench?.(currentStep.simId);
    }
  }, [currentStep, mode]);

  // Measure live spotlight element cleanly on resize/step change
  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (currentStep.kind !== "spotlight") {
      setTargetRect(null);
      return;
    }
    const el = queryVisibleTarget(currentStep.targetSelector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    try {
      el.scrollIntoView({ behavior: "auto", block: "nearest", inline: "nearest" });
    } catch {}
    setTargetRect(el.getBoundingClientRect());
  }, [currentStep]);

  useEffect(() => {
    let ro: ResizeObserver | null = null;
    const syncAndObserve = () => {
      measure();
      if (!ro && currentStep.kind === "spotlight" && typeof ResizeObserver !== "undefined") {
        const el = queryVisibleTarget(currentStep.targetSelector);
        if (el) {
          ro = new ResizeObserver(() => {
            setTargetRect(el.getBoundingClientRect());
          });
          ro.observe(el);
        }
      }
    };
    const t1 = setTimeout(syncAndObserve, 120);
    const t2 = setTimeout(syncAndObserve, 450);
    const t3 = setTimeout(syncAndObserve, 1150);
    const t4 = setTimeout(syncAndObserve, 2200);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, currentStep]);

  // Zero-click autonomous timer loop
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      setStepProgressMs((prev) => {
        const next = prev + delta;
        if (next >= currentStep.durationMs) {
          if (stepIndex < DEMO_STEPS.length - 1) {
            setStepIndex((idx) => Math.min(DEMO_STEPS.length - 1, idx + 1));
            return 0;
          }
          setPlaying(false);
          onClose();
          return currentStep.durationMs;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(tick);
  }, [playing, currentStep, stepIndex, onClose]);

  // Keyboard shortcuts: Space pause/play, H clean recording mode, Esc exit, Arrows navigate
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key.toLowerCase() === "h") setCleanMode((c) => !c);
      else if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") {
        setStepIndex((i) => Math.min(DEMO_STEPS.length - 1, i + 1));
        setStepProgressMs(0);
      } else if (e.key === "ArrowLeft") {
        setStepIndex((i) => Math.max(0, i - 1));
        setStepProgressMs(0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const jumpTo = (idx: number) => {
    appliedRef.current = "";
    setStepIndex(idx);
    setStepProgressMs(0);
    setPlaying(true);
  };

  const progressPct = Math.min(100, (totalElapsedMs / TOTAL_MS) * 100);
  const placement = useMemo(
    () => (targetRect ? placeCalloutSafely(targetRect, viewport.w, viewport.h) : null),
    [targetRect, viewport],
  );

  return (
    <div
      className="fixed inset-0 z-[900] pointer-events-none select-none"
      role="dialog"
      aria-modal="true"
      aria-label="WhatIf.sol Demo Tour"
    >
      {/* Top thin progress hairline (always clean even in recording mode) */}
      <div className="fixed top-0 inset-x-0 h-[3px] bg-ink/15 z-[950]">
        <div className="h-full bg-red transition-[width] duration-150" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Minimal top-right recording HUD (press H for ultra-clean REC-only indicator) */}
      <div className="fixed top-2.5 right-2.5 z-[950] pointer-events-auto flex items-center gap-1.5 sheet ink-box px-2 py-1 text-[11.5px]">
        <span className="inline-flex items-center gap-1 mono font-bold text-red">
          <span className="w-2 h-2 rounded-full bg-red animate-pulse" />
          REC {formatSec(totalElapsedMs)} / {formatSec(TOTAL_MS)}
        </span>
        {!cleanMode && (
          <>
            <button
              onClick={() => setPlaying((p) => !p)}
              className="mono text-[10px] px-1.5 py-0.5 rounded border border-ink/25 hover:bg-note text-ink"
              title={playing ? "Pause (Space)" : "Play (Space)"}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <button
              onClick={() => jumpTo(Math.max(0, stepIndex - 1))}
              disabled={stepIndex === 0}
              className="hidden sm:inline-flex mono text-[10px] px-1.5 py-0.5 rounded border border-ink/25 hover:bg-note disabled:opacity-35 text-ink"
              title="Previous step"
            >
              Prev
            </button>
            <button
              onClick={() => jumpTo(Math.min(DEMO_STEPS.length - 1, stepIndex + 1))}
              disabled={stepIndex === DEMO_STEPS.length - 1}
              className="hidden sm:inline-flex mono text-[10px] px-1.5 py-0.5 rounded border border-ink/25 hover:bg-note disabled:opacity-35 text-ink"
              title="Next step"
            >
              Next
            </button>
            <button
              onClick={() => setCleanMode(true)}
              className="hidden sm:inline-block mono text-[10px] px-1.5 py-0.5 rounded border border-ink/25 hover:bg-note text-ink-2"
              title="Clean Record Mode (press H to toggle)"
            >
              Clean (H)
            </button>
            <button
              onClick={onClose}
              className="px-1.5 py-0.5 rounded border border-red/40 text-red hover:bg-red/10 mono text-[10px]"
              title="Exit Demo (Esc)"
            >
              Exit
            </button>
          </>
        )}
      </div>

      {/* PHASE A: Full-bleed Illustrated Story Card */}
      {currentStep.kind === "story" && currentStep.storyScene && (
        <div className="fixed inset-0 z-[910] bg-ink/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 pointer-events-auto">
          <div className="w-full max-w-2xl sheet ink-box p-4 sm:p-6 flex flex-col gap-3 max-h-[92dvh] overflow-y-auto pb-tour-card">
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-ink/30 pb-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <span className="mono text-[10px] font-bold px-2 py-0.5 rounded bg-navy text-sheet">
                  {currentStep.actLabel}
                </span>
                <span className="stamp text-[10.5px] text-red">{currentStep.badge}</span>
                <span className="mono text-[10px] text-ink-3">
                  {stepIndex + 1}/{DEMO_STEPS.length}
                </span>
              </div>
              <button
                onClick={onClose}
                className="w-7 h-7 flex items-center justify-center rounded border border-ink/30 hover:bg-note text-ink shrink-0 font-bold text-[13px]"
                title="Close demo (Esc)"
                aria-label="Close demo"
              >
                ✕
              </button>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="hand text-2xl sm:text-3xl text-ink leading-tight">{currentStep.title}</h3>
                <p className="text-[13.5px] sm:text-[15.5px] text-ink-2 mt-1 leading-snug">{currentStep.caption}</p>
              </div>
              {currentStep.editorialImage && (
                <span className="sheet w-16 h-16 sm:w-20 sm:h-20 p-1 rounded-[4px] border-[1.5px] border-ink/50 shrink-0 shadow-[2px_2px_0_var(--shadow)] rotate-[1.2deg] bg-paper overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ART_PATHS[currentStep.editorialImage]}
                    alt={currentStep.title}
                    className="w-full h-full object-cover rounded-[2px]"
                  />
                </span>
              )}
            </div>

            {renderStoryScene(currentStep.storyScene)}

            {!cleanMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-dashed border-ink/25">
                <div className="flex gap-1">
                  {[
                    { label: "Act 1", idx: 0 },
                    { label: "Browse", idx: 4 },
                    { label: "AI Agent", idx: 6 },
                    { label: "LP vs Hold", idx: 8 },
                    { label: "Pay/RWA", idx: 10 },
                    { label: "My checks", idx: 12 },
                    { label: "Summary", idx: 15 },
                  ].map((pill) => (
                    <button
                      key={pill.label}
                      onClick={() => jumpTo(pill.idx)}
                      className={`mono text-[10px] px-1.5 py-0.5 rounded border ${
                        stepIndex >= pill.idx && (DEMO_STEPS[pill.idx + 1] ? stepIndex < pill.idx + 3 : true)
                          ? "border-navy bg-navy text-sheet"
                          : "border-ink/25 text-ink-3 hover:text-ink"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
                <span className="mono text-[10px] text-ink-3">
                  Auto-playing · press Space to pause or H for clean record
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE B: SVG Evenodd Spotlight Over Live App + Collision-Free Callout Card */}
      {currentStep.kind === "spotlight" && (
        <>
          <svg
            className="fixed inset-0 w-full h-full z-[910] pointer-events-none"
            width={viewport.w}
            height={viewport.h}
            aria-hidden
          >
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
                {targetRect && (
                  <rect
                    x={Math.max(4, targetRect.left - 8)}
                    y={Math.max(4, targetRect.top - 8)}
                    width={Math.min(viewport.w - 8, targetRect.width + 16)}
                    height={Math.min(viewport.h - 8, targetRect.height + 16)}
                    rx="8"
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width={viewport.w}
              height={viewport.h}
              fill="rgba(18, 22, 31, 0.56)"
              mask={`url(#${maskId})`}
            />
            {targetRect && (
              <rect
                x={Math.max(4, targetRect.left - 8)}
                y={Math.max(4, targetRect.top - 8)}
                width={Math.min(viewport.w - 8, targetRect.width + 16)}
                height={Math.min(viewport.h - 8, targetRect.height + 16)}
                rx="8"
                fill="none"
                stroke="#fff6c7"
                strokeWidth="2.5"
              />
            )}
          </svg>

          {/* Compact Callout Card Guaranteed Not to Cover Highlighted Target */}
          <div
            className="fixed z-[920] sheet ink-box p-3 sm:p-4 flex flex-col gap-2 pointer-events-auto transition-all duration-300"
            style={{
              top: placement ? placement.top : viewport.h - 190,
              left: placement ? placement.left : Math.max(10, (viewport.w - Math.min(viewport.w - 20, 360)) / 2),
              width: placement ? placement.width : Math.min(viewport.w - 20, 360),
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-navy text-sheet truncate">
                  {currentStep.actLabel}
                </span>
                <span className="stamp text-[9.5px] text-green shrink-0">{currentStep.badge}</span>
              </div>
              <button
                onClick={onClose}
                className="w-6 h-6 flex items-center justify-center rounded border border-ink/25 hover:bg-note text-ink shrink-0 text-[12px] font-bold"
                title="Close demo (Esc)"
                aria-label="Close demo"
              >
                ✕
              </button>
            </div>

            <div>
              <h4 className="hand text-xl text-ink leading-tight">{currentStep.title}</h4>
              <p className="text-[13px] text-ink-2 mt-0.5 leading-snug">{currentStep.caption}</p>
            </div>

            {currentStep.chatCallout && (
              <div className="rounded-[3px] border border-dashed border-ink/35 bg-note/75 px-2.5 py-1.5 text-[11.5px] flex flex-col gap-1">
                <div className="text-navy font-semibold">You: &ldquo;{currentStep.chatCallout.ask}&rdquo;</div>
                <div className="text-ink-2">WhatIf.sol: {currentStep.chatCallout.reply}</div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
