"use client";

import type { ReactNode } from "react";

/**
 * Hand-inked vector & editorial artwork scenes for the zero-click WhatIf.sol Demo Director.
 * Showcases full-color watercolor/ink paintings alongside crisp non-overlapping vector diagrams.
 */

export type StorySceneId =
  | "blind_trap"
  | "coingecko_engine"
  | "lp_race"
  | "pay_rwa_hedge"
  | "my_checks"
  | "closing";

const CARDINAL_ROTATE: Readonly<Record<"right" | "down" | "left" | "up", number>> = {
  right: 0,
  down: 90,
  left: 180,
  up: -90,
};

function InkPointer({
  x,
  y,
  dir = "right",
  label,
  tone = "#d9381e",
}: {
  x: number;
  y: number;
  dir?: "right" | "down" | "left" | "up";
  label: string;
  tone?: string;
}) {
  const rot = CARDINAL_ROTATE[dir];
  const labelW = Math.max(44, label.length * 5.8 + 12);
  const pillPos =
    dir === "right"
      ? { bx: -13, by: -22 }
      : dir === "left"
        ? { bx: 13, by: -22 }
        : dir === "up"
          ? { bx: 0, by: 28 }
          : { bx: 0, by: -30 };

  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle cx="0" cy="0" r="12" fill="none" stroke={tone} strokeWidth="1.8" strokeOpacity="0.45">
        <animate attributeName="r" values="7;15;7" dur="1.8s" repeatCount="indefinite" />
        <animate attributeName="stroke-opacity" values="0.7;0.15;0.7" dur="1.8s" repeatCount="indefinite" />
      </circle>
      <g transform={`rotate(${rot})`}>
        <line x1="-26" y1="0" x2="-9" y2="0" stroke="#1d1f24" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M 0 0 L -14 -7 L -10 0 L -14 7 Z"
          fill={tone}
          stroke="#1d1f24"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>
      <rect
        x={pillPos.bx - labelW / 2}
        y={pillPos.by - 9}
        width={labelW}
        height="18"
        rx="3"
        fill="#fff6c7"
        stroke="#1d1f24"
        strokeWidth="1.4"
      />
      <text
        x={pillPos.bx}
        y={pillPos.by + 2.8}
        textAnchor="middle"
        fill="#1d1f24"
        fontSize="8"
        fontFamily="monospace"
        fontWeight="700"
      >
        {label}
      </text>
    </g>
  );
}

function NotebookFrame({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 420 245"
      className="w-full h-auto max-h-[215px] sm:max-h-[255px] rounded-[4px] border-[1.5px] border-ink bg-paper"
      aria-hidden
    >
      <defs>
        <pattern id="demo-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(35,51,107,0.12)" strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect width="420" height="245" fill="#fbfaf6" />
      <rect width="420" height="245" fill="url(#demo-grid)" />
      {children}
    </svg>
  );
}

export function SceneBlindTrap() {
  return (
    <NotebookFrame>
      <text x="210" y="21" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        FOUR EVERYDAY SOLANA CHECKS — PLAIN ENGLISH BEFORE YOU SPEND
      </text>

      {/* Card 1: Pre-Swap Safety + Price Speed */}
      <rect x="14" y="32" width="188" height="92" rx="6" fill="#fff6c7" stroke="#d9381e" strokeWidth="1.8" />
      <circle cx="42" cy="64" r="16" fill="rgba(217,56,30,0.12)" stroke="#d9381e" strokeWidth="1.6" />
      <rect x="34" y="61" width="16" height="12" rx="2" fill="#fbfaf6" stroke="#d9381e" strokeWidth="1.6" />
      <path d="M37 61 V56 C37 52 47 52 47 56 V61" fill="none" stroke="#d9381e" strokeWidth="1.8" />
      <text x="68" y="54" fontSize="9" fontWeight="700" fill="#d9381e">
        1. BLIND SWAPS &amp; DROPS
      </text>
      <text x="68" y="70" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        Freeze traps + $6k pools
      </text>
      <text x="68" y="83" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        Drops speeding up fast
      </text>
      <rect x="24" y="96" width="168" height="19" rx="3" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="108" y="109" textAnchor="middle" fontSize="7.8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: Pre-Swap + Speed Alert
      </text>

      {/* Card 2: LP Impermanent Loss vs Fees */}
      <rect x="218" y="32" width="188" height="92" rx="6" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.8" />
      <circle cx="246" cy="64" r="16" fill="rgba(46,125,79,0.12)" stroke="#2e7d4f" strokeWidth="1.6" />
      <path d="M236 65 L256 61 M246 53 V75" stroke="#23336b" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="238" cy="69" r="3.5" fill="#d9381e" />
      <circle cx="254" cy="65" r="4" fill="#2e7d4f" />
      <text x="272" y="54" fontSize="9" fontWeight="700" fill="#23336b">
        2. LP vs JUST HOLDING
      </text>
      <text x="272" y="70" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        If SOL drops -35%,
      </text>
      <text x="272" y="83" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        do pool fees still win?
      </text>
      <rect x="228" y="96" width="168" height="19" rx="3" fill="#fff6c7" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="312" y="109" textAnchor="middle" fontSize="7.8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: 30d OHLCV IL vs Fees
      </text>

      {/* Card 3: Pay Any Token + RWA Hedges */}
      <rect x="14" y="136" width="188" height="92" rx="6" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.8" />
      <circle cx="42" cy="168" r="16" fill="rgba(35,51,107,0.1)" stroke="#23336b" strokeWidth="1.6" />
      <circle cx="38" cy="168" r="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.4" />
      <circle cx="47" cy="168" r="6" fill="rgba(46,125,79,0.28)" stroke="#2e7d4f" strokeWidth="1.4" />
      <text x="68" y="158" fontSize="9" fontWeight="700" fill="#2e7d4f">
        3. FX PAY &amp; RWA HEDGES
      </text>
      <text x="68" y="174" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        EUR / GBP / NGN -&gt; USDC
      </text>
      <text x="68" y="187" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        + Tokenized stocks/bills
      </text>
      <rect x="24" y="200" width="168" height="19" rx="3" fill="rgba(46,125,79,0.1)" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="108" y="213" textAnchor="middle" fontSize="7.8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: Live CoinGecko FX/RWA
      </text>

      {/* Card 4: Wallet Shock & Saved Checks */}
      <rect x="218" y="136" width="188" height="92" rx="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.8" />
      <circle cx="246" cy="168" r="16" fill="rgba(35,51,107,0.12)" stroke="#23336b" strokeWidth="1.6" />
      <path d="M246 157 L256 161 V169 C256 175 246 180 246 180 C246 180 236 175 236 169 V161 Z" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.6" />
      <text x="272" y="158" fontSize="9" fontWeight="700" fill="#1d1f24">
        4. WALLET RISK &amp; RULES
      </text>
      <text x="272" y="174" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        Survive -35% SOL drops
      </text>
      <text x="272" y="187" fontSize="8.2" fontFamily="monospace" fill="#1d1f24">
        Save limits in My checks
      </text>
      <rect x="228" y="200" width="168" height="19" rx="3" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.2" />
      <text x="312" y="213" textAnchor="middle" fontSize="7.8" fontFamily="monospace" fontWeight="700" fill="#23336b">
        FIX: Multi-Wallet + Rules
      </text>
    </NotebookFrame>
  );
}

export function SceneCoinGeckoEngine() {
  return (
    <NotebookFrame>
      <g>
        <rect x="12" y="26" width="128" height="40" rx="5" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.6" />
        <circle cx="28" cy="46" r="8" fill="#2e7d4f" opacity="0.25" stroke="#2e7d4f" strokeWidth="1.4" />
        <text x="42" y="42" fontSize="8.4" fontWeight="700" fill="#23336b">
          COINGECKO DEMO API
        </text>
        <text x="42" y="55" fontSize="7.5" fontFamily="monospace" fill="#1d1f24">
          Depth, Speed, OHLCV
        </text>

        <rect x="12" y="79" width="128" height="40" rx="5" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.6" />
        <circle cx="28" cy="99" r="8" fill="#23336b" opacity="0.2" stroke="#23336b" strokeWidth="1.4" />
        <text x="42" y="95" fontSize="8.4" fontWeight="700" fill="#23336b">
          SOLANA RPC NODES
        </text>
        <text x="42" y="108" fontSize="7.6" fontFamily="monospace" fill="#1d1f24">
          Mint, Freeze, Holders
        </text>

        <rect x="12" y="132" width="128" height="40" rx="5" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.6" />
        <circle cx="28" cy="152" r="8" fill="#d97706" opacity="0.22" stroke="#d97706" strokeWidth="1.4" />
        <text x="42" y="148" fontSize="8.4" fontWeight="700" fill="#2e7d4f">
          MY CHECKS + AGENT
        </text>
        <text x="42" y="161" fontSize="7.6" fontFamily="monospace" fill="#1d1f24">
          Live Token + Rules
        </text>
      </g>

      <path d="M140 46 H220 M140 99 H220 M140 152 H220" stroke="#23336b" strokeWidth="2" strokeDasharray="4 3" />

      <rect x="222" y="24" width="186" height="194" rx="7" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2.2" />
      <rect x="234" y="34" width="162" height="22" rx="3" fill="#23336b" />
      <text x="315" y="49" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#fbfaf6">
        PICTURE / GRAPH MATH ENGINE
      </text>

      {[254, 315, 376].map((cx, idx) => (
        <g key={cx}>
          <circle cx={cx} cy="82" r="17" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.8" />
          <path d={`M${cx - 10} 88 A 12 12 0 0 1 ${cx + 10} 88`} fill="none" stroke="#23336b" strokeWidth="1.3" />
          <line
            x1={cx}
            y1="84"
            x2={cx + (idx === 0 ? 10 : idx === 1 ? -11 : 7)}
            y2={84 - (idx === 1 ? 8 : 11)}
            stroke="#d9381e"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx={cx} cy="84" r="2.4" fill="#1d1f24" />
        </g>
      ))}
      <text x="315" y="114" textAnchor="middle" fontSize="7.4" fontFamily="monospace" fill="#4a4f5a">
        48h Speed + Accel · Picture / Graph
      </text>

      {/* Price Motion Physics badge inside panel */}
      <rect x="236" y="124" width="158" height="22" rx="3" fill="rgba(217,56,30,0.09)" stroke="#d9381e" strokeWidth="1.2" />
      <text x="315" y="138" textAnchor="middle" fontSize="7.4" fontFamily="monospace" fontWeight="700" fill="#d9381e">
        WARN: Falling Faster (48h)
      </text>

      <rect x="236" y="152" width="158" height="54" rx="5" fill="rgba(46,125,79,0.12)" stroke="#2e7d4f" strokeWidth="1.8" />
      <text x="315" y="172" textAnchor="middle" fontSize="9.8" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        GREEN / AMBER / RED
      </text>
      <text x="315" y="188" textAnchor="middle" fontSize="7.3" fontFamily="monospace" fill="#1d1f24">
        Depth + Authorities + Velocity
      </text>
      <text x="315" y="199" textAnchor="middle" fontSize="7.3" fontFamily="monospace" fill="#23336b">
        + Shareable Solana Blink
      </text>

      <InkPointer x={198} y={176} dir="right" label="LIVE DATA" tone="#2e7d4f" />
    </NotebookFrame>
  );
}

export function SceneLpRace() {
  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 items-center ink-box-soft bg-paper p-2.5 sm:p-3">
      <div className="sheet ink-box-soft p-1.5 bg-paper flex flex-col items-center mx-auto w-[175px] sm:w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/demo/lp-scale.jpg"
          alt="Balance scale weighing Impermanent Loss vs CoinGecko pool fees"
          className="w-full aspect-square rounded-[3px] object-cover border border-ink/25"
        />
      </div>
      <div className="flex flex-col gap-2 min-w-0">
        <span className="mono text-[10px] font-bold text-navy uppercase tracking-wider">
          30-Day Stress Test · SOL Drops -35%
        </span>
        <div className="ink-box-soft bg-sheet px-3 py-2 border-red/50">
          <div className="flex items-center justify-between gap-2">
            <span className="mono text-[10.5px] font-bold text-red">IMPERMANENT LOSS</span>
            <span className="mono text-[12px] font-bold text-red">-2.26% (-$23)</span>
          </div>
          <p className="text-[11.5px] text-ink-2 mt-0.5">50/50 AMM divergence on $1,000 position</p>
        </div>
        <div className="ink-box-soft bg-note/70 px-3 py-2 border-green">
          <div className="flex items-center justify-between gap-2">
            <span className="mono text-[10.5px] font-bold text-green">COINGECKO POOL FEES</span>
            <span className="mono text-[12px] font-bold text-green">+$150 EARNED</span>
          </div>
          <p className="text-[11.5px] text-ink-2 mt-0.5">From live $500k TVL &amp; $800k 24h volume</p>
        </div>
        <div className="px-3 py-1.5 rounded bg-green/12 border-[1.5px] border-green flex items-center justify-between">
          <span className="hand text-[15px] text-ink font-bold">Net LP vs Holding</span>
          <span className="stamp text-[12px] text-green">+$127 AHEAD</span>
        </div>
      </div>
    </div>
  );
}

export function ScenePayAndRwaHedge() {
  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 items-center ink-box-soft bg-paper p-2.5 sm:p-3">
      <div className="sheet ink-box-soft p-1.5 bg-paper flex flex-col items-center mx-auto w-[175px] sm:w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/demo/fx-world.jpg"
          alt="Café payment bridge converting fiat into USDC beside an RWA shield and globe"
          className="w-full aspect-square rounded-[3px] object-cover border border-ink/25"
        />
      </div>
      <div className="flex flex-col gap-2 min-w-0">
        <div className="ink-box-soft bg-note/70 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="mono text-[10.5px] font-bold text-navy">PAY ANY TOKEN -&gt; USDC</span>
            <span className="mono text-[11px] text-green font-bold">EUR · GBP · NGN · MYR</span>
          </div>
          <p className="mono text-[12px] text-ink mt-1">Bill EUR 120.00 · 1 EUR = $1.074 -&gt; ~$128.88 USDC</p>
          <p className="text-[11.5px] text-ink-2 mt-0.5">Checks token pool depth so merchant settlement stays under max slippage.</p>
        </div>
        <div className="ink-box-soft bg-sheet px-3 py-2 border-navy/50">
          <div className="flex items-center justify-between gap-2">
            <span className="mono text-[10.5px] font-bold text-navy">RWA HEDGE SHIELD</span>
            <span className="mono text-[11px] text-navy">/rwas/markets</span>
          </div>
          <p className="text-[11.5px] text-ink-2 mt-0.5">Pair 50% tokenized T-bills &amp; equities against a -40% crypto drawdown.</p>
        </div>
      </div>
    </div>
  );
}

export function SceneMyChecks() {
  return (
    <NotebookFrame>
      <text x="210" y="23" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        MULTI-WALLET READ-ONLY + SAVED ACCOUNT RULES
      </text>

      <rect x="12" y="38" width="148" height="184" rx="6" fill="#f2f1ec" stroke="#1d1f24" strokeWidth="1.8" />
      <text x="86" y="58" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1d1f24">
        WALLET MIX ($2,500)
      </text>
      <circle cx="86" cy="96" r="24" fill="none" stroke="#d9381e" strokeWidth="9" strokeDasharray="38 113" />
      <circle cx="86" cy="96" r="24" fill="none" stroke="#23336b" strokeWidth="9" strokeDasharray="68 151" strokeDashoffset="-38" />
      <circle cx="86" cy="96" r="24" fill="none" stroke="#2e7d4f" strokeWidth="9" strokeDasharray="45 151" strokeDashoffset="-106" />
      <text x="86" y="94" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#1d1f24">
        30%
      </text>
      <text x="86" y="103" textAnchor="middle" fontSize="7" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        USDC
      </text>

      <text x="22" y="144" fontSize="8" fontFamily="monospace" fill="#2e7d4f">
        ● USDC Reserve: 30%
      </text>
      <text x="22" y="160" fontSize="8" fontFamily="monospace" fill="#23336b">
        ● SOL Core: 45%
      </text>
      <text x="22" y="176" fontSize="8" fontFamily="monospace" fill="#d9381e">
        ● Long-Tail: 25%
      </text>
      <text x="86" y="205" textAnchor="middle" fontSize="8.2" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        Phantom · Solflare
      </text>

      <rect x="238" y="38" width="170" height="184" rx="6" fill="#fff6c7" stroke="#23336b" strokeWidth="2" />
      <text x="323" y="58" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#23336b">
        MY CHECKS
      </text>
      <circle cx="323" cy="84" r="13" fill="#23336b" opacity="0.12" stroke="#23336b" strokeWidth="1.4" />
      <circle cx="323" cy="81" r="3.5" fill="#23336b" />
      <path d="M320 90 L323 82 L326 90 Z" fill="#23336b" />

      <text x="250" y="118" fontSize="8.5" fontFamily="monospace" fill="#2e7d4f">
        [RULE] Min $50k Depth
      </text>
      <text x="250" y="140" fontSize="8.5" fontFamily="monospace" fill="#2e7d4f">
        [RULE] Freeze Off
      </text>
      <text x="250" y="162" fontSize="8.5" fontFamily="monospace" fill="#23336b">
        [WIN] SOL/USDC +$127
      </text>
      <text x="323" y="205" textAnchor="middle" fontSize="8.2" fill="#4a4f5a">
        Zero signatures · Saved with account
      </text>

      <InkPointer x={218} y={128} dir="right" label="SAVED" tone="#23336b" />
    </NotebookFrame>
  );
}

export function SceneClosingSummary() {
  const pillars = [
    { tag: "COINGECKO DEMO API", text: "Token browse, pools, 48h speed/accel, 30d OHLCV, FX & RWAs", tone: "border-green text-green bg-green/10" },
    { tag: "PICTURE / GRAPH + DIALS", text: "Live-token AI agent, type-in dials & interactive chart toggle", tone: "border-navy text-navy bg-navy-soft" },
    { tag: "ZERO-HALLUCINATION", text: "Deterministic sandboxed math separated from AI reasoning", tone: "border-red text-red bg-red/10" },
    { tag: "SOLANA + MY CHECKS", text: "Mainnet RPC authorities, Phantom/Solflare, Blinks & rules", tone: "border-ink text-ink bg-note" },
  ];

  const gallery = [
    { src: "/brand/whatif-logo.jpg", caption: "WhatIf", tilt: "-rotate-[1.5deg]" },
    { src: "/demo/rug-detective.jpg", caption: "Pre-Swap", tilt: "rotate-[1deg]" },
    { src: "/demo/gecko-guide.jpg", caption: "Gecko", tilt: "-rotate-[0.8deg]" },
    { src: "/demo/lp-scale.jpg", caption: "LP Scale", tilt: "rotate-[1.4deg]" },
    { src: "/demo/fx-world.jpg", caption: "FX / RWA", tilt: "-rotate-[1deg]" },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {gallery.map((art) => (
          <div key={art.caption} className={`sheet ink-box-soft p-1 flex flex-col items-center ${art.tilt}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={art.src}
              alt={art.caption}
              className="w-full aspect-square rounded-[2px] border border-ink/25 object-cover"
            />
            <span className="hand text-[10.5px] sm:text-[12px] text-ink mt-0.5 truncate max-w-full">{art.caption}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {pillars.map((p) => (
          <div key={p.tag} className="sheet ink-box-soft p-2.5 flex flex-col gap-1">
            <span className={`self-start mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${p.tone}`}>{p.tag}</span>
            <p className="text-[12px] text-ink-2 leading-snug">{p.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function renderStoryScene(sceneId: StorySceneId) {
  switch (sceneId) {
    case "blind_trap":
      return <SceneBlindTrap />;
    case "coingecko_engine":
      return <SceneCoinGeckoEngine />;
    case "lp_race":
      return <SceneLpRace />;
    case "pay_rwa_hedge":
      return <ScenePayAndRwaHedge />;
    case "my_checks":
      return <SceneMyChecks />;
    case "closing":
      return <SceneClosingSummary />;
  }
}
