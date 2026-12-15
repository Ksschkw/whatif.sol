/**
 * Domain model for plain-English Solana wallet digests and portfolio shock tests.
 * Imports nothing from the rest of the project.
 */

export interface WalletHolding {
  readonly mintAddress: string;
  readonly symbol: string;
  readonly name: string;
  readonly balance: number;
  readonly priceUsd: number | null;
  readonly valueUsd: number | null;
  readonly priceChange24hPct: number | null;
  readonly isStablecoin: boolean;
}

export interface WalletDigest {
  readonly walletAddress: string;
  readonly totalValueUsd: number;
  readonly stableSharePct: number;
  readonly solSharePct: number;
  readonly longTailSharePct: number;
  readonly realizedPnlUsd: number | null;
  readonly unrealizedPnlUsd: number | null;
  readonly holdingsCount: number;
  readonly topHoldings: readonly WalletHolding[];
  readonly plainEnglishNotes: readonly string[];
  readonly sourceTier: "pro" | "demo" | "public_fallback";
  readonly fetchedAtIso: string;
  readonly workbenchParams: {
    readonly portfolioUsd: number;
    readonly stablePct: number;
    readonly solPct: number;
    readonly altPct: number;
    readonly solShockPct: number;
    readonly targetFloorUsd: number;
  };
}

const STABLE_SYMBOLS = new Set(["USDC", "USDT", "PYUSD", "USDS", "DAI", "USD1"]);

/**
 * Determine whether a token symbol represents a USD-pegged stablecoin.
 * Takes token symbol string. Returns boolean.
 */
export function isStableSymbol(symbol: string): boolean {
  return STABLE_SYMBOLS.has(symbol.trim().toUpperCase());
}

/**
 * Summarize wallet allocation buckets (stablecoins, SOL, long-tail tokens) and build plain notes.
 * Takes normalized holdings list and optional realized/unrealized PnL.
 * Returns allocation percentages and consumer-readable digest notes.
 */
export function summarizeWalletHoldings(
  holdings: readonly WalletHolding[],
  realizedPnlUsd: number | null,
  unrealizedPnlUsd: number | null,
): {
  readonly totalValueUsd: number;
  readonly stableSharePct: number;
  readonly solSharePct: number;
  readonly longTailSharePct: number;
  readonly plainEnglishNotes: readonly string[];
} {
  let totalValueUsd = 0;
  let stableUsd = 0;
  let solUsd = 0;

  for (const holding of holdings) {
    const usd = holding.valueUsd ?? 0;
    if (usd <= 0) continue;
    totalValueUsd += usd;
    if (holding.isStablecoin) stableUsd += usd;
    else if (holding.symbol.toUpperCase() === "SOL" || holding.symbol.toUpperCase() === "WSOL") solUsd += usd;
  }

  const safeTotal = totalValueUsd > 0 ? totalValueUsd : 1;
  const stableSharePct = totalValueUsd > 0 ? Number(((stableUsd / safeTotal) * 100).toFixed(1)) : 0;
  const solSharePct = totalValueUsd > 0 ? Number(((solUsd / safeTotal) * 100).toFixed(1)) : 0;
  const longTailSharePct = totalValueUsd > 0 ? Number(Math.max(0, 100 - stableSharePct - solSharePct).toFixed(1)) : 0;

  const notes: string[] = [];
  if (holdings.length === 0) {
    notes.push("No priced SPL token or SOL balances were found for this wallet yet.");
  } else {
    notes.push(
      `Portfolio holds $${totalValueUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} across ${holdings.length} token(s): ${stableSharePct}% stablecoins, ${solSharePct}% SOL, ${longTailSharePct}% other tokens.`,
    );
  }

  if (longTailSharePct >= 60) {
    notes.push("More than 60% of this wallet sits in volatile long-tail tokens, so a sharp SOL drop hits hard.");
  } else if (stableSharePct >= 40) {
    notes.push("Over 40% is in stablecoins, giving a strong buffer against market drops.");
  }

  if (realizedPnlUsd !== null && unrealizedPnlUsd !== null) {
    notes.push(
      `Onchain PnL: $${realizedPnlUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} realized, $${unrealizedPnlUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} unrealized.`,
    );
  }

  return {
    totalValueUsd: Number(totalValueUsd.toFixed(2)),
    stableSharePct,
    solSharePct,
    longTailSharePct,
    plainEnglishNotes: notes,
  };
}
