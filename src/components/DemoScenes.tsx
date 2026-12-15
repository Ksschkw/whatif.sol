"use client";

import type { ReactNode } from "react";

/**
 * Hand-inked vector & editorial story scenes for the zero-click WhatIf.sol Demo Director.
 * Styled natively in WhatIf.sol's drafting-notebook palette (#f2f1ec, #1d1f24, #23336b, #d9381e, #2e7d4f).
 */

export type StorySceneId =
  | "blind_trap"
  | "coingecko_engine"
  | "lp_race"
  | "pay_rwa_hedge"
  | "walrus_guardian"
  | "closing";

function InkPointer({
  x,
  y,
  rotate = 0,
  label,
  tone = "#d9381e",
}: {
  x: number;
  y: number;
  rotate?: number;
  label: string;
  tone?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle cx="0" cy="0" r="14" fill="none" stroke={tone} strokeWidth="2" strokeOpacity="0.45">
        <animate attributeName="r" values="8;17;8" dur="1.8s" repeatCount="indefinite" />
        <animate attributeName="stroke-opacity" values="0.7;0.1;0.7" dur="1.8s" repeatCount="indefinite" />
      </circle>
      <g transform={`rotate(${rotate})`}>
        <path
          d="M 0 0 L -18 -9 L -13 0 L -18 9 Z"
          fill={tone}
          stroke="#1d1f24"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
      <rect x="-54" y="-32" width="108" height="18" rx="3" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.4" />
      <text
        x="0"
        y="-20"
        textAnchor="middle"
        fill="#1d1f24"
        fontSize="8.5"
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
      viewBox="0 0 420 230"
      className="w-full h-auto max-h-[220px] sm:max-h-[250px] rounded-[4px] border-[1.5px] border-ink bg-paper"
      aria-hidden
    >
      <defs>
        <pattern id="demo-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(35,51,107,0.12)" strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect width="420" height="230" fill="#fbfaf6" />
      <rect width="420" height="230" fill="url(#demo-grid)" />
      {children}
    </svg>
  );
}

export function SceneBlindTrap() {
  return (
    <NotebookFrame>
      {/* Left: Everyday trader looking at a phone ping */}
      <rect x="20" y="34" width="118" height="156" rx="6" fill="#fff6c7" stroke="#1d1f24" strokeWidth="2" />
      <text x="79" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        GROUP CHAT LINK
      </text>
      <rect x="34" y="66" width="90" height="32" rx="4" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.5" />
      <text x="79" y="85" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#1d1f24">
        $MOONAPE 100x?
      </text>
      <circle cx="79" cy="134" r="24" fill="#23336b" opacity="0.12" />
      <circle cx="79" cy="126" r="11" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2" />
      <path d="M58 164 C58 145 100 145 100 164" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2" />
      <text x="79" y="180" textAnchor="middle" fontSize="9.5" fill="#4a4f5a">
        New trader: Buy?
      </text>

      {/* Center dashed chaos arrow */}
      <path d="M144 112 C164 95 174 128 194 112" fill="none" stroke="#4a4f5a" strokeWidth="2" strokeDasharray="4 4" />

      {/* Right: Hidden trap behind 10 raw tabs */}
      <rect x="204" y="24" width="194" height="178" rx="6" fill="#fbfaf6" stroke="#d9381e" strokeWidth="2.2" />
      <rect x="218" y="38" width="166" height="22" rx="3" fill="rgba(217,56,30,0.1)" stroke="#d9381e" strokeWidth="1.2" />
      <text x="301" y="53" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700" fill="#d9381e">
        HIDDEN BEHIND RAW TABS:
      </text>

      {/* Trap bars */}
      <rect x="220" y="72" width="162" height="24" rx="3" fill="#fff" stroke="#1d1f24" strokeWidth="1.3" />
      <text x="230" y="88" fontSize="9.5" fontFamily="monospace" fill="#1d1f24">
        Liquidity: $6,000 (THIN)
      </text>

      <rect x="220" y="102" width="162" height="24" rx="3" fill="#fff" stroke="#1d1f24" strokeWidth="1.3" />
      <text x="230" y="118" fontSize="9.5" fontFamily="monospace" fill="#d9381e">
        Freeze Authority: ACTIVE
      </text>

      <rect x="220" y="132" width="162" height="24" rx="3" fill="#fff" stroke="#1d1f24" strokeWidth="1.3" />
      <text x="230" y="148" fontSize="9.5" fontFamily="monospace" fill="#1d1f24">
        Top 10 Wallets: 68%
      </text>

      {/* Tilted red stamp */}
      <g transform="translate(300 180) rotate(-6)">
        <rect x="-58" y="-12" width="116" height="22" rx="3" fill="#fbfaf6" stroke="#d9381e" strokeWidth="2" />
        <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="monospace" fill="#d9381e">
          14% SLIPPAGE + RUG
        </text>
      </g>

      <InkPointer x={188} y={208} rotate={-45} label="BLIND TRAP" tone="#d9381e" />
    </NotebookFrame>
  );
}

export function SceneCoinGeckoEngine() {
  return (
    <NotebookFrame>
      {/* Left inputs from CoinGecko + Solana RPC */}
      <g>
        <rect x="18" y="28" width="132" height="36" rx="4" fill="#fff6c7" stroke="#1d1f24" strokeWidth="1.6" />
        <text x="84" y="44" textAnchor="middle" fontSize="9" fontWeight="700" fill="#23336b">
          COINGECKO POOLS
        </text>
        <text x="84" y="57" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
          Depth, 30d OHLCV, FX
        </text>

        <rect x="18" y="78" width="132" height="36" rx="4" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.6" />
        <text x="84" y="94" textAnchor="middle" fontSize="9" fontWeight="700" fill="#23336b">
          SOLANA MAINNET RPC
        </text>
        <text x="84" y="107" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
          Mint, Freeze, Top Holders
        </text>

        <rect x="18" y="128" width="132" height="36" rx="4" fill="#fbfaf6" stroke="#2e7d4f" strokeWidth="1.6" />
        <text x="84" y="144" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2e7d4f">
          WALRUS MEMORY RULES
        </text>
        <text x="84" y="157" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
          Min $50k Depth, No Freeze
        </text>
      </g>

      {/* Connecting ink lines */}
      <path d="M150 46 H198 M150 96 H198 M150 146 H198" stroke="#23336b" strokeWidth="2" strokeDasharray="4 3" />

      {/* Right Workbench Engine */}
      <rect x="198" y="28" width="204" height="170" rx="6" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2.2" />
      <text x="300" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#23336b">
        WHATIF.SOL ENGINE
      </text>

      {/* Three drafting dials */}
      {[235, 300, 365].map((cx, idx) => (
        <g key={cx}>
          <circle cx={cx} cy="86" r="18" fill="#f2f1ec" stroke="#1d1f24" strokeWidth="1.8" />
          <line
            x1={cx}
            y1="86"
            x2={cx + (idx === 0 ? 10 : idx === 1 ? -11 : 6)}
            y2={86 - (idx === 1 ? 8 : 12)}
            stroke="#d9381e"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ))}
      <text x="300" y="120" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#4a4f5a">
        Deterministic Browser Math (Zero Guesses)
      </text>

      {/* Verdict stamps */}
      <rect x="218" y="136" width="164" height="44" rx="4" fill="rgba(46,125,79,0.12)" stroke="#2e7d4f" strokeWidth="1.8" />
      <text x="300" y="155" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        PLAIN-ENGLISH ANSWER
      </text>
      <text x="300" y="170" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
        + Shareable Solana Blink Receipt
      </text>

      <InkPointer x={300} y={136} rotate={90} label="REAL DATA" tone="#2e7d4f" />
    </NotebookFrame>
  );
}

export function SceneLpRace() {
  return (
    <NotebookFrame>
      <text x="210" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill="#23336b">
        SOL DROPS -35% IN 30 DAYS -- DOES LP STILL BEAT HOLDING?
      </text>

      {/* Left: Impermanent Loss drop */}
      <rect x="22" y="42" width="164" height="156" rx="5" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.8" />
      <text x="104" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4a4f5a">
        IMPERMANENT LOSS
      </text>
      <path d="M40 90 L92 108 L138 144 L168 156" fill="none" stroke="#d9381e" strokeWidth="3" strokeLinecap="round" />
      <text x="104" y="182" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="monospace" fill="#d9381e">
        -2.26% (-$23 on $1k)
      </text>

      {/* Right: CoinGecko Volume Fees */}
      <rect x="228" y="42" width="170" height="156" rx="5" fill="#fff6c7" stroke="#2e7d4f" strokeWidth="2" />
      <text x="313" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2e7d4f">
        COINGECKO POOL FEES
      </text>
      <rect x="252" y="128" width="22" height="32" fill="#2e7d4f" opacity="0.75" />
      <rect x="284" y="108" width="22" height="52" fill="#2e7d4f" opacity="0.85" />
      <rect x="316" y="88" width="22" height="72" fill="#2e7d4f" />
      <rect x="348" y="72" width="22" height="88" fill="#23336b" />
      <text x="313" y="182" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="monospace" fill="#2e7d4f">
        +$150 FEES (+$127 NET)
      </text>

      <InkPointer x={346} y={76} rotate={135} label="FEES WIN" tone="#2e7d4f" />
    </NotebookFrame>
  );
}

export function ScenePayAndRwaHedge() {
  return (
    <NotebookFrame>
      {/* Left: Pay With Any Token in Merchant Local Currency */}
      <rect x="20" y="28" width="180" height="174" rx="5" fill="#fff6c7" stroke="#1d1f24" strokeWidth="2" />
      <text x="110" y="48" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        PAY ANY TOKEN -&gt; USDC
      </text>
      <rect x="34" y="62" width="152" height="30" rx="4" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="1.4" />
      <text x="110" y="81" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#1d1f24">
        Merchant Bill: EUR 120.00
      </text>
      <text x="110" y="112" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#23336b">
        CoinGecko FX: 1 EUR = $1.074
      </text>
      <rect x="34" y="126" width="152" height="34" rx="4" fill="rgba(46,125,79,0.14)" stroke="#2e7d4f" strokeWidth="1.6" />
      <text x="110" y="147" textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="700" fill="#2e7d4f">
        Settles ~$128.88 USDC
      </text>
      <text x="110" y="184" textAnchor="middle" fontSize="8.5" fill="#4a4f5a">
        EUR, GBP, CAD, AUD, MYR, NGN, PHP
      </text>

      {/* Right: Tokenized Stocks / RWA Hedge */}
      <rect x="218" y="28" width="182" height="174" rx="5" fill="#fbfaf6" stroke="#23336b" strokeWidth="2" />
      <text x="309" y="48" textAnchor="middle" fontSize="10" fontWeight="700" fill="#23336b">
        RWA HEDGE SHIELD
      </text>
      <rect x="234" y="66" width="150" height="44" rx="4" fill="#f2f1ec" stroke="#1d1f24" strokeWidth="1.3" />
      <text x="309" y="84" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#1d1f24">
        Crypto -35% Shock
      </text>
      <text x="309" y="100" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#2e7d4f">
        vs Tokenized T-Bill / Stock
      </text>
      <path d="M242 152 L286 146 L332 138 L374 128" fill="none" stroke="#2e7d4f" strokeWidth="2.8" />
      <path d="M242 152 L286 162 L332 174 L374 182" fill="none" stroke="#d9381e" strokeWidth="2.2" strokeDasharray="4 3" />
      <text x="309" y="192" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#4a4f5a">
        Live CoinGecko /rwas/markets
      </text>

      <InkPointer x={182} y={76} rotate={180} label="LIVE FX" tone="#23336b" />
    </NotebookFrame>
  );
}

export function SceneWalrusGuardian() {
  return (
    <NotebookFrame>
      <rect x="20" y="24" width="380" height="182" rx="6" fill="#fbfaf6" stroke="#1d1f24" strokeWidth="2" />
      <text x="210" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#23336b">
        PHANTOM WALLET + CROSS-SESSION WALRUS MEMORY
      </text>

      {/* Left: Wallet breakdown */}
      <rect x="34" y="64" width="166" height="122" rx="4" fill="#f2f1ec" stroke="#1d1f24" strokeWidth="1.5" />
      <text x="117" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1d1f24">
        LIVE WALLET BREAKDOWN
      </text>
      <rect x="46" y="96" width="142" height="16" rx="2" fill="#2e7d4f" opacity="0.22" />
      <text x="52" y="108" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
        USDC Stable Reserve: 30%
      </text>
      <rect x="46" y="118" width="142" height="16" rx="2" fill="#23336b" opacity="0.2" />
      <text x="52" y="130" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
        SOL Core Exposure: 45%
      </text>
      <rect x="46" y="140" width="142" height="16" rx="2" fill="#d9381e" opacity="0.18" />
      <text x="52" y="152" fontSize="8.5" fontFamily="monospace" fill="#1d1f24">
        Long-Tail Tokens: 25%
      </text>
      <text x="117" y="176" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#2e7d4f">
        Survives -35% Shock Above Floor
      </text>

      {/* Right: Walrus Memory rules synced */}
      <rect x="216" y="64" width="170" height="122" rx="4" fill="#fff6c7" stroke="#23336b" strokeWidth="1.8" />
      <text x="301" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#23336b">
        RECALLED EVERY SESSION
      </text>
      <text x="228" y="108" fontSize="9" fontFamily="monospace" fill="#2e7d4f">
        [RULE] Min $50k Liquidity
      </text>
      <text x="228" y="128" fontSize="9" fontFamily="monospace" fill="#2e7d4f">
        [RULE] Freeze Must Be Off
      </text>
      <text x="228" y="148" fontSize="9" fontFamily="monospace" fill="#23336b">
        [BEST] SOL/USDC +$127 Net
      </text>
      <text x="301" y="176" textAnchor="middle" fontSize="8.5" fill="#4a4f5a">
        Synced across phone &amp; laptop
      </text>

      <InkPointer x={216} y={108} rotate={0} label="SAVED RULES" tone="#23336b" />
    </NotebookFrame>
  );
}

export function SceneClosingSummary() {
  const pillars = [
    { tag: "COINGECKO API", text: "Live pool depth, 30d OHLCV, token search, fiat FX & RWAs", tone: "border-green text-green bg-green/10" },
    { tag: "SOLANA NATIVE", text: "Mainnet RPC authority checks, Phantom connect & Blinks", tone: "border-navy text-navy bg-navy-soft" },
    { tag: "ZERO-HALLUCINATION", text: "Deterministic sandboxed math separated from AI chat", tone: "border-red text-red bg-red/10" },
    { tag: "WALRUS MEMORY", text: "Personal safety limits & past test wins remembered", tone: "border-ink text-ink bg-note" },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <img
          src="/brand/whatif-logo.jpg"
          alt="WhatIf.sol"
          className="w-12 h-12 rounded-[4px] border-[1.5px] border-ink shrink-0 object-cover"
        />
        <div>
          <h4 className="hand text-2xl sm:text-3xl text-ink leading-none">WhatIf.sol</h4>
          <p className="text-[12.5px] text-ink-2 mt-1">Plain-English Solana decisions before you spend a cent.</p>
        </div>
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
