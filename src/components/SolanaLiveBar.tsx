"use client";

import { useCallback, useState } from "react";
import type { ParamValue, SimDef } from "@/lib/sims";
import Icon from "./Icon";

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string } | null;
  connect: () => Promise<{ publicKey?: { toString(): string } }>;
  disconnect?: () => Promise<void>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

interface SearchHit {
  tokenAddress: string;
  poolAddress: string;
  symbol: string;
  name: string;
  pairLabel: string;
  dexName: string;
  priceUsd: number;
  reserveUsd: number;
}

interface TokenCheckResponse {
  assessment?: {
    address: string;
    symbol: string;
    name: string;
    priceUsd: number;
    totalReserveUsd: number;
    estimatedSlippagePct: number;
    safetyGrade: "safe" | "caution" | "danger";
    plainSummary: string;
    mintAuthorityRevoked: boolean | null;
    freezeAuthorityRevoked: boolean | null;
    top10HoldersPct: number | null;
    priceMotion?: { plainLabel: string; trend: "rising" | "falling" | "flat"; fallingFaster: boolean } | null;
    sourceTier: string;
    workbenchParams: Record<string, ParamValue>;
  };
  error?: string;
  nextStep?: string;
}

interface PoolCheckResponse {
  simulation?: {
    poolAddress: string;
    poolName: string;
    reserveUsd: number;
    volume24hUsd: number;
    estimatedDailyFeeAprPct: number;
    historicalVolatilityPct: number;
    plainSummary: string;
    sourceTier: string;
    workbenchParams: Record<string, ParamValue>;
  };
  error?: string;
  nextStep?: string;
}

interface WalletDigestResponse {
  digest?: {
    walletAddress: string;
    totalValueUsd: number;
    holdingsCount: number;
    plainEnglishNotes: string[];
    sourceTier: string;
    workbenchParams: Record<string, ParamValue>;
  };
  error?: string;
  nextStep?: string;
}

interface RwaResponse {
  items?: Array<{
    id: string;
    symbol: string;
    name: string;
    assetType: string;
    priceUsd: number;
    priceChange24hPct: number;
  }>;
  sourceTier?: string;
  error?: string;
  nextStep?: string;
}

interface FiatRatesResponse {
  usdPerFiatUnit?: Record<string, number>;
  sourceTier?: string;
  error?: string;
  nextStep?: string;
}

const SAMPLE_TOKENS = [
  { label: "SOL", address: "So11111111111111111111111111111111111111112" },
  { label: "JUP", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "BONK", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { label: "PYUSD", address: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo" },
];

/** What feeds each check's live numbers, in plain words, for the "Data from" strip. */
const DATA_SOURCES: Record<string, Array<{ name: string; what: string }>> = {
  solana_preswap: [
    { name: "CoinGecko on-chain", what: "price, pool depth, top holders" },
    { name: "Solana RPC", what: "mint and freeze settings" },
  ],
  solana_lp: [{ name: "CoinGecko on-chain", what: "pool fees, volume, 30-day price history" }],
  solana_wallet: [
    { name: "CoinGecko on-chain", what: "wallet balances and prices" },
    { name: "Solana RPC", what: "token accounts" },
  ],
  solana_rwa: [{ name: "CoinGecko", what: "stock-token prices, USDC exchange rates" }],
};

const SAMPLE_WALLET = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";
const BASE58_ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type Props = {
  sim: SimDef;
  dials: Record<string, ParamValue>;
  onApplyLiveParams: (params: Record<string, ParamValue>) => void;
};

export default function SolanaLiveBar({ sim, dials, onApplyLiveParams }: Props) {
  const [addressInput, setAddressInput] = useState(
    sim.id === "solana_wallet" ? "" : SAMPLE_TOKENS[1].address,
  );
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const [tierLabel, setTierLabel] = useState<string | null>(null);
  const [liveAt, setLiveAt] = useState<number | null>(null);
  const [badges, setBadges] = useState<Array<{ label: string; tone: "green" | "amber" | "red" | "neutral" }>>([]);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [rwaItems, setRwaItems] = useState<NonNullable<RwaResponse["items"]>>([]);
  const [fiatRates, setFiatRates] = useState<Record<string, number>>({});
  const [copiedBlink, setCopiedBlink] = useState(false);

  const connectWallet = async () => {
    setErrorNote(null);
    const provider = window.solana ?? window.solflare;
    if (!provider) {
      setErrorNote("No browser Solana wallet extension detected. Paste any Solana address or click Try sample wallet.");
      return;
    }
    try {
      const response = await provider.connect();
      const connectedKey = response?.publicKey?.toString() ?? provider.publicKey?.toString() ?? null;
      if (connectedKey) {
        setWalletAddress(connectedKey);
        if (sim.id === "solana_wallet") {
          setAddressInput(connectedKey);
          void runLookup(connectedKey);
        }
      }
    } catch {
      setErrorNote("Wallet connection was cancelled. You can reconnect anytime or paste an address manually.");
    }
  };

  /** Push live numbers into the bench and remember when, so the strip can say "live" instead of "sample". */
  const applyLive = useCallback(
    (params: Record<string, ParamValue>) => {
      onApplyLiveParams(params);
      setLiveAt(Date.now());
    },
    [onApplyLiveParams],
  );

  const loadRwaAndFx = useCallback(async () => {
    setBusy(true);
    setErrorNote(null);
    try {
      const [rwaResp, fxResp] = await Promise.all([
        fetch("/api/solana/rwa-markets").then((res) => res.json()) as Promise<RwaResponse>,
        fetch("/api/solana/fiat-rates").then((res) => res.json()) as Promise<FiatRatesResponse>,
      ]);
      if (rwaResp.error) {
        setErrorNote(`${rwaResp.error} ${rwaResp.nextStep ?? ""}`.trim());
        return;
      }
      const list = rwaResp.items ?? [];
      setRwaItems(list);
      const rates = fxResp.usdPerFiatUnit ?? {};
      setFiatRates(rates);
      setTierLabel(fxResp.sourceTier ?? rwaResp.sourceTier ?? null);

      const selectedCurrency = String(dials.currency ?? "EUR");
      if (rates[selectedCurrency]) {
        applyLive({ liveFxUsdPerUnit: rates[selectedCurrency] });
      }
      const fxNote = rates[selectedCurrency]
        ? `Live CoinGecko FX: 1 ${selectedCurrency} = $${rates[selectedCurrency].toFixed(4)} USDC.`
        : "";
      setStatusNote(
        `${fxNote} Loaded ${list.length} live Real World Assets from CoinGecko.`.trim(),
      );
    } catch {
      setErrorNote("Could not reach the live CoinGecko FX and RWA feed. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }, [dials.currency, applyLive]);

  const runLookup = useCallback(
    async (overrideAddress?: string) => {
      const target = (overrideAddress ?? addressInput).trim();
      if (sim.id === "solana_rwa") {
        await loadRwaAndFx();
        return;
      }
      if (!target) {
        setErrorNote(
          sim.id === "solana_wallet"
            ? "Connect your Solana wallet or paste a wallet address first."
            : "Type a token name (like jup or bonk) or paste a Solana address first.",
        );
        return;
      }

      setBusy(true);
      setErrorNote(null);
      setBadges([]);
      setSearchHits([]);
      try {
        if ((sim.id === "solana_preswap" || sim.id === "solana_lp") && !BASE58_ADDR_RE.test(target)) {
          const searchResp = (await fetch(
            `/api/solana/token-search?query=${encodeURIComponent(target)}`,
          ).then((res) => res.json())) as { hits?: SearchHit[]; sourceTier?: string; error?: string; nextStep?: string };
          if (searchResp.error) {
            setErrorNote(`${searchResp.error} ${searchResp.nextStep ?? ""}`.trim());
            return;
          }
          const found = searchResp.hits ?? [];
          setTierLabel(searchResp.sourceTier ?? null);
          if (found.length === 0) {
            setErrorNote(`No Solana pools matched "${target}". Try another ticker or paste the token mint address.`);
            return;
          }
          setSearchHits(found);
          setStatusNote(`Found ${found.length} Solana token(s) for "${target}". Pick one below to load live numbers.`);
          return;
        }

        if (sim.id === "solana_preswap") {
          const buyUsd = Number(dials.tradeUsd ?? 250);
          const resp = (await fetch(
            `/api/solana/token-check?address=${encodeURIComponent(target)}&buyUsd=${encodeURIComponent(String(buyUsd))}`,
          ).then((res) => res.json())) as TokenCheckResponse;
          if (resp.error || !resp.assessment) {
            setErrorNote(`${resp.error ?? "Lookup could not complete."} ${resp.nextStep ?? ""}`.trim());
            return;
          }
          const item = resp.assessment;
          applyLive(item.workbenchParams);
          setStatusNote(item.plainSummary);
          setTierLabel(item.sourceTier);
          setBadges([
            {
              label: item.safetyGrade === "safe" ? "SAFE" : item.safetyGrade === "caution" ? "CAUTION" : "HIGH RISK",
              tone: item.safetyGrade === "safe" ? "green" : item.safetyGrade === "caution" ? "amber" : "red",
            },
            {
              label: item.mintAuthorityRevoked === true ? "Mint revoked" : item.mintAuthorityRevoked === false ? "Mint active" : "Mint unknown",
              tone: item.mintAuthorityRevoked === true ? "green" : item.mintAuthorityRevoked === false ? "amber" : "neutral",
            },
            {
              label: item.freezeAuthorityRevoked === true ? "Freeze revoked" : item.freezeAuthorityRevoked === false ? "Freeze active" : "Freeze unknown",
              tone: item.freezeAuthorityRevoked === true ? "green" : item.freezeAuthorityRevoked === false ? "red" : "neutral",
            },
            {
              label: `Slippage ${item.estimatedSlippagePct}%`,
              tone: item.estimatedSlippagePct < 1.5 ? "green" : item.estimatedSlippagePct < 5 ? "amber" : "red",
            },
            ...(item.priceMotion
              ? [
                  {
                    label: `Price ${item.priceMotion.plainLabel}`,
                    tone: (item.priceMotion.fallingFaster
                      ? "red"
                      : item.priceMotion.trend === "falling"
                        ? "amber"
                        : item.priceMotion.trend === "rising"
                          ? "green"
                          : "neutral") as "red" | "amber" | "green" | "neutral",
                  },
                ]
              : []),
          ]);
        } else if (sim.id === "solana_lp") {
          const depositUsd = Number(dials.depositUsd ?? 1000);
          const days = Number(dials.days ?? 30);
          const priceMovePct = Number(dials.priceMovePct ?? -35);
          const resp = (await fetch(
            `/api/solana/pool-check?address=${encodeURIComponent(target)}&depositUsd=${depositUsd}&days=${days}&priceMovePct=${priceMovePct}`,
          ).then((res) => res.json())) as PoolCheckResponse;
          if (resp.error || !resp.simulation) {
            setErrorNote(`${resp.error ?? "Pool lookup could not complete."} ${resp.nextStep ?? ""}`.trim());
            return;
          }
          const item = resp.simulation;
          applyLive(item.workbenchParams);
          setStatusNote(item.plainSummary);
          setTierLabel(item.sourceTier);
          setBadges([
            { label: item.poolName, tone: "neutral" },
            { label: `Fee APR ${item.estimatedDailyFeeAprPct}%`, tone: "green" },
            { label: `30d Vol ${item.historicalVolatilityPct}%`, tone: "amber" },
          ]);
        } else if (sim.id === "solana_wallet") {
          const resp = (await fetch(`/api/solana/wallet-digest?wallet=${encodeURIComponent(target)}`).then((res) =>
            res.json(),
          )) as WalletDigestResponse;
          if (resp.error || !resp.digest) {
            setErrorNote(`${resp.error ?? "Wallet digest could not complete."} ${resp.nextStep ?? ""}`.trim());
            return;
          }
          const item = resp.digest;
          applyLive(item.workbenchParams);
          setStatusNote(item.plainEnglishNotes.join(" "));
          setTierLabel(item.sourceTier);
          setBadges([
            { label: `$${item.totalValueUsd.toLocaleString()} total`, tone: "green" },
            { label: `${item.holdingsCount} token(s)`, tone: "neutral" },
          ]);
        }
      } catch {
        setErrorNote("Network request failed while loading live Solana market data. Check your connection and retry.");
      } finally {
        setBusy(false);
      }
    },
    [addressInput, dials.days, dials.depositUsd, dials.priceMovePct, dials.tradeUsd, loadRwaAndFx, applyLive, sim.id],
  );

  const copyBlinkUrl = async () => {
    const token = BASE58_ADDR_RE.test(addressInput.trim()) ? addressInput.trim() : SAMPLE_TOKENS[0].address;
    const buyUsd = Number(dials.tradeUsd ?? 250);
    const blinkUrl = `${window.location.origin}/api/actions/token-check?token=${encodeURIComponent(token)}&amount=${encodeURIComponent(String(buyUsd))}`;
    try {
      await navigator.clipboard.writeText(blinkUrl);
      setCopiedBlink(true);
      setTimeout(() => setCopiedBlink(false), 2000);
    } catch {
      setStatusNote(`Blink URL: ${blinkUrl}`);
    }
  };

  const sources = DATA_SOURCES[sim.id] ?? [{ name: "CoinGecko", what: "market data" }];

  const toneStyle = (tone: "green" | "amber" | "red" | "neutral") => {
    if (tone === "green") return "border-green/50 bg-green/10 text-green";
    if (tone === "amber") return "border-amber/60 bg-amber/10 text-amber";
    if (tone === "red") return "border-red/60 bg-red/10 text-red";
    return "border-ink/30 bg-note/70 text-ink-2";
  };

  return (
    <div data-tour="live-bar" data-demo="live-bar" className="shrink-0 mx-2 sm:mx-3 mt-2 sheet ink-box-soft px-3 py-2 flex flex-col gap-1.5 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="hand text-[14px] text-navy flex items-center gap-1.5 shrink-0">
          <Icon name="magnifying-glass" />
          Live Solana &amp; CoinGecko Feed
        </span>

        {sim.id !== "solana_rwa" && (
          <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
            <input
              data-demo="live-input"
              value={addressInput}
              onChange={(event) => setAddressInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void runLookup();
              }}
              placeholder={
                sim.id === "solana_wallet"
                  ? "Paste Solana wallet address or connect Phantom..."
                  : "Search token name (bonk, jup) or paste Solana address..."
              }
              className="flex-1 min-w-0 mono text-[12px] bg-paper border border-ink/35 focus:border-ink rounded-[3px] px-2 py-1 outline-none"
              aria-label="Solana token or wallet search"
            />
            <button
              data-demo="live-load-btn"
              onClick={() => void runLookup()}
              disabled={busy}
              className="btn-ink px-2.5 py-1 text-[12.5px] shrink-0 disabled:opacity-50"
            >
              {busy ? "Loading..." : BASE58_ADDR_RE.test(addressInput.trim()) || sim.id === "solana_wallet" ? "Load live" : "Search"}
            </button>
          </div>
        )}

        {sim.id === "solana_rwa" && (
          <button
            data-demo="live-rwa-btn"
            onClick={() => void loadRwaAndFx()}
            disabled={busy}
            className="btn-ink px-2.5 py-1 text-[12.5px] shrink-0 disabled:opacity-50"
          >
            {busy ? "Fetching FX & RWAs..." : "Load live FX & CoinGecko RWAs"}
          </button>
        )}

        <button
          data-demo="wallet-connect-btn"
          onClick={() => void connectWallet()}
          className="border border-dashed border-ink/45 hover:border-ink rounded px-2 py-1 text-[12px] flex items-center gap-1.5 shrink-0"
          title="Connect Phantom or Solflare browser wallet"
        >
          <Icon name="lock" className="text-navy" />
          {walletAddress ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}` : "Connect Wallet"}
        </button>

        {sim.id === "solana_preswap" && (
          <button
            data-demo="copy-blink-btn"
            onClick={() => void copyBlinkUrl()}
            className="border border-dashed border-navy/50 hover:border-navy rounded px-2 py-1 text-[12px] text-navy shrink-0"
            title="Copy shareable Solana Action Blink URL"
          >
            {copiedBlink ? "Copied Blink" : "Copy Blink URL"}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-0.5">
        {sim.id === "solana_wallet" ? (
          <button
            data-demo="sample-wallet-btn"
            onClick={() => {
              setAddressInput(SAMPLE_WALLET);
              void runLookup(SAMPLE_WALLET);
            }}
            className="shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2"
          >
            Try sample wallet
          </button>
        ) : sim.id !== "solana_rwa" ? (
          SAMPLE_TOKENS.map((sample) => (
            <button
              key={sample.address}
              data-demo={`sample-${sample.label.toLowerCase()}`}
              onClick={() => {
                setAddressInput(sample.address);
                void runLookup(sample.address);
              }}
              className="shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2 mono"
            >
              {sample.label}
            </button>
          ))
        ) : (
          <>
            {Object.entries(fiatRates).map(([code, usdVal]) => (
              <button
                key={code}
                onClick={() => {
                  applyLive({ mode: "pay", currency: code, liveFxUsdPerUnit: usdVal });
                  setStatusNote(`Live CoinGecko rate applied: 1 ${code} = $${usdVal.toFixed(4)} USDC.`);
                }}
                className="shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border border-dashed border-navy/40 rounded hover:border-navy text-navy mono"
              >
                {code} ${usdVal < 0.01 ? usdVal.toFixed(5) : usdVal.toFixed(3)}
              </button>
            ))}
            {rwaItems.slice(0, 4).map((rwa) => (
              <button
                key={rwa.id}
                onClick={() => {
                  applyLive({
                    mode: "rwa",
                    rwaMovePct: Math.max(-30, Math.min(50, Math.round(rwa.priceChange24hPct))),
                  });
                  setStatusNote(`${rwa.name} (${rwa.symbol}): $${rwa.priceUsd.toLocaleString()} (${rwa.priceChange24hPct >= 0 ? "+" : ""}${rwa.priceChange24hPct.toFixed(2)}% 24h).`);
                }}
                className="shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2 mono"
              >
                {rwa.symbol} ${rwa.priceUsd.toFixed(2)}
              </button>
            ))}
          </>
        )}

        <div className="flex-1 shrink-0 min-w-2" />

      </div>

      {searchHits.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {searchHits.map((hit) => {
            const targetAddr = sim.id === "solana_lp" && hit.poolAddress ? hit.poolAddress : hit.tokenAddress;
            return (
              <button
                key={`${hit.tokenAddress}:${hit.poolAddress}`}
                onClick={() => {
                  setAddressInput(targetAddr);
                  void runLookup(targetAddr);
                }}
                className="text-[11.5px] px-2 py-1 border border-navy/40 bg-note/70 hover:bg-note rounded flex items-center gap-1.5 mono"
              >
                <span className="font-semibold text-navy">{hit.symbol}</span>
                <span className="text-ink-2">${hit.priceUsd < 0.01 ? hit.priceUsd.toFixed(5) : hit.priceUsd.toFixed(3)}</span>
                <span className="text-ink-3">(${Math.round(hit.reserveUsd / 1000)}k liq)</span>
              </button>
            );
          })}
        </div>
      )}

      {badges.length > 0 && (
        <div data-demo="live-badges" className="flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span key={badge.label} className={`mono text-[11px] px-1.5 py-0.5 rounded border ${toneStyle(badge.tone)}`}>
              {badge.label}
            </span>
          ))}
        </div>
      )}

      {statusNote && <p className="text-[12px] text-ink-2 leading-snug">{statusNote}</p>}
      {errorNote && <p className="text-[12px] text-red leading-snug">{errorNote}</p>}

      <div
        data-demo="data-from"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dashed border-ink/25 pt-1.5 text-[11px] text-ink-3"
      >
        <span
          className={`mono px-1.5 py-0.5 rounded border ${liveAt ? toneStyle("green") : toneStyle("neutral")}`}
          title={liveAt ? "These numbers were fetched just now." : "These are made-up starting numbers so you can play with the bench."}
        >
          {liveAt ? "LIVE" : "SAMPLE"}
        </span>
        {liveAt ? (
          <span>
            Data from:{" "}
            {sources.map((src, i) => (
              <span key={src.name}>
                {i > 0 ? " · " : ""}
                <span className="text-ink-2">
                  {tierLabel === "public_fallback" && src.name.startsWith("CoinGecko")
                    ? sim.id === "solana_rwa"
                      ? "CoinGecko keyless API"
                      : "GeckoTerminal keyless feed (by CoinGecko)"
                    : src.name}
                </span>{" "}
                ({src.what})
              </span>
            ))}
            , fetched{" "}
            {new Date(liveAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Dials you move by hand are your own what-if.
          </span>
        ) : (
          <span>
            Sample numbers.{" "}
            {sim.id === "solana_rwa"
              ? "Load live prices above to use real numbers."
              : "Search a token above to swap in real numbers."}
          </span>
        )}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="ml-auto whitespace-nowrap hover:text-ink underline decoration-dotted"
        >
          Data provided by CoinGecko
        </a>
      </div>
    </div>
  );
}
