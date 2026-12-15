"use client";

import type { ReactNode } from "react";

/**
 * Hand-inked vector & editorial story scenes for the zero-click WhatIf.sol Demo Director.
 * Every scene showcases multi-problem illustrations and cardinal-locked InkPointer callouts
 * with open gutter geometry so arrowheads and pills never overlap card text.
 */

export type StorySceneId =
  | "blind_trap"
  | "coingecko_engine"
  | "lp_race"
  | "pay_rwa_hedge"
  | "walrus_guardian"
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
      {/* Arrow stem + arrowhead pointing cleanly in cardinal `dir` with tip at (0,0) */}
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
      {/* Upright pill label centered over shaft */}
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
        FOUR EVERYDAY SOLANA DILEMMAS — ONE PLAIN-ENGLISH ANSWER
      </text>

      {/* Card 1: Swap Rug & Freeze Traps */}
      <rect x="14" y="32" width="188" height="92" rx="6" fill="#fff6c7" stroke="#d9381e" strokeWidth="1.8" />
      <circle cx="42" cy="64" r="16" fill="rgba(217,56,30,0.12)" stroke="#d9381e" strokeWidth="1.6" />
      <rect x="34" y="61" width="16" height="12" rx="2" fill="#fbfaf6" stroke="#d9381e" strokeWidth="1.6" />
      <path d="M37 61 V56 C37 52 47 52 47 56 V61" fill="none" stroke="#d9381e" strokeWidth="1.8" />
      <text x="68" y="54" fontSize="9.2" fontWeight="700" fill="#d9381e">
        1. BLIND SWAPS &amp; RUGS
      </text>
      <text x="68" y="70" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        Hidden freeze traps
      </text>
      <text x="68" y="83" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        $6k pools = 14% slip
      </text>
      <rect x="24" y="96" width="168" height="19" rx="3" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="108" y="109" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: Pre-Swap Check + Blink
      </text>

      {/* Card 2: LP Impermanent Loss vs Fees */}
      <rect x="218" y="32" width="188" height="92" rx="6" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.8" />
      <circle cx="246" cy="64" r="16" fill="rgba(46,125,79,0.12)" stroke="#2e7d4f" strokeWidth="1.6" />
      <path d="M236 65 L256 61 M246 53 V75" stroke="#23336b" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="238" cy="69" r="3.5" fill="#d9381e" />
      <circle cx="254" cy="65" r="4" fill="#2e7d4f" />
      <text x="272" y="54" fontSize="9.2" fontWeight="700" fill="#23336b">
        2. LP vs JUST HOLDING
      </text>
      <text x="272" y="70" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        If SOL drops -35%,
      </text>
      <text x="272" y="83" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        do pool fees still win?
      </text>
      <rect x="228" y="96" width="168" height="19" rx="3" fill="#fff6c7" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="312" y="109" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: 30d OHLCV IL vs Fees
      </text>

      {/* Card 3: Pay Any Token + RWA Hedges */}
      <rect x="14" y="136" width="188" height="92" rx="6" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.8" />
      <circle cx="42" cy="168" r="16" fill="rgba(35,51,107,0.1)" stroke="#23336b" strokeWidth="1.6" />
      <circle cx="38" cy="168" r="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.4" />
      <circle cx="47" cy="168" r="6" fill="rgba(46,125,79,0.28)" stroke="#2e7d4f" strokeWidth="1.4" />
      <text x="68" y="158" fontSize="9.2" fontWeight="700" fill="#2e7d4f">
        3. FX PAY &amp; RWA HEDGES
      </text>
      <text x="68" y="174" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        EUR / GBP / NGN -&gt; USDC
      </text>
      <text x="68" y="187" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        + T-Bill crash shields
      </text>
      <rect x="24" y="200" width="168" height="19" rx="3" fill="rgba(46,125,79,0.1)" stroke="#2e7d4f" strokeWidth="1.2" />
      <text x="108" y="213" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        FIX: Live CoinGecko FX/RWA
      </text>

      {/* Card 4: Wallet Fragility & Amnesia */}
      <rect x="218" y="136" width="188" height="92" rx="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.8" />
      <circle cx="246" cy="168" r="16" fill="rgba(35,51,107,0.12)" stroke="#23336b" strokeWidth="1.6" />
      <path d="M246 157 L256 161 V169 C256 175 246 180 246 180 C246 180 236 175 236 169 V161 Z" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.6" />
      <text x="272" y="158" fontSize="9.2" fontWeight="700" fill="#1d1f24">
        4. WALLET RISK &amp; MEMORY
      </text>
      <text x="272" y="174" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        Survive -35% SOL drops
      </text>
      <text x="272" y="187" fontSize="8.3" fontFamily="monospace" fill="#1d1f24">
        Remember personal limits
      </text>
      <rect x="228" y="200" width="168" height="19" rx="3" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.2" />
      <text x="312" y="213" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#23336b">
        FIX: AI Agent + Walrus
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
        <text x="42" y="42" fontSize="8.5" fontWeight="700" fill="#23336b">
          COINGECKO POOLS
        </text>
        <text x="42" y="55" fontSize="7.8" fontFamily="monospace" fill="#1d1f24">
          Depth, OHLCV, FX
        </text>

        <rect x="12" y="79" width="128" height="40" rx="5" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.6" />
        <circle cx="28" cy="99" r="8" fill="#23336b" opacity="0.2" stroke="#23336b" strokeWidth="1.4" />
        <text x="42" y="95" fontSize="8.5" fontWeight="700" fill="#23336b">
          SOLANA RPC NODES
        </text>
        <text x="42" y="108" fontSize="7.8" fontFamily="monospace" fill="#1d1f24">
          Mint, Freeze, Top10
        </text>

        <rect x="12" y="132" width="128" height="40" rx="5" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.6" />
        <circle cx="28" cy="152" r="8" fill="#d97706" opacity="0.22" stroke="#d97706" strokeWidth="1.4" />
        <text x="42" y="148" fontSize="8.5" fontWeight="700" fill="#2e7d4f">
          WALRUS + AI AGENT
        </text>
        <text x="42" y="161" fontSize="7.8" fontFamily="monospace" fill="#1d1f24">
          Rules + Auto-Dials
        </text>
      </g>

      <path d="M140 46 H220 M140 99 H220 M140 152 H220" stroke="#23336b" strokeWidth="2" strokeDasharray="4 3" />

      <rect x="222" y="24" width="186" height="194" rx="7" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2.2" />
      <rect x="234" y="34" width="162" height="22" rx="3" fill="#23336b" />
      <text x="315" y="49" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fbfaf6">
        AI AGENT + MATH ENGINE
      </text>

      {[254, 315, 376].map((cx, idx) => (
        <g key={cx}>
          <circle cx={cx} cy="86" r="18" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.8" />
          <path d={`M${cx - 11} 92 A 13 13 0 0 1 ${cx + 11} 92`} fill="none" stroke="#23336b" strokeWidth="1.3" />
          <line
            x1={cx}
            y1="88"
            x2={cx + (idx === 0 ? 10 : idx === 1 ? -11 : 7)}
            y2={88 - (idx === 1 ? 8 : 11)}
            stroke="#d9381e"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx={cx} cy="88" r="2.5" fill="#1d1f24" />
        </g>
      ))}
      <text x="315" y="121" textAnchor="middle" fontSize="8.3" fontFamily="monospace" fill="#4a4f5a">
        Deterministic Browser Math
      </text>

      <rect x="236" y="138" width="158" height="62" rx="5" fill="rgba(46,125,79,0.12)" stroke="#2e7d4f" strokeWidth="1.8" />
      <text x="315" y="159" textAnchor="middle" fontSize="10.2" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        PLAIN-ENGLISH VERDICT
      </text>
      <text x="315" y="176" textAnchor="middle" fontSize="8.4" fontFamily="monospace" fill="#1d1f24">
        Auto-sets dials &amp; runs math
      </text>
      <text x="315" y="191" textAnchor="middle" fontSize="8.2" fontFamily="monospace" fill="#23336b">
        + Shareable Solana Blink
      </text>

      <InkPointer x={198} y={176} dir="right" label="LIVE DATA" tone="#2e7d4f" />
    </NotebookFrame>
  );
}

export function SceneLpRace() {
  return (
    <NotebookFrame>
      <text x="210" y="22" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        BRASS BALANCE TEST: SOL DROPS -35% OVER 30 DAYS
      </text>

      <line x1="210" y1="42" x2="210" y2="210" stroke="#1d1f24" strokeWidth="3" strokeLinecap="round" />
      <path d="M174 212 H246 L236 202 H184 Z" fill="#fff6c7" stroke="#1d1f24" strokeWidth="2" />
      <circle cx="210" cy="54" r="5.5" fill="#d97706" stroke="#1d1f24" strokeWidth="1.8" />
      <line x1="88" y1="68" x2="332" y2="86" stroke="#1d1f24" strokeWidth="3.2" strokeLinecap="round" />

      <path d="M88 68 L52 106 M88 68 L124 106" stroke="#4a4f5a" strokeWidth="1.4" />
      <rect x="26" y="106" width="124" height="86" rx="5" fill="#fbfaf6" stroke="#d9381e" strokeWidth="1.8" />
      <text x="88" y="124" textAnchor="middle" fontSize="9" fontWeight="700" fill="#d9381e">
        IMPERMANENT LOSS
      </text>
      <path d="M40 136 L72 146 L104 162 L134 170" fill="none" stroke="#d9381e" strokeWidth="2.8" strokeLinecap="round" />
      <text x="88" y="185" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="monospace" fill="#d9381e">
        -2.26% (-$23)
      </text>

      <path d="M332 86 L292 122 M332 86 L372 122" stroke="#4a4f5a" strokeWidth="1.4" />
      <rect x="256" y="122" width="150" height="96" rx="5" fill="#fff6c7" stroke="#2e7d4f" strokeWidth="2.2" />
      <text x="331" y="140" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2e7d4f">
        COINGECKO POOL FEES
      </text>
      <rect x="276" y="170" width="18" height="22" rx="2" fill="#2e7d4f" opacity="0.72" />
      <rect x="300" y="160" width="18" height="32" rx="2" fill="#2e7d4f" opacity="0.82" />
      <rect x="324" y="150" width="18" height="42" rx="2" fill="#2e7d4f" opacity="0.92" />
      <rect x="348" y="146" width="18" height="46" rx="2" fill="#23336b" />
      <text x="331" y="210" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        +$150 FEES (+$127 NET)
      </text>

      <InkPointer x={238} y={162} dir="right" label="FEES WIN" tone="#2e7d4f" />
    </NotebookFrame>
  );
}

export function ScenePayAndRwaHedge() {
  return (
    <NotebookFrame>
      <rect x="12" y="24" width="154" height="196" rx="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="2" />
      <text x="89" y="45" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#23336b">
        PAY ANY TOKEN -&gt; USDC
      </text>
      {["EUR", "GBP", "NGN", "MYR"].map((code, idx) => (
        <g key={code} transform={`translate(${32 + idx * 38}, 64)`}>
          <circle cx="0" cy="0" r="13" fill="#fbfaf6" stroke="#23336b" strokeWidth="1.4" />
          <text x="0" y="3" textAnchor="middle" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="#23336b">
            {code}
          </text>
        </g>
      ))}
      <rect x="22" y="86" width="134" height="28" rx="4" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.4" />
      <text x="89" y="104" textAnchor="middle" fontSize="9.2" fontFamily="monospace" fill="#1d1f24">
        Cafe Bill: EUR 120.00
      </text>
      <text x="89" y="130" textAnchor="middle" fontSize="8.3" fontFamily="monospace" fill="#23336b">
        FX: 1 EUR = $1.074 USD
      </text>
      <rect x="22" y="142" width="134" height="36" rx="4" fill="rgba(46,125,79,0.16)" stroke="#2e7d4f" strokeWidth="1.7" />
      <text x="89" y="164" textAnchor="middle" fontSize="9.2" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        Settles ~$128.88 USDC
      </text>
      <text x="89" y="200" textAnchor="middle" fontSize="7.6" fill="#4a4f5a">
        Checks token pool liquidity first
      </text>

      <rect x="246" y="24" width="162" height="196" rx="6" fill="#fbfaf6" stroke="#23336b" strokeWidth="2" />
      <text x="327" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#23336b">
        RWA HEDGE SHIELD
      </text>
      <path
        d="M327 56 L362 66 V92 C362 110 327 122 327 122 C327 122 292 110 292 92 V66 Z"
        fill="rgba(46,125,79,0.12)"
        stroke="#2e7d4f"
        strokeWidth="2"
      />
      <text x="327" y="84" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1d1f24">
        50% T-BILLS
      </text>
      <text x="327" y="99" textAnchor="middle" fontSize="8.2" fontFamily="monospace" fill="#2e7d4f">
        &amp; STOCKS
      </text>
      <path d="M262 162 L302 154 L344 146 L388 134" fill="none" stroke="#2e7d4f" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M262 162 L302 172 L344 184 L388 192" fill="none" stroke="#d9381e" strokeWidth="2.2" strokeDasharray="4 3" />
      <text x="327" y="210" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#4a4f5a">
        Live CoinGecko /rwas/markets
      </text>

      <InkPointer x={182} y={160} dir="left" label="LIVE FX" tone="#23336b" />
    </NotebookFrame>
  );
}

export function SceneWalrusGuardian() {
  return (
    <NotebookFrame>
      <text x="210" y="23" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        PHANTOM WALLET EXPOSURE + CROSS-SESSION WALRUS VAULT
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
        Floor $1,800 Held
      </text>

      <rect x="238" y="38" width="170" height="184" rx="6" fill="#fff6c7" stroke="#23336b" strokeWidth="2" />
      <text x="323" y="58" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#23336b">
        WALRUS SAFETY LEDGER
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
        Recalled across every device
      </text>

      <InkPointer x={218} y={128} dir="right" label="SYNCED" tone="#23336b" />
    </NotebookFrame>
  );
}

export function SceneClosingSummary() {
  const pillars = [
    { tag: "COINGECKO API", text: "Live pools, 30d OHLCV, token search, fiat FX & RWAs", tone: "border-green text-green bg-green/10" },
    { tag: "AI AGENT AUTOPILOT", text: "Natural-language checks drive real dials, math & rules", tone: "border-navy text-navy bg-navy-soft" },
    { tag: "ZERO-HALLUCINATION", text: "Deterministic sandboxed math separated from AI chat", tone: "border-red text-red bg-red/10" },
    { tag: "SOLANA + WALRUS", text: "Mainnet RPC checks, Phantom connect, Blinks & memory", tone: "border-ink text-ink bg-note" },
  ];

  const gallery = [
    { src: "/brand/whatif-logo.jpg", caption: "WhatIf.sol", tilt: "-rotate-[1.2deg]" },
    { src: "/demo/rug-detective.jpg", caption: "Rug Detective", tilt: "rotate-[1deg]" },
    { src: "/demo/gecko-guide.jpg", caption: "CoinGecko Guide", tilt: "-rotate-[0.8deg]" },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {gallery.map((art) => (
          <div key={art.caption} className={`sheet ink-box-soft p-1.5 flex flex-col items-center ${art.tilt}`}>
            <img
              src={art.src}
              alt={art.caption}
              className="w-full aspect-square max-h-[86px] sm:max-h-[108px] rounded-[3px] border border-ink/30 object-cover"
            />
            <span className="hand text-[12px] sm:text-[13px] text-ink mt-1">{art.caption}</span>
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
    case "walrus_guardian":
      return <SceneWalrusGuardian />;
    case "closing":
      return <SceneClosingSummary />;
  }
}
