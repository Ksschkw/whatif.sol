"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ParamValue, SimDef } from "@/lib/sims";
import Icon from "./Icon";
import { listWallets, rememberWallet, rememberedWallet, startWalletDiscovery, walletErrorText, type WalletOption } from "@/lib/solana-wallets";

/** What the AI is told about the live numbers on the bench, so it talks about the real token. */
export interface LiveContext {
  benchId: string;
  label: string;
  summary: string;
  source: string;
  fetchedAtIso: string;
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
  volume24hUsd?: number;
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
    topHoldings?: Array<{ mintAddress: string; symbol: string; name: string; valueUsd: number | null; isStablecoin: boolean }>;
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
  onLiveContext?: (ctx: LiveContext | null) => void;
};

const money = (n: number) =>
  n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${Math.round(n)}`;
const priceText = (n: number) => (n <= 0 ? "-" : n < 0.0001 ? `$${n.toExponential(2)}` : n < 0.01 ? `$${n.toFixed(5)}` : `$${n.toFixed(3)}`);

export default function SolanaLiveBar({ sim, dials, onApplyLiveParams, onLiveContext }: Props) {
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
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseKind, setBrowseKind] = useState<"trending" | "top">("trending");
  const [browseHits, setBrowseHits] = useState<SearchHit[]>([]);
  const [browseBusy, setBrowseBusy] = useState(false);
  const [browseFilter, setBrowseFilter] = useState("");
  const [loaded, setLoaded] = useState<{ address: string; title: string; detail: string; tone: "green" | "amber" | "red" | "neutral" } | null>(null);
  const isPicked = (addr?: string | null) => Boolean(addr && loaded && loaded.address === addr);
  const pickedRing = "ring-2 ring-blue ring-offset-1 ring-offset-[var(--sheet)] font-semibold";
  const [heldTokens, setHeldTokens] = useState<NonNullable<NonNullable<WalletDigestResponse["digest"]>["topHoldings"]>>([]);

  const loadBrowse = async (kind: "trending" | "top") => {
    setBrowseKind(kind);
    setBrowseBusy(true);
    setErrorNote(null);
    try {
      const resp = (await fetch(`/api/solana/token-browse?list=${kind}`).then((res) => res.json())) as {
        hits?: SearchHit[];
        error?: string;
        nextStep?: string;
      };
      if (resp.error) {
        setErrorNote(`${resp.error} ${resp.nextStep ?? ""}`.trim());
        return;
      }
      setBrowseHits(resp.hits ?? []);
    } catch {
      setErrorNote("Could not load the token list from CoinGecko. Check your connection and retry.");
    } finally {
      setBrowseBusy(false);
    }
  };

  const [connecting, setConnecting] = useState<string | null>(null);
  const [walletChoices, setWalletChoices] = useState<WalletOption[] | null>(null);
  const activeWallet = useRef<WalletOption | null>(null);

  const afterConnect = (connectedKey: string) => {
    setWalletAddress(connectedKey);
    rememberWallet(connectedKey);
    if (sim.id === "solana_wallet") {
      setAddressInput(connectedKey);
      void runLookup(connectedKey);
    } else if (sim.id === "solana_preswap") {
      void loadHeldTokens(connectedKey);
    }
  };

  const connectTo = async (option: WalletOption) => {
    setWalletChoices(null);
    setErrorNote(null);
    setConnecting(option.name);
    setStatusNote(`Waiting for ${option.name}. Approve the connection in its popup (it only shares your address).`);
    try {
      const key = await option.connect();
      activeWallet.current = option;
      setStatusNote(`Connected to ${option.name}, read only: ${key.slice(0, 4)}...${key.slice(-4)}.`);
      afterConnect(key);
    } catch (error) {
      setStatusNote(null);
      setErrorNote(walletErrorText(error, option.name));
    } finally {
      setConnecting(null);
    }
  };

  const connectWallet = async () => {
    setErrorNote(null);
    if (connecting) return;
    // Call the wallet straight from the click (no waiting first), so the browser lets its popup open.
    let options = listWallets();
    if (!options.length) {
      // Some wallets announce themselves a moment after the page loads.
      await new Promise((r) => setTimeout(r, 400));
      options = listWallets();
    }
    if (!options.length) {
      setErrorNote(
        "No Solana wallet found in this browser. Install or unlock Phantom, Solflare or Backpack, or paste any Solana address, or click Try sample wallet.",
      );
      return;
    }
    if (options.length === 1) {
      await connectTo(options[0]);
      return;
    }
    setWalletChoices(options);
  };

  const disconnectWallet = async () => {
    await activeWallet.current?.disconnect();
    activeWallet.current = null;
    rememberWallet(null);
    setWalletAddress(null);
    setHeldTokens([]);
    setStatusNote("Wallet disconnected.");
  };

  /** After connecting on the swap check, list the tokens the wallet holds so each can be tested in one click. */
  const loadHeldTokens = async (wallet: string) => {
    try {
      const resp = (await fetch(`/api/solana/wallet-digest?wallet=${encodeURIComponent(wallet)}`).then((res) =>
        res.json(),
      )) as WalletDigestResponse;
      const held = (resp.digest?.topHoldings ?? []).filter((h) => !h.isStablecoin && h.mintAddress);
      setHeldTokens(held);
      setStatusNote(
        held.length
          ? `Your wallet holds ${held.length} token(s) you could swap. Pick one below to test selling or buying it.`
          : "Connected. No swappable tokens found in this wallet, so try any token above.",
      );
    } catch {
      setErrorNote("Connected, but could not read the wallet's tokens. You can still test any token above.");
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
      onLiveContext?.({
        benchId: sim.id,
        label: "live FX rates and tokenized stocks",
        summary: `${fxNote} Rates per 1 unit in USDC: ${Object.entries(rates)
          .map(([code, v]) => `${code} ${v.toFixed(4)}`)
          .join(", ")}. Tokenized stocks: ${list
          .slice(0, 6)
          .map((r) => `${r.symbol} $${r.priceUsd.toFixed(2)} (${r.priceChange24hPct.toFixed(1)}% 24h)`)
          .join(", ")}.`,
        source: "CoinGecko API",
        fetchedAtIso: new Date().toISOString(),
      });
    } catch {
      setErrorNote("Could not reach the live CoinGecko FX and RWA feed. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }, [dials.currency, applyLive, onLiveContext, sim.id]);

  const runLookup = useCallback(
    async (overrideAddress?: string, buyOverrideUsd?: number) => {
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
          const buyUsd = Math.min(50_000, Math.max(10, Math.round(Number(buyOverrideUsd ?? dials.tradeUsd ?? 250))));
          const resp = (await fetch(
            `/api/solana/token-check?address=${encodeURIComponent(target)}&buyUsd=${encodeURIComponent(String(buyUsd))}`,
          ).then((res) => res.json())) as TokenCheckResponse;
          if (resp.error || !resp.assessment) {
            setErrorNote(`${resp.error ?? "Lookup could not complete."} ${resp.nextStep ?? ""}`.trim());
            return;
          }
          const item = resp.assessment;
          applyLive(item.workbenchParams);
          onLiveContext?.({
            benchId: sim.id,
            label: `${item.symbol} (${item.name}), mint ${item.address}`,
            summary: `Grade ${item.safetyGrade}. ${item.plainSummary} Price ${priceText(item.priceUsd)}. Deepest pool used for the dials: $${Math.round(Number(item.workbenchParams.liquidityUsd ?? 0)).toLocaleString()}; all pools together: $${Math.round(item.totalReserveUsd).toLocaleString()}. Slippage on $${Number(item.workbenchParams.tradeUsd ?? 0)}: ${item.estimatedSlippagePct}%. Mint ${item.mintAuthorityRevoked === true ? "revoked" : item.mintAuthorityRevoked === false ? "active" : "unknown"}, freeze ${item.freezeAuthorityRevoked === true ? "revoked" : item.freezeAuthorityRevoked === false ? "active" : "unknown"}, top 10 holders ${item.top10HoldersPct ?? "unknown"}%.${item.priceMotion ? ` Price ${item.priceMotion.plainLabel}.` : ""}`,
            source: item.sourceTier === "public_fallback" ? "GeckoTerminal by CoinGecko + Solana RPC" : "CoinGecko API + Solana RPC",
            fetchedAtIso: new Date().toISOString(),
          });
          setLoaded({
            address: item.address,
            title: item.symbol,
            detail: item.name,
            tone: item.safetyGrade === "safe" ? "green" : item.safetyGrade === "caution" ? "amber" : "red",
          });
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
          onLiveContext?.({
            benchId: sim.id,
            label: `pool ${item.poolName} (${item.poolAddress})`,
            summary: `${item.plainSummary} Pool size $${Math.round(item.reserveUsd).toLocaleString()}, 24h volume $${Math.round(item.volume24hUsd).toLocaleString()}, fee APR about ${item.estimatedDailyFeeAprPct}%, 30-day swings ${item.historicalVolatilityPct}%.`,
            source: item.sourceTier === "public_fallback" ? "GeckoTerminal by CoinGecko" : "CoinGecko API",
            fetchedAtIso: new Date().toISOString(),
          });
          setLoaded({ address: item.poolAddress, title: item.poolName, detail: "liquidity pool", tone: "neutral" });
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
          onLiveContext?.({
            benchId: sim.id,
            label: `wallet ${item.walletAddress}`,
            summary: `${item.plainEnglishNotes.join(" ")} Total $${Math.round(item.totalValueUsd).toLocaleString()} across ${item.holdingsCount} token(s).`,
            source: item.sourceTier === "public_fallback" ? "GeckoTerminal by CoinGecko + Solana RPC" : "CoinGecko API + Solana RPC",
            fetchedAtIso: new Date().toISOString(),
          });
          setLoaded({
            address: item.walletAddress,
            title: `${item.walletAddress.slice(0, 4)}…${item.walletAddress.slice(-4)}`,
            detail: `wallet with ${item.holdingsCount} token(s)`,
            tone: "neutral",
          });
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
    [addressInput, dials.days, dials.depositUsd, dials.priceMovePct, dials.tradeUsd, loadRwaAndFx, applyLive, sim.id, onLiveContext],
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

  // Start listening for wallets as soon as the bar shows, so the list is ready when Connect is pressed.
  // A wallet connected on another bench stays connected here (read only, for this browser tab).
  useEffect(() => {
    startWalletDiscovery();
    const timer = setTimeout(() => {
      const saved = rememberedWallet();
      if (!saved) return;
      setWalletAddress(saved);
      if (sim.id === "solana_wallet") setAddressInput(saved);
      else if (sim.id === "solana_preswap") void loadHeldTokens(saved);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onDemo = (evt: Event) => {
      const detail = (evt as CustomEvent<{ action?: string }>).detail;
      if (detail?.action === "open-browse") {
        setBrowseOpen(true);
        void loadBrowse("trending");
      } else if (detail?.action === "close-browse") {
        setBrowseOpen(false);
      } else if (detail?.action === "load-jup") {
        setBrowseOpen(false);
        setAddressInput(SAMPLE_TOKENS[1].address);
        void runLookup(SAMPLE_TOKENS[1].address);
      }
    };
    window.addEventListener("whatif-demo", onDemo);
    return () => window.removeEventListener("whatif-demo", onDemo);
  }, [runLookup]);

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

        {walletAddress ? (
          <span className="flex items-center gap-1 shrink-0" data-demo="wallet-connected">
            <span
              className="border border-green/60 bg-green/10 text-green rounded px-2 py-1 text-[12px] flex items-center gap-1.5 mono"
              title={`Connected (read only): ${walletAddress}`}
            >
              <Icon name="lock" />
              {`${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`}
            </span>
            <button
              onClick={() => void disconnectWallet()}
              className="text-[11px] text-ink-3 hover:text-ink underline underline-offset-2 px-1"
              title="Forget this wallet"
            >
              Disconnect
            </button>
          </span>
        ) : (
          <button
            data-demo="wallet-connect-btn"
            onClick={() => void connectWallet()}
            disabled={Boolean(connecting)}
            className="border border-dashed border-ink/45 hover:border-ink rounded px-2 py-1 text-[12px] flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            title="Connect a Solana browser wallet (read only)"
          >
            <Icon name="lock" className="text-navy" />
            {connecting ? `Waiting for ${connecting}...` : "Connect Wallet"}
          </button>
        )}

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

      {walletChoices && (
        <div data-demo="wallet-picker" className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded border border-dashed border-navy/50 bg-note/60">
          <span className="text-[11.5px] text-ink-2">Pick your wallet:</span>
          {walletChoices.map((option) => (
            <button
              key={option.id}
              onClick={() => void connectTo(option)}
              className="flex items-center gap-1.5 text-[12px] px-2 py-0.5 border border-ink/35 hover:border-ink rounded bg-paper"
            >
              {option.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={option.icon} alt="" className="w-4 h-4 rounded-sm" />
              ) : null}
              {option.name}
            </button>
          ))}
          <button onClick={() => setWalletChoices(null)} className="text-[11px] text-ink-3 hover:text-ink underline underline-offset-2 ml-auto">
            Cancel
          </button>
        </div>
      )}

      {loaded && (
        <div
          data-demo="now-testing"
          className={`flex items-center gap-2 px-2 py-1.5 rounded border-[1.5px] ${toneStyle(loaded.tone)}`}
          aria-live="polite"
        >
          <span className="shrink-0 w-7 h-7 rounded-full border-[1.5px] border-current bg-sheet flex items-center justify-center mono text-[11px] font-bold" aria-hidden>
            {loaded.title.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase() || "?"}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[10.5px] uppercase tracking-wide opacity-80">Now testing{busy ? " (loading new numbers…)" : ""}</span>
            <span className="block truncate">
              <span className="mono font-bold text-[14px]">{loaded.title}</span> <span className="text-[12px]">{loaded.detail}</span>
            </span>
          </span>
          <span className="ml-auto mono text-[10.5px] px-1.5 py-0.5 rounded border border-green/60 bg-green/10 text-green">LIVE</span>
        </div>
      )}
      {sim.id !== "solana_rwa" && (
        <p data-demo="wallet-explainer" className="text-[11.5px] text-ink-3 leading-snug -mt-0.5">
          <Icon name="lock" className="text-navy inline mr-1" />
          {sim.id === "solana_wallet"
            ? "Connect Wallet only reads your address and token balances, so the crash test uses what you really hold. It never asks you to sign or send anything."
            : "Connect Wallet only reads your address and tokens, so you can test swaps of what you actually hold. It never asks you to sign or send anything."}
        </p>
      )}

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
              aria-pressed={isPicked(sample.address)}
              className={`shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2 mono ${isPicked(sample.address) ? `${pickedRing} border-solid border-blue text-blue bg-note` : ""}`}
            >
              {isPicked(sample.address) ? "✓ " : ""}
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

        {(sim.id === "solana_preswap" || sim.id === "solana_lp") && (
          <button
            data-demo="browse-tokens-btn"
            onClick={() => {
              const next = !browseOpen;
              setBrowseOpen(next);
              if (next && browseHits.length === 0) void loadBrowse(browseKind);
            }}
            className={`shrink-0 whitespace-nowrap text-[11.5px] px-2 py-0.5 border rounded flex items-center gap-1 ${
              browseOpen ? "border-navy bg-note text-navy" : "border-navy/50 border-dashed text-navy hover:border-navy"
            }`}
          >
            <Icon name="magnifying-glass" />
            {browseOpen ? "Hide token list" : "Browse more tokens"}
          </button>
        )}

        <div className="flex-1 shrink-0 min-w-2" />

      </div>

      {heldTokens.length > 0 && sim.id === "solana_preswap" && (
        <div data-demo="held-tokens" className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-ink-3">In your wallet:</span>
          {heldTokens.slice(0, 8).map((h) => (
            <button
              key={h.mintAddress}
              onClick={() => {
                setAddressInput(h.mintAddress);
                void runLookup(h.mintAddress, h.valueUsd ?? undefined);
              }}
              title={`Test swapping your ${h.symbol} (about ${money(h.valueUsd ?? 0)})`}
              aria-pressed={isPicked(h.mintAddress)}
              className={`text-[11.5px] px-2 py-0.5 border border-green/50 bg-green/10 rounded mono hover:border-green ${isPicked(h.mintAddress) ? pickedRing : ""}`}
            >
              {isPicked(h.mintAddress) ? "✓ " : ""}
              {h.symbol} {h.valueUsd ? money(h.valueUsd) : ""}
            </button>
          ))}
        </div>
      )}

      {browseOpen && (
        <div data-demo="token-browser" className="border border-ink/25 rounded bg-paper/80 p-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["trending", "top"] as const).map((k) => (
              <button
                key={k}
                onClick={() => void loadBrowse(k)}
                className={`text-[11.5px] px-2 py-0.5 rounded border ${browseKind === k ? "border-navy bg-note text-navy" : "border-ink/30 text-ink-2 hover:border-ink"}`}
              >
                {k === "trending" ? "Trending now" : "Most traded today"}
              </button>
            ))}
            <input
              value={browseFilter}
              onChange={(e) => setBrowseFilter(e.target.value)}
              placeholder="Filter by name..."
              aria-label="Filter the token list"
              className="flex-1 min-w-[120px] mono text-[11.5px] bg-paper border border-ink/30 focus:border-ink rounded-[3px] px-2 py-0.5 outline-none"
            />
            <span className="text-[11px] text-ink-3">{browseBusy ? "loading..." : "Live from CoinGecko. Click one to check it."}</span>
          </div>
          <div className="max-h-[168px] overflow-y-auto flex flex-col">
            {browseHits
              .filter((h) => {
                const q = browseFilter.trim().toLowerCase();
                return !q || h.symbol.toLowerCase().includes(q) || h.name.toLowerCase().includes(q);
              })
              .map((hit) => {
                const targetAddr = sim.id === "solana_lp" && hit.poolAddress ? hit.poolAddress : hit.tokenAddress;
                return (
                  <button
                    key={`${hit.tokenAddress}:${hit.poolAddress}`}
                    onClick={() => {
                      setAddressInput(targetAddr);
                      void runLookup(targetAddr);
                    }}
                    aria-pressed={isPicked(targetAddr)}
                    className={`grid grid-cols-[minmax(0,1.3fr)_auto_auto_auto] gap-x-3 items-center text-left text-[11.5px] px-1.5 py-1 rounded hover:bg-note border-b border-dashed border-ink/10 last:border-0 ${isPicked(targetAddr) ? "bg-note outline outline-2 outline-blue" : ""}`}
                  >
                    <span className="truncate">
                      {isPicked(targetAddr) && <span className="text-blue font-bold">✓ </span>}
                      <span className="mono font-semibold text-navy">{hit.symbol}</span>{" "}
                      <span className="text-ink-3">{hit.name}</span>
                    </span>
                    <span className="mono text-ink-2 text-right">{priceText(hit.priceUsd)}</span>
                    <span className="mono text-ink-3 text-right" title="Money in the main trading pool">
                      pool {money(hit.reserveUsd)}
                    </span>
                    <span className="mono text-ink-3 text-right" title="Traded in the last 24 hours">
                      24h {money(hit.volume24hUsd ?? 0)}
                    </span>
                  </button>
                );
              })}
            {!browseBusy && browseHits.length === 0 && <p className="text-[11.5px] text-ink-3 px-1">No tokens to show right now.</p>}
          </div>
        </div>
      )}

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
                aria-pressed={isPicked(targetAddr)}
                className={`text-[11.5px] px-2 py-1 border border-navy/40 bg-note/70 hover:bg-note rounded flex items-center gap-1.5 mono ${isPicked(targetAddr) ? pickedRing : ""}`}
              >
                {isPicked(targetAddr) && <span className="text-blue font-bold">✓</span>}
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
