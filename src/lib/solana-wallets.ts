/**
 * Read-only Solana wallet connection with no extra packages.
 *
 * Modern wallets (Phantom, Solflare, Backpack, Brave, MetaMask's Solana support and others) announce
 * themselves through the Wallet Standard events. Older ones only set window.solana / window.solflare.
 * We look for both, connect to the one the person picks, and only ever read the public address:
 * nothing here signs or sends anything.
 */

type Unsubscribe = () => void;

interface StandardAccount {
  address: string;
}

interface StandardWallet {
  name: string;
  icon?: string;
  chains?: readonly string[];
  accounts?: readonly StandardAccount[];
  features: Record<string, unknown>;
}

interface LegacyProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  isBraveWallet?: boolean;
  publicKey?: { toString(): string } | null;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<unknown>;
  disconnect?: () => Promise<void>;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  off?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
}

export interface WalletOption {
  id: string;
  name: string;
  icon?: string;
  connect: () => Promise<string>;
  disconnect: () => Promise<void>;
}

const registered: StandardWallet[] = [];
let listening = false;

function addWallets(...wallets: StandardWallet[]): Unsubscribe {
  for (const w of wallets) {
    if (w && typeof w === "object" && !registered.includes(w)) registered.push(w);
  }
  return () => undefined;
}

/** Start listening for Wallet Standard wallets. Safe to call many times. */
export function startWalletDiscovery(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const api = Object.freeze({ register: addWallets });
  window.addEventListener("wallet-standard:register-wallet", ((event: CustomEvent) => {
    try {
      const callback = event.detail as unknown;
      if (typeof callback === "function") (callback as (a: typeof api) => void)(api);
    } catch {
      /* a broken wallet should not stop the others */
    }
  }) as EventListener);
  try {
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
  } catch {
    /* very old browsers */
  }
}

const isSolanaStandard = (w: StandardWallet) =>
  Boolean(w.features?.["standard:connect"]) && (w.chains ?? []).some((c) => String(c).startsWith("solana:"));

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const CONNECT_TIMEOUT_MS = 90_000;
const NO_ANSWER = "The wallet did not answer. Finish or close its popup, then press Connect Wallet again.";

function standardOption(w: StandardWallet): WalletOption {
  return {
    id: `std:${w.name}`,
    name: w.name,
    icon: typeof w.icon === "string" && w.icon.startsWith("data:image/") ? w.icon : undefined,
    connect: async () => {
      const feature = w.features["standard:connect"] as { connect: () => Promise<{ accounts?: readonly StandardAccount[] }> };
      const result = await withTimeout(feature.connect(), CONNECT_TIMEOUT_MS, NO_ANSWER);
      const address = result?.accounts?.[0]?.address ?? w.accounts?.[0]?.address;
      if (!address) {
        throw new Error(`${w.name} opened but did not share an address. Unlock it, make sure it has a Solana account, and try again.`);
      }
      return String(address);
    },
    disconnect: async () => {
      const feature = w.features["standard:disconnect"] as { disconnect?: () => Promise<void> } | undefined;
      await feature?.disconnect?.().catch(() => undefined);
    },
  };
}

/** Some old providers resolve connect() before publicKey is set, or only fire a "connect" event. */
function waitForKey(p: LegacyProvider, ms: number): Promise<string | null> {
  return new Promise((resolve) => {
    const now = p.publicKey?.toString();
    if (now) return resolve(now);
    let done = false;
    const finish = (key: string | null) => {
      if (done) return;
      done = true;
      clearInterval(poll);
      clearTimeout(timer);
      (p.off ?? p.removeListener)?.call(p, "connect", onConnect);
      resolve(key);
    };
    const onConnect = (...args: unknown[]) => {
      const fromEvent = args[0] && typeof (args[0] as { toString?: unknown }).toString === "function" ? String(args[0]) : "";
      finish(p.publicKey?.toString() || (fromEvent && fromEvent !== "[object Object]" ? fromEvent : null));
    };
    p.on?.("connect", onConnect);
    const poll = setInterval(() => {
      const key = p.publicKey?.toString();
      if (key) finish(key);
    }, 200);
    const timer = setTimeout(() => finish(null), ms);
  });
}

function legacyOption(name: string, p: LegacyProvider): WalletOption {
  return {
    id: `legacy:${name}`,
    name,
    connect: async () => {
      const result = (await withTimeout(p.connect(), CONNECT_TIMEOUT_MS, NO_ANSWER)) as { publicKey?: { toString(): string } } | null;
      const direct = result && typeof result === "object" ? result.publicKey?.toString() : undefined;
      const key = direct || (await waitForKey(p, 5000));
      if (!key) {
        throw new Error(`${name} opened but did not share an address. Unlock it, make sure it has a Solana account, and try again.`);
      }
      return key;
    },
    disconnect: async () => {
      await p.disconnect?.().catch(() => undefined);
    },
  };
}

/** Every Solana wallet this browser offers, without duplicates. A wallet's own window object (window.phantom.solana and the like) comes first, because that is the path that reliably opens its popup. */
export function listWallets(): WalletOption[] {
  if (typeof window === "undefined") return [];
  startWalletDiscovery();
  const options: WalletOption[] = [];
  const seen = new Set<string>();
  const win = window as unknown as {
    phantom?: { solana?: LegacyProvider };
    solflare?: LegacyProvider;
    backpack?: { solana?: LegacyProvider } & LegacyProvider;
    solana?: LegacyProvider;
  };
  const legacy: Array<[string, LegacyProvider | undefined]> = [
    ["Phantom", win.phantom?.solana],
    ["Solflare", win.solflare],
    ["Backpack", win.backpack?.solana ?? (win.backpack?.connect ? win.backpack : undefined)],
  ];
  const generic = win.solana;
  if (generic && ![win.phantom?.solana, win.solflare, win.backpack?.solana].includes(generic)) {
    const label = generic.isPhantom ? "Phantom" : generic.isSolflare ? "Solflare" : generic.isBraveWallet ? "Brave Wallet" : generic.isBackpack ? "Backpack" : "Browser wallet";
    legacy.push([label, generic]);
  }
  for (const [name, provider] of legacy) {
    if (!provider || typeof provider.connect !== "function") continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(legacyOption(name, provider));
  }
  // Wallets that only speak the Wallet Standard come after, so Phantom keeps the direct path that opens its popup.
  for (const w of registered.filter(isSolanaStandard)) {
    const key = w.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(standardOption(w));
  }
  return options;
}

/** Turn whatever a wallet threw into one plain sentence. */
export function walletErrorText(error: unknown, walletName: string): string {
  const e = error as { code?: number; message?: string; name?: string } | undefined;
  const msg = String(e?.message ?? "");
  if (e?.code === 4001 || /reject|denied|cancel|declin|closed/i.test(msg)) {
    return `${walletName} said no to connecting. Press Connect Wallet to try again, or paste an address instead.`;
  }
  if (e?.code === -32002 || /already pending|pending request/i.test(msg)) {
    return `${walletName} already has a connection request open. Open the wallet extension, answer it, and try again.`;
  }
  if (/disconnected port|service worker|receiving end does not exist|extension context invalidated/i.test(msg)) {
    return `${walletName} lost touch with its own extension. Reload this page, or turn the extension off and on, then press Connect Wallet again.`;
  }
  if (/lock/i.test(msg)) return `${walletName} is locked. Unlock it and press Connect Wallet again.`;
  if (msg && msg.length < 220) return msg.endsWith(".") ? msg : `${msg}.`;
  return `${walletName} could not connect. Unlock it, check it has a Solana account, and try again, or paste an address instead.`;
}

const STORE_KEY = "whatif.wallet";

export function rememberWallet(address: string | null): void {
  try {
    if (address) sessionStorage.setItem(STORE_KEY, address);
    else sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* private mode */
  }
}

export function rememberedWallet(): string | null {
  try {
    const v = sessionStorage.getItem(STORE_KEY);
    return v && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}
