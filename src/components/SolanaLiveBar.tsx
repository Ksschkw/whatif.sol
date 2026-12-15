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

const SAMPLE_TOKENS = [
  { label: "SOL", address: "So11111111111111111111111111111111111111112" },
  { label: "JUP", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "BONK", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { label: "PYUSD", address: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo" },
];

const SAMPLE_WALLET = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";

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
  const [badges, setBadges] = useState<Array<{ label: string; tone: "green" | "amber" | "red" | "neutral" }>>([]);
  const [rwaItems, setRwaItems] = useState<NonNullable<RwaResponse["items"]>>([]);
  const [copiedBlink, setCopiedBlink] = useState(false);

  const connectWallet = async () => {
    setErrorNote(null);
    const provider = window.solana ?? window.solflare;
    if (!provider) {
      setErrorNote("No browser Solana wallet extension detected. Paste any Solana address below to inspect it directly.");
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

  const loadRwaMarkets = useCallback(async () => {
    setBusy(true);
    setErrorNote(null);
    try {
      const resp = (await fetch("/api/solana/rwa-markets").then((res) => res.json())) as RwaResponse;
      if (resp.error) {
        setErrorNote(`${resp.error} ${resp.nextStep ?? ""}`.trim());
        return;
      }
      const list = resp.items ?? [];
      setRwaItems(list);
      setTierLabel(resp.sourceTier ?? null);
      if (list.length > 0) {
        setStatusNote(`Loaded ${list.length} live Real World Assets from CoinGecko. Click any ticker to test its move.`);
      } else {
        setStatusNote("Live RWA feed returned zero items right now; adjust the RWA sliders directly below.");
      }
    } catch {
      setErrorNote("Could not reach the RWA comparison service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  const runLookup = useCallback(
    async (overrideAddress?: string) => {
      const target = (overrideAddress ?? addressInput).trim();
      if (sim.id === "solana_rwa") {
        await loadRwaMarkets();
        return;
      }
      if (!target) {
        setErrorNote(
          sim.id === "solana_wallet"
            ? "Connect your Solana wallet or paste a wallet address first."
            : "Paste a Solana token or pool address first.",
        );
        return;
      }

      setBusy(true);
      setErrorNote(null);
      setBadges([]);
      try {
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
          onApplyLiveParams(item.workbenchParams);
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
          onApplyLiveParams(item.workbenchParams);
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
          onApplyLiveParams(item.workbenchParams);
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
    [addressInput, dials.days, dials.depositUsd, dials.priceMovePct, dials.tradeUsd, loadRwaMarkets, onApplyLiveParams, sim.id],
  );

  const copyBlinkUrl = async () => {
    const token = addressInput.trim() || SAMPLE_TOKENS[0].address;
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

  const toneStyle = (tone: "green" | "amber" | "red" | "neutral") => {
    if (tone === "green") return "border-green/50 bg-green/10 text-green";
    if (tone === "amber") return "border-amber/60 bg-amber/10 text-amber";
    if (tone === "red") return "border-red/60 bg-red/10 text-red";
    return "border-ink/30 bg-note/70 text-ink-2";
  };

  return (
    <div className="mx-2 sm:mx-3 mt-2 sheet ink-box-soft px-3 py-2 flex flex-col gap-1.5 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="hand text-[14px] text-navy flex items-center gap-1.5 shrink-0">
          <Icon name="wallet" />
          Live Solana &amp; CoinGecko Feed
        </span>

        {sim.id !== "solana_rwa" && (
          <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
            <input
              value={addressInput}
              onChange={(event) => setAddressInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void runLookup();
              }}
              placeholder={
                sim.id === "solana_wallet"
                  ? "Paste Solana wallet address or connect Phantom..."
                  : "Paste Solana token mint or pool address..."
              }
              className="flex-1 min-w-0 mono text-[12px] bg-paper border border-ink/35 focus:border-ink rounded-[3px] px-2 py-1 outline-none"
              aria-label="Solana address"
            />
            <button
              onClick={() => void runLookup()}
              disabled={busy}
              className="btn-ink px-2.5 py-1 text-[12.5px] shrink-0 disabled:opacity-50"
            >
              {busy ? "Loading..." : "Load live"}
            </button>
          </div>
        )}

        {sim.id === "solana_rwa" && (
          <button
            onClick={() => void loadRwaMarkets()}
            disabled={busy}
            className="btn-ink px-2.5 py-1 text-[12.5px] shrink-0 disabled:opacity-50"
          >
            {busy ? "Fetching RWAs..." : "Load CoinGecko RWAs"}
          </button>
        )}

        <button
          onClick={() => void connectWallet()}
          className="border border-dashed border-ink/45 hover:border-ink rounded px-2 py-1 text-[12px] flex items-center gap-1.5 shrink-0"
          title="Connect Phantom or Solflare browser wallet"
        >
          <Icon name="lock" className="text-navy" />
          {walletAddress ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}` : "Connect Wallet"}
        </button>

        {sim.id === "solana_preswap" && (
          <button
            onClick={() => void copyBlinkUrl()}
            className="border border-dashed border-navy/50 hover:border-navy rounded px-2 py-1 text-[12px] text-navy shrink-0"
            title="Copy shareable Solana Action Blink URL"
          >
            {copiedBlink ? "Copied Blink" : "Copy Blink URL"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {sim.id === "solana_wallet" ? (
          <button
            onClick={() => {
              setAddressInput(SAMPLE_WALLET);
              void runLookup(SAMPLE_WALLET);
            }}
            className="text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2"
          >
            Try sample wallet
          </button>
        ) : sim.id !== "solana_rwa" ? (
          SAMPLE_TOKENS.map((sample) => (
            <button
              key={sample.address}
              onClick={() => {
                setAddressInput(sample.address);
                void runLookup(sample.address);
              }}
              className="text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2 mono"
            >
              {sample.label}
            </button>
          ))
        ) : (
          rwaItems.slice(0, 5).map((rwa) => (
            <button
              key={rwa.id}
              onClick={() => {
                onApplyLiveParams({
                  mode: "rwa",
                  rwaMovePct: Math.max(-30, Math.min(50, Math.round(rwa.priceChange24hPct))),
                });
                setStatusNote(`${rwa.name} (${rwa.symbol}): $${rwa.priceUsd.toLocaleString()} (${rwa.priceChange24hPct >= 0 ? "+" : ""}${rwa.priceChange24hPct.toFixed(2)}% 24h).`);
              }}
              className="text-[11.5px] px-2 py-0.5 border border-dashed border-ink/35 rounded hover:border-ink text-ink-2 mono"
            >
              {rwa.symbol} ${rwa.priceUsd.toFixed(2)}
            </button>
          ))
        )}

        <div className="flex-1" />

        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="text-[11px] text-ink-3 hover:text-ink underline decoration-dotted"
        >
          Powered by CoinGecko API{tierLabel === "public_fallback" ? " (public feed)" : ""}
        </a>
      </div>

      {badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span key={badge.label} className={`mono text-[11px] px-1.5 py-0.5 rounded border ${toneStyle(badge.tone)}`}>
              {badge.label}
            </span>
          ))}
        </div>
      )}

      {statusNote && <p className="text-[12px] text-ink-2 leading-snug">{statusNote}</p>}
      {errorNote && <p className="text-[12px] text-red leading-snug">{errorNote}</p>}
    </div>
  );
}
