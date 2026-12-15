"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CATEGORIES, SIMS } from "@/lib/sims";
import { BenchIcon, Gear, KnifeSwitch, SketchDefs, Walrus } from "./Doodles";
import EmailSignup from "./EmailSignup";
import Icon from "./Icon";
import { LoginCard } from "./Login";
import type { UiIconName } from "./ui-icons";

/**
 * The public landing page for WhatIf.sol (Consumer Apps track):
 * Solana pre-swap checks, LP reality checks, wallet shock tests, Pay-Any-Token/RWAs, and Walrus Memory.
 */

const ORIGINAL_X_HANDLE = "therealgunroar";
const AUTHOR_HANDLE = "Ksschkw";
const GITHUB_URL = "https://github.com/Ksschkw/whatif.sol";

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // the margin doodles (gears, pendulum, spring) turn with the page: scroll position goes out as CSS variables
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const sy = window.scrollY;
      el.style.setProperty("--sy", String(Math.round(sy)));
      el.style.setProperty("--swing", `${(Math.sin(sy / 110) * 26).toFixed(2)}deg`);
      el.style.setProperty("--bounce", (1 + Math.sin(sy / 70) * 0.28).toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // "fall into place": anything with .fall / .draw-in animates once when it scrolls into view
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.dataset.anim = "on";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 },
    );
    el.querySelectorAll(".fall, .draw-in").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  const cta = signedIn
    ? { href: "/", label: "Notebook", fullLabel: "Back to my notebook" }
    : { href: "/?sandbox=1", label: "Try Live", fullLabel: "Try Live (No Sign-Up)" };

  return (
    <div ref={root} className="graph-paper min-h-dvh overflow-x-clip">
      <SketchDefs />
      {/* top bar: stays single-line without clipping or overlapping on 390px phones */}
      <header className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center gap-2 sm:gap-3">
        <a href={signedIn ? "/" : "#top"} className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <img src="/brand/whatif-logo.jpg" alt="WhatIf.sol" className="w-7 h-7 sm:w-8 sm:h-8 rounded-[4px] border border-ink/30 shrink-0" />
          <span className="hand text-[20px] sm:text-2xl leading-none">WhatIf.sol</span>
        </a>
        <nav className="hidden md:flex items-center gap-5 ml-6 hand text-[15px] text-ink-2">
          <a href="#walrus" className="hover:text-ink">Walrus Memory</a>
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#uses" className="hover:text-ink">Solana benches</a>
        </nav>
        <div className="flex-1 min-w-0" />
        <Link
          href="/?demo=1"
          className="btn-ink px-2.5 sm:px-3 py-1 text-[13px] sm:text-[14px] bg-note text-navy flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Icon name="bolt" className="text-red" />
          <span className="sm:hidden">Demo</span>
          <span className="hidden sm:inline">Watch 2:30 Demo</span>
        </Link>
        <Link href={cta.href} className="btn-ink px-2.5 sm:px-3 py-1 text-[13px] sm:text-[15px] whitespace-nowrap shrink-0">
          <span className="sm:hidden">{cta.label} →</span>
          <span className="hidden sm:inline">{cta.fullLabel} →</span>
        </Link>
      </header>

      {/* hero */}
      <section id="top" className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-12 pb-10 grid md:grid-cols-2 gap-8 md:gap-10 items-center">
        <div className="min-w-0">
          <div className="fall hand text-navy text-[15px] sm:text-[17px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5" style={v(0)}>
            <Walrus size={26} className="wobble shrink-0" />
            <span>Solana what-if workbench powered by</span>
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline decoration-dotted">
              CoinGecko API
            </a>
          </div>
          <h1 className="fall hand text-[36px] sm:text-[54px] leading-[1.06] mt-3" style={v(80)}>
            Test Solana swaps, LPs &amp; wallets on a workbench that <span className="text-navy underline decoration-wavy decoration-2 underline-offset-8">remembers you</span>.
          </h1>
          <p className="fall text-[16px] sm:text-[17px] text-ink-2 mt-5 max-w-[34rem]" style={v(160)}>
            Search any Solana token by name, connect your wallet, or ask a question in plain English. WhatIf.sol pulls live CoinGecko &amp; Solana RPC figures, runs a deterministic visual test, and remembers your rules.
          </p>
          <div className="fall flex flex-wrap gap-2.5 sm:gap-3 mt-6 sm:mt-7" style={v(240)}>
            <Link href={cta.href} className="btn-ink px-4 sm:px-5 py-2 text-[16px] sm:text-[18px] bg-note">
              {cta.fullLabel} →
            </Link>
            <Link
              href="/?demo=1"
              className="btn-ink px-4 py-2 text-[16px] sm:text-[17px] flex items-center gap-2"
            >
              <Icon name="bolt" className="text-red" /> Watch 2:30 Demo
            </Link>
            <a href="#start" className="hand text-[16px] sm:text-[17px] px-2 py-2 underline decoration-dotted underline-offset-4 flex items-center gap-1.5">
              Sign in for memory <Icon name="arrow-down" />
            </a>
          </div>
          <p className="fall text-[13px] text-ink-3 mt-4" style={v(300)}>
            Free. Zero sign-up required to test Solana tokens, Blinks, LP math &amp; wallets.
          </p>
        </div>
        <HeroMock />
      </section>

      {/* everything the arrow runs through */}
      <div ref={wrap} className="relative">
        <ScrollArrow wrap={wrap} />
        <MarginDoodles />

        {/* 1. Walrus */}
        <Row id="walrus" side="left" visual={<WalrusDiagram />}>
          <Mark />
          <Kicker icon="database">Memory that follows you</Kicker>
          <H2>
            Your notes live on <span className="text-navy">Walrus</span>
          </H2>
          <P>
            Most wallets and DEX dashboards dump raw jargon on you and forget you the second you close the tab. WhatIf.sol saves your personal safety limits to{" "}
            <b>Walrus Memory</b>: minimum liquidity, authority rules, best LP settings, and tokens that failed your checks.
          </P>
          <P>
            The memories are stored on Walrus under your own namespace. Sign in on your phone or laptop and WhatIf.sol still enforces your rules. Want them under your own key? Bring your own Walrus Memory account.
          </P>
        </Row>

        {/* 2. How it works */}
        <section id="how" className="relative max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 py-14 sm:py-20">
          <div className="max-w-[30rem]">
            <Mark />
            <Kicker icon="list-check">How it works</Kicker>
            <H2>Four steps, plain words</H2>
          </div>
          <Steps />
        </section>

        {/* 3. Watch it break (sticky: the bridges load up as you scroll) */}
        <BreakSection />

        {/* 3. Graphs */}
        <Row id="see" side="right" visual={<Graphs />}>
          <Mark />
          <Kicker icon="chart-line">Zero-hallucination math</Kicker>
          <H2>Watch slippage, LP fees &amp; shocks play out</H2>
          <P>
            The AI never guesses financial numbers. Every bench runs deterministic JavaScript math fed by live CoinGecko pools, 30-day OHLCV candles, fiat FX rates, and direct Solana RPC account state.
          </P>
          <P>When a swap or LP fails your check, WhatIf.sol explains why in everyday English -- and lets you copy a shareable Solana Blink.</P>
        </Row>

        {/* 4. Memory on vs off */}
        <Row id="compare" side="left" visual={<Compare />}>
          <Mark />
          <Kicker icon="power-off">The memory switch</Kicker>
          <H2>Flip it off and it&rsquo;s a stranger again</H2>
          <P>
            There&rsquo;s a switch at the top of the app. With Walrus Memory off, WhatIf.sol asks your risk limits all over again. Turn
            it on and it starts with your liquidity floor and past lessons already loaded.
          </P>
          <P>Same bot, same live CoinGecko feed. The only difference is the memory.</P>
        </Row>

        {/* 5. Use cases */}
        <section id="uses" className="relative pt-14 sm:pt-20 pb-10 sm:pb-14">
          <div className="max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6">
            <div className="max-w-[34rem]">
              <Mark />
              <Kicker icon="lightbulb">Solana &amp; everyday benches</Kicker>
              <H2>Built for everyday Solana decisions</H2>
              <P>
                Start on our 4 live Solana Consumer benches (Pre-Swap Safety Check, LP vs Holding, Wallet Crash &amp; Digest, Pay Any Token &amp; RWAs), plus {SIMS.length - 4} classic what-if simulations.
              </P>
            </div>
          </div>
          <BenchMarquee />
          <div className="max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 mt-6 flex flex-wrap gap-2">
            {CATEGORIES.map((c, i) => (
              <span key={c.id} className="fall flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-ink/30 bg-sheet text-[13px] text-ink-2" style={v(i * 80, i % 2 ? 4 : -4)}>
                <Icon name={c.icon} className="text-navy" /> {c.label}
                <span className="mono text-[10.5px] text-ink-3">{SIMS.filter((s) => s.category === c.id).length}</span>
              </span>
            ))}
          </div>
        </section>

        {/* 6. AI-built benches */}
        <Row id="invent" side="right" visual={<SpriteBox />}>
          <Mark />
          <Kicker icon="wand-magic-sparkles">Custom simulations &amp; characters</Kicker>
          <H2>Describe any crypto or life what-if</H2>
          <P>
            Want to test &ldquo;Solana staking vs Raydium LP&rdquo; or &ldquo;how much USDC to hold for airdrop taxes&rdquo;? Describe it in plain words. The AI writes a sandboxed simulation with dials, smoke-tests it in Node VM, and opens it for you.
          </P>
          <P>
            Combined with hand-inked illustrations and ~900 sketch sprites, complex DeFi checks read like a clean notebook page.
          </P>
        </Row>

        {/* 7. Start */}
        <section id="start" className="relative max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 pt-14 sm:pt-20 pb-16">
          <div className="max-w-[30rem]">
            <Mark />
            <Kicker icon="hand-pointer">Try it</Kicker>
            <H2>Open your notebook</H2>
            <P>Pick a username and a passcode. That&rsquo;s your account. Use the same ones on any device and your memory comes with you.</P>
          </div>
          <div className="grid md:grid-cols-2 gap-6 mt-8 max-w-4xl mx-auto items-start">
            <div className="fall" style={v(0, -2)}>
              {signedIn ? (
                <div className="sheet ink-box p-6 flex flex-col gap-3">
                  <h3 className="hand text-2xl">You&rsquo;re signed in</h3>
                  <Link href="/" className="btn-ink py-2 text-lg text-center">
                    Back to my notebook →
                  </Link>
                </div>
              ) : (
                <LoginCard />
              )}
            </div>
            <div className="fall flex flex-col gap-4" style={v(150, 2)}>
              <div className="sheet ink-box p-5">
                <h3 className="hand text-xl mb-2">Get updates</h3>
                <EmailSignup source="landing" />
              </div>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="sheet ink-box-soft p-4 flex items-center gap-3 hover:bg-note group">
                <span className="w-10 h-10 rounded-full bg-ink text-sheet flex items-center justify-center shrink-0">
                  <Icon name="github" size={18} />
                </span>
                <span>
                  <span className="block text-[12px] text-ink-3">Solana Consumer Edition by {AUTHOR_HANDLE} (fork of @{ORIGINAL_X_HANDLE}/playbook)</span>
                  <span className="hand text-[18px] group-hover:underline">github.com/Ksschkw/whatif.sol</span>
                </span>
              </a>
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t border-dashed border-ink/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-ink-3 items-center">
          <span className="flex items-center gap-2">
            <Walrus size={22} /> WhatIf.sol -- built on Playbook (Walrus Session 8) for CoinGecko Long Tail Hackathon
          </span>
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline hover:text-ink">
            Powered by CoinGecko API
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-ink">
            <Icon name="github" /> Ksschkw/whatif.sol
          </a>
          <span>
            Icons:{" "}
            <a href="https://fontawesome.com" target="_blank" rel="noreferrer" className="underline">
              Font Awesome Free
            </a>{" "}
            (CC BY 4.0)
          </span>
        </div>
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ content

const STEPS: { icon: UiIconName; title: string; body: string; red?: boolean }[] = [
  { icon: "magnifying-glass", title: "Search any token or wallet", body: "Type \"jup\" or \"bonk\", paste a mint address, or connect Phantom -- no raw explorer tabs." },
  { icon: "sliders", title: "Live CoinGecko & Solana data", body: "WhatIf.sol pulls pool depth, 30d OHLCV, holder share, and mint/freeze authority straight onto the dials." },
  { icon: "power-off", title: "Press the big red button", body: "Watch the deterministic simulation run. Pass or fail, you get plain-English reasons and a shareable Blink.", red: true },
  { icon: "brain", title: "It remembers your limits", body: "Your safety rules (like min $50k liquidity) live on Walrus Memory so every future check starts with them." },
];

/** The question each bench answers, for the drifting bench marquee. */
const QUESTIONS: Record<string, string> = {
  solana_preswap: "Is this Solana token safe for a $250 swap, or is it a rug trap?",
  solana_lp: "If SOL drops 35%, does my Raydium LP still beat just holding?",
  solana_wallet: "What happens to my real Phantom wallet if SOL drops 40%?",
  solana_rwa: "Can I pay a EUR 120 bill with a long-tail token, or hedge with tokenized stocks?",
  truss: "Which popsicle-stick truss holds the most for the fewest sticks?",
  shelf: "Will this plank sag under my books?",
  pulley: "How many ropes to lift a 120 kg engine?",
  eggdrop: "Parachute or padding: what saves the egg?",
  rocket: "How much water and pressure to reach 40 m?",
  projectile: "Best launch angle, air drag, a pendulum on Mars.",
  braking: "Could you stop in time on a wet road at 80?",
  roadtrip: "Lagos to Abuja: how many fuel stops?",
  solar: "Will the battery last the night?",
  rainwater: "How big a tank so we never run dry?",
  generator: "What will the gen cost me in fuel each week?",
  cooling: "Is a 1 HP AC enough for this room?",
  powerbill: "Which appliance is eating my prepaid units?",
  savings: "Will ₦60,000 a month beat 25% inflation?",
  loan: "Flat rate or reducing: what does it really cost?",
  business: "When does my food stall pay for itself?",
  queue: "How many cashiers so nobody waits 3 minutes?",
  outbreak: "Do the hospital beds run out?",
  evacuation: "Can 500 people get out in 2.5 minutes?",
};

// ------------------------------------------------------------------ layout bits

const v = (delayMs: number, tilt = -5) => ({ "--d": `${delayMs}ms`, "--tilt": `${tilt}deg` }) as CSSProperties;

function Kicker({ icon, children }: { icon: UiIconName; children: ReactNode }) {
  return (
    <p className="fall hand text-[15px] text-navy uppercase tracking-wider inline-flex items-center gap-2" style={v(0, 0)}>
      <Icon name={icon} /> {children}
    </p>
  );
}

/** Where the scroll arrow passes through this section (a dot on the line). */
function Mark() {
  return <div data-node="" className="h-8" aria-hidden />;
}

function H2({ children }: { children: ReactNode }) {
  return (
    <h2 className="fall hand text-[30px] sm:text-[38px] leading-tight mt-2" style={v(60, -2)}>
      {children}
    </h2>
  );
}

function P({ children }: { children: ReactNode }) {
  return (
    <p className="fall text-[16px] sm:text-[17px] text-ink-2 mt-4 leading-relaxed" style={v(120, 0)}>
      {children}
    </p>
  );
}

/** A text column and a visual column, with an empty gutter in the middle for the arrow (desktop). */
function Row({ id, side, visual, children }: { id: string; side: "left" | "right"; visual: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="relative max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 py-14 sm:py-20 grid md:grid-cols-[1fr_88px_1fr] gap-y-8 items-center">
      <div className={side === "left" ? "md:col-start-1 md:row-start-1" : "md:col-start-3 md:row-start-1"}>{children}</div>
      <div className={side === "left" ? "md:col-start-3 md:row-start-1" : "md:col-start-1 md:row-start-1"}>{visual}</div>
    </section>
  );
}

// ------------------------------------------------------------------ the scroll arrow

type Pt = { x: number; y: number };

/**
 * A dotted line that runs through every section marker (elements with data-node). It draws itself down to just
 * below the middle of the screen as you scroll, retracts when you scroll back up, and its arrowhead turns to
 * point the way you're going.
 */
function ScrollArrow({ wrap }: { wrap: React.RefObject<HTMLDivElement | null> }) {
  const [geo, setGeo] = useState<{ w: number; h: number; d: string; nodes: Pt[] } | null>(null);
  const track = useRef<SVGPathElement>(null);
  const reveal = useRef<SVGPathElement>(null);
  const head = useRef<SVGGElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  // layout: measure the section markers and draw a gently swaying path through them
  // (a passive effect: the wrapper's ref is attached only after this child's layout effects would run)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const build = () => {
      const box = el.getBoundingClientRect();
      const w = el.clientWidth, h = el.scrollHeight;
      const md = window.innerWidth >= 768;
      const cx = md ? w / 2 : 22;
      const sway = md ? 18 : 0;
      const marks = [...el.querySelectorAll<HTMLElement>("[data-node]")];
      const nodes: Pt[] = marks.map((m, i) => {
        const r = m.getBoundingClientRect();
        return { x: cx + (i % 2 ? sway : -sway), y: r.top - box.top + Math.min(26, r.height / 2) };
      });
      if (!nodes.length) return;
      const pts = [{ x: cx, y: 0 }, ...nodes];
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dy = b.y - a.y;
        const bulge = md ? (i % 2 ? 1 : -1) * 34 : 0;
        d += ` C ${a.x + bulge} ${a.y + dy * 0.45} ${b.x + bulge} ${b.y - dy * 0.45} ${b.x} ${b.y}`;
      }
      setGeo({ w, h, d, nodes });
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(el);
    window.addEventListener("resize", build);
    const t = setTimeout(build, 1200); // fonts settle
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", build);
      clearTimeout(t);
    };
  }, [wrap]);

  // scroll: grow / shrink the revealed part and move the arrowhead
  useEffect(() => {
    const path = track.current, el = wrap.current;
    if (!geo || !path || !el) return;
    const total = path.getTotalLength();
    const N = 240;
    const samples = Array.from({ length: N + 1 }, (_, i) => {
      const l = (total * i) / N;
      return { l, y: path.getPointAtLength(l).y };
    });
    reveal.current?.setAttribute("stroke-dasharray", `${total} ${total}`);
    let lastY = window.scrollY, up = false, frame = 0;
    const update = () => {
      frame = 0;
      const sy = window.scrollY;
      if (Math.abs(sy - lastY) > 2) up = sy < lastY;
      lastY = sy;
      const tip = sy + window.innerHeight * 0.62 - (el.getBoundingClientRect().top + sy);
      let L = 0;
      if (tip >= samples[N].y) L = total;
      else if (tip > 0) {
        let i = 1;
        while (i < N && samples[i].y < tip) i++;
        const a = samples[i - 1], b = samples[i];
        L = a.l + ((tip - a.y) / Math.max(1e-6, b.y - a.y)) * (b.l - a.l);
      }
      reveal.current?.setAttribute("stroke-dashoffset", String(total - L));
      const p = path.getPointAtLength(L), q = path.getPointAtLength(Math.max(0, L - 3));
      const ang = (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI - 90 + (up ? 180 : 0);
      head.current?.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${L < 4 ? (up ? 180 : 0) : ang})`);
      head.current?.setAttribute("opacity", L > 2 && L < total - 2 ? "1" : "0");
      geo.nodes.forEach((n, i) => dots.current[i]?.classList.toggle("is-lit", n.y <= tip));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [geo, wrap]);

  if (!geo) return null;
  return (
    <svg className="absolute top-0 left-0 pointer-events-none text-ink" width={geo.w} height={geo.h} aria-hidden>
      <defs>
        <mask id="pb-arrow-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={geo.w} height={geo.h}>
          <path ref={reveal} d={geo.d} stroke="white" strokeWidth="16" fill="none" />
        </mask>
      </defs>
      {/* the route ahead, faint */}
      <path d={geo.d} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.5 11" />
      {/* the part you've scrolled past, inked */}
      <path ref={track} d={geo.d} fill="none" stroke="var(--navy)" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.5 11" mask="url(#pb-arrow-mask)" />
      {geo.nodes.map((n, i) => (
        <circle
          key={i}
          ref={(c) => {
            dots.current[i] = c;
          }}
          cx={n.x}
          cy={n.y}
          r="7"
          className="pb-node"
          strokeWidth="2"
        />
      ))}
      <g ref={head} opacity="0" filter="url(#pb-wobble)">
        <path d="M -10 -13 L 0 1 L 10 -13" fill="none" stroke="var(--navy)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------ visuals

/** The hero's bench mock. Scrolling runs a live Pre-Swap Safety Check. */
function HeroMock() {
  const [ref, p] = useScrub<HTMLDivElement>("lead");
  const slip = seg(p, 0.12, 0.85) * 0.12;
  const pressed = p > 0.04;
  const done = p >= 0.85;
  return (
    <div ref={ref} className="relative">
      <div className="fall sheet ink-box p-4 sm:p-5 rotate-[0.6deg]" style={v(150, 6)}>
        <div className="flex items-center justify-between border-b border-dashed border-ink/30 pb-2 mb-3">
          <span className="hand text-[15px] flex items-center gap-2">
            <Icon name="magnifying-glass" className="text-navy" /> Pre-Swap Safety Check
          </span>
          <span className="flex items-center gap-1.5 mono text-[10px] text-green">
            <Walrus size={18} className="text-navy" /> MEMORY ON
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <div className="fall self-end max-w-[92%] sm:max-w-[85%] bg-note border border-ink/25 shadow-[2px_2px_0_var(--shadow)] px-3 py-1.5 text-[13.5px] sm:text-[14px]" style={v(450, 1)}>
            Is JUP safe for a $250 swap right now?
          </div>
          <div className="fall self-start max-w-full text-[13.5px] sm:text-[14px] leading-relaxed" style={v(700, 0)}>
            <span className="stamp text-[10.5px] text-blue mr-2 mb-1 inline-block align-middle">RECALLED 3</span>
            <span>Your rule requires at least $50k liquidity and revoked freeze authority. JUP has $450k pool depth, both authorities revoked, and ~0.11% slippage.</span>
          </div>
        </div>
        <div className="fall mt-3 ink-box-soft bg-sheet-2 p-2.5 flex items-center gap-3" style={v(950, 4)}>
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] mono">
              <span className="text-navy">JUP / USDC ($450k liq)</span>
              <span className={done ? "text-green" : "text-ink-2"}>{slip.toFixed(2)}% slip</span>
            </div>
            <div className="flex flex-wrap gap-1">
              <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-green/50 bg-green/10 text-green">Mint revoked</span>
              <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-green/50 bg-green/10 text-green">Freeze revoked</span>
            </div>
            <span className="text-[10.5px] text-ink-3">Powered by CoinGecko API + Solana RPC</span>
          </div>
          <div className="flex flex-col items-center gap-1 shrink-0">
            <span
              className={`w-11 h-11 rounded-full bg-red border-[2.5px] border-ink motion-safe:transition-all duration-150 ${
                pressed ? "translate-y-[3px] shadow-[0_1px_0_var(--ink)]" : "shadow-[0_4px_0_var(--ink)]"
              }`}
            />
            <span className={`mono text-[9px] tracking-wider w-14 text-center ${done ? "text-green" : ""}`}>{done ? "SAFE" : pressed ? "TESTING..." : "RUN TEST"}</span>
          </div>
        </div>
        <div
          className="bb-stamp absolute right-1 sm:-right-2 -bottom-3 stamp text-[15px] sm:text-[17px] text-green bg-sheet"
          style={{ opacity: done ? 1 : 0, transform: `rotate(-8deg) scale(${done ? 1 : 1.4})` }}
          aria-hidden={!done}
        >
          SAFE TO SWAP
        </div>
      </div>
    </div>
  );
}

const MEMS: { kind: string; color: string; text: string }[] = [
  { kind: "CONSTRAINT", color: "text-red border-red", text: "Min $50k liquidity, freeze authority revoked" },
  { kind: "WIN", color: "text-green border-green", text: "SOL-USDC LP: +$150 fees beat -2.26% IL" },
  { kind: "FAILURE", color: "text-red border-red", text: "Thin memecoin flagged: 68% whale share" },
];

function WalrusDiagram() {
  return (
    <div className="relative sheet ink-box p-4 sm:p-5">
      <div className="flex items-end justify-between gap-2">
        {(["mobile-screen", "laptop"] as const).map((d, i) => (
          <div key={d} className="fall flex flex-col items-center gap-1 text-ink-2" style={v(i * 120, i ? 5 : -5)}>
            <Icon name={d} size={34} />
            <span className="hand text-[13px]">{i ? "your laptop" : "your phone"}</span>
          </div>
        ))}
        <div className="fall flex flex-col items-center -mb-1" style={v(240, 0)}>
          <Walrus size={96} className="text-navy wobble" />
        </div>
      </div>
      <svg viewBox="0 0 300 40" className="w-full h-10 text-ink-3 my-1" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="4 5">
          <path className="draw-in" pathLength={1} d="M30 4 C60 34 120 34 150 36" />
          <path className="draw-in" pathLength={1} d="M110 4 C120 26 140 30 150 36" />
          <path className="draw-in" pathLength={1} d="M250 4 C230 26 180 32 150 36" />
        </g>
      </svg>
      <div className="ink-box-soft bg-blue-soft/50 p-3 relative">
        <div className="flex items-center justify-between mb-2">
          <span className="hand text-[16px] flex items-center gap-2">
            <Icon name="cubes" className="text-navy" /> Walrus Memory
          </span>
          <span className="mono text-[10px] text-ink-3">namespace whatif-amara</span>
        </div>
        <ul className="flex flex-col gap-1.5">
          {MEMS.map((m, i) => (
            <li key={m.kind} className="fall sheet border border-ink/20 px-2 py-1.5 flex items-center gap-2 text-[13px]" style={v(450 + i * 220, i % 2 ? 7 : -7)}>
              <span className={`mono text-[9.5px] px-1 py-[2px] border rounded-[2px] tracking-wider shrink-0 ${m.color}`}>{m.kind}</span>
              <span className="text-ink-2">{m.text}</span>
              <span className="ml-auto w-1.5 h-1.5 rounded-full bg-green shrink-0" title="stored on Walrus" />
            </li>
          ))}
        </ul>
        <p className="text-[11.5px] text-ink-3 mt-2">Each memory is one short sentence, stored as a blob on Walrus.</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ scroll-driven animation

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Progress of the part of `p` between a and b, as 0..1. */
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/**
 * How far an element has travelled through the screen, 0..1, updated on scroll.
 * "pass": 0 as it enters at the bottom, 1 when its middle reaches 40% from the top.
 * "sticky": progress through a tall section whose content sticks to the screen.
 * "lead": for the hero, which is already on screen at load: 0 at the top of the page (or as it enters on a
 * phone), 1 after a short scroll.
 * This runs with reduced motion too: the picture only changes as fast as the reader scrolls (nothing moves on
 * its own), and the time-based flourishes (bounces, shakes) are switched off in CSS instead.
 */
function useScrub<T extends HTMLElement>(mode: "pass" | "sticky" | "lead" = "pass") {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect(), vh = window.innerHeight, sy = window.scrollY;
      let raw: number;
      if (mode === "sticky") raw = -r.top / Math.max(1, r.height - vh);
      else if (mode === "lead") {
        const top = r.top + sy, start = Math.max(0, top - vh * 0.8);
        raw = (sy - start) / Math.max(220, top + r.height / 2 - vh * 0.3 - start);
      } else raw = (vh * 0.95 - r.top) / (vh * 0.55 + r.height / 2);
      setP(Math.round(clamp01(raw) * 500) / 500);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [mode]);
  return [ref, p] as const;
}

/** The four steps, joined by an arrow that draws itself as you scroll; each step lights up as the arrow reaches it. */
function Steps() {
  const [ref, p] = useScrub<HTMLDivElement>();
  const reach = seg(p, 0.15, 0.85);
  return (
    <div ref={ref} className="relative mt-8 md:mt-10">
      <svg className="hidden lg:block absolute left-0 right-0 -top-11 w-full h-10 text-navy pointer-events-none" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden>
        <path d="M60 34 C 160 4, 270 4, 375 30 S 590 6, 625 30 S 840 4, 950 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - reach} />
        <path d="M938 22 L952 33 L936 40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity={reach > 0.97 ? 1 : 0} style={{ transition: "opacity .2s" }} />
      </svg>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map((s, i) => {
          const lit = reach >= i / 3 - 0.02;
          return (
            <div key={s.title} className="fall sheet ink-box p-4 flex flex-col gap-2" style={v(i * 140, i % 2 ? 4 : -4)}>
              <div className="flex items-center justify-between">
                <span
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-300 ${
                    s.red ? (lit ? "bg-red text-white pb-jiggle" : "bg-red-soft text-red") : lit ? "bg-navy text-sheet" : "bg-navy-soft text-navy"
                  }`}
                >
                  <Icon name={s.icon} size={20} />
                </span>
                <span className={`hand text-[28px] transition-colors duration-300 ${lit ? "text-navy" : "text-ink-3"}`}>{i + 1}</span>
              </div>
              <h3 className="hand text-[20px] leading-tight">{s.title}</h3>
              <p className="text-[14px] text-ink-2">{s.body}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SWAP_TARGET_USD = 5000;
const THIN_POOL_BREAK_USD = 600;
const DEEP_POOL_USD = 450000;

/** A tall section that pins two Solana pools to the screen while scrolling ramps up your trade size. */
function BreakSection() {
  const [ref, p] = useScrub<HTMLElement>("sticky");
  const tradeUsd = Math.round(50 + seg(p, 0.06, 0.88) * (SWAP_TARGET_USD - 50));
  const thinSlip = Math.min(100, (tradeUsd / (3000 + tradeUsd)) * 100);
  const deepSlip = Math.min(100, (tradeUsd / (DEEP_POOL_USD / 2 + tradeUsd)) * 100);
  const thinFailed = tradeUsd >= THIN_POOL_BREAK_USD;
  const caption =
    tradeUsd < 200
      ? "Scroll to scale up your Solana swap size."
      : !thinFailed
        ? `At $${tradeUsd}, the thin $6k pool is already losing ${thinSlip.toFixed(1)}% to slippage...`
        : tradeUsd < 2500
          ? `Warning: at $${tradeUsd}, the thin pool slips ${thinSlip.toFixed(1)}% and active freeze authority can lock sells.`
          : `At $${tradeUsd.toLocaleString()}, the deep $450k pool still executes at ${deepSlip.toFixed(2)}% slippage.`;

  return (
    <section ref={ref} id="break" className="relative h-[220vh]">
      <div className="absolute top-14 sm:top-20 inset-x-0 max-w-6xl mx-auto pl-12 pr-4 md:px-6 pointer-events-none">
        <Mark />
      </div>
      <div className="sticky top-0 h-dvh flex items-center overflow-hidden">
        <div className="max-w-6xl w-full mx-auto pl-12 pr-4 sm:pr-6 md:px-6 grid md:grid-cols-[1fr_88px_1fr] gap-y-4 items-center">
          <div className="md:col-start-1 md:row-start-1">
            <div className="h-8 hidden md:block" aria-hidden />
            <Kicker icon="scale-balanced">Catch traps before you swap</Kicker>
            <H2>Same trade, two very different pools</H2>
            <p className="fall text-[16px] sm:text-[17px] text-ink-2 mt-3 sm:mt-4 leading-relaxed hidden sm:block" style={v(120, 0)}>
              CoinGecko pool liquidity and Solana authority checks reveal what a shiny token chart hides. Keep scrolling to increase the swap size.
            </p>
            <LoadGauge tradeUsd={tradeUsd} />
          </div>
          <div className="md:col-start-3 md:row-start-1">
            <SwapCompareVisual tradeUsd={tradeUsd} thinSlip={thinSlip} deepSlip={deepSlip} thinFailed={thinFailed} />
            <p className="hand text-[16px] sm:text-[17px] text-navy mt-2 min-h-[3em] leading-snug" aria-live="polite">
              {caption}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LoadGauge({ tradeUsd }: { tradeUsd: number }) {
  const pct = (x: number) => `${Math.min(100, (x / SWAP_TARGET_USD) * 100)}%`;
  const failed = tradeUsd >= THIN_POOL_BREAK_USD;
  return (
    <div className="mt-4 sm:mt-6 max-w-[24rem]">
      <div className="flex items-baseline justify-between">
        <span className="hand text-[15px] text-ink-2">Simulated swap size</span>
        <span className="mono text-[22px] text-ink">${tradeUsd.toLocaleString()}</span>
      </div>
      <div className="relative h-3 mt-1 ink-box-soft bg-sheet overflow-hidden">
        <div className={`absolute inset-y-0 left-0 ${failed ? "bg-amber" : "bg-navy"} opacity-50`} style={{ width: pct(tradeUsd) }} />
      </div>
      <div className="relative h-5 mono text-[10px]">
        <span className={`absolute -translate-x-[5px] ${failed ? "text-red" : "text-ink-3"}`} style={{ left: pct(THIN_POOL_BREAK_USD) }}>
          ▲ thin pool fails ($600)
        </span>
        <span className="absolute right-0 text-green">$450k pool: safe ▲</span>
      </div>
    </div>
  );
}

function SwapCompareVisual({
  tradeUsd,
  thinSlip,
  deepSlip,
  thinFailed,
}: {
  tradeUsd: number;
  thinSlip: number;
  deepSlip: number;
  thinFailed: boolean;
}) {
  return (
    <div className="sheet ink-box p-4 flex flex-col gap-3">
      <div className={`ink-box-soft p-3 ${thinFailed ? "border-red bg-red/5" : "bg-sheet-2"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="hand text-[15px]">Thin Memecoin ($6k pool, active freeze)</span>
          <span className={`mono text-[12px] ${thinFailed ? "text-red font-semibold" : "text-ink-2"}`}>
            -{thinSlip.toFixed(1)}% slip
          </span>
        </div>
        <div className="h-3 mt-2 rounded bg-ink/10 overflow-hidden">
          <div className={`h-full transition-all ${thinFailed ? "bg-red" : "bg-amber"}`} style={{ width: `${Math.min(100, thinSlip * 1.6)}%` }} />
        </div>
        <div className="flex justify-between text-[11px] mono text-ink-3 mt-1">
          <span>Trade ${tradeUsd.toLocaleString()}</span>
          <span>{thinFailed ? "HIGH RUG RISK" : "Watching..."}</span>
        </div>
      </div>

      <div className="ink-box-soft p-3 bg-sheet-2">
        <div className="flex items-center justify-between gap-2">
          <span className="hand text-[15px]">Liquid Token ($450k pool, authorities revoked)</span>
          <span className="mono text-[12px] text-green font-semibold">-{deepSlip.toFixed(2)}% slip</span>
        </div>
        <div className="h-3 mt-2 rounded bg-ink/10 overflow-hidden">
          <div className="h-full bg-green transition-all" style={{ width: `${Math.max(4, deepSlip * 4)}%` }} />
        </div>
        <div className="flex justify-between text-[11px] mono text-ink-3 mt-1">
          <span>Trade ${tradeUsd.toLocaleString()}</span>
          <span className="text-green">SAFE TO SWAP</span>
        </div>
      </div>
    </div>
  );
}

/** Small charts in the style of the benches. They play forward as you scroll down and rewind as you scroll back. */
function Graphs() {
  const [ref, p] = useScrub<HTMLDivElement>();
  const id = useId().replace(/:/g, "");
  const lpCurve = series(40, (t) => 50 + t * 18 - Math.sin(t * Math.PI) * 6);
  const holdCurve = series(40, (t) => 50 + t * 5 - Math.sin(t * Math.PI) * 8);
  const walletSafe = series(40, (t) => 85 - t * 18);
  const walletMeme = series(40, (t) => 85 - t * 56);
  const rwaCurve = series(40, (t) => 78 - t * 14);
  const paySlip = series(40, (t) => 5 + t * t * 65);
  const tc = seg(p, 0.1, 0.9);
  const at = (ys: number[]) => ys[Math.min(ys.length - 1, Math.round(tc * (ys.length - 1)))];
  const bars: [string, number, string][] = [
    ["$6k pool", 14.3, "var(--red)"],
    ["$25k pool", 3.8, "var(--amber)"],
    ["$100k pool", 1.0, "var(--ink-2)"],
    ["$450k pool", 0.22, "var(--green)"],
  ];
  return (
    <div ref={ref} className="grid grid-cols-2 gap-3">
      <figure className="fall sheet ink-box p-3 col-span-2" style={v(0, -3)}>
        <figcaption className="hand text-[14px] mb-1">Pre-Swap bench: slippage (%) on a $500 Solana buy</figcaption>
        <svg viewBox="0 0 300 110" className="w-full" aria-hidden>
          <path d="M30 95 H290" stroke="currentColor" strokeWidth="1.4" />
          <path d={`M30 ${95 - (5 / 15) * 70} H290`} stroke="var(--red)" strokeDasharray="5 4" strokeWidth="1.2" />
          <text x="32" y={90 - (5 / 15) * 70} className="mono" fontSize="9" fill="var(--red)">
            5% danger line
          </text>
          {bars.map(([label, slipPct, col], i) => {
            const f = seg(p, 0.05 + i * 0.1, 0.45 + i * 0.1);
            const h = Math.max(4, (slipPct / 15) * 70 * f);
            return (
              <g key={label}>
                <rect x={45 + i * 62} y={95 - h} width="34" height={h} fill={col} fillOpacity="0.3" stroke={col} strokeWidth="1.5" />
                <text x={62 + i * 62} y={91 - h} textAnchor="middle" className="mono" fontSize="10" fill="currentColor">
                  {(slipPct * f).toFixed(1)}%
                </text>
                <text x={62 + i * 62} y="107" textAnchor="middle" fontSize="10" fill="var(--ink-2)" className="hand">
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </figure>
      <MiniChart id={`${id}lp`} t={tc} title="LP fees vs holding (-35% SOL)" note={`day ${Math.max(1, Math.round(tc * 30))}: LP +$${Math.round((at(lpCurve) - at(holdCurve)) * 8)} vs hold`} d={0}>
        <path d={toPath(holdCurve, 80)} stroke="var(--ink-2)" strokeDasharray="4 4" strokeWidth="1.8" fill="none" />
        <path d={toPath(lpCurve, 80)} stroke="var(--green)" strokeWidth="2.2" fill="none" />
        <Dot ys={lpCurve} max={80} t={tc} col="var(--green)" />
      </MiniChart>
      <MiniChart id={`${id}wal`} t={tc} title="Wallet shock: 30% stables vs 80% memes" note={`memes: -$${Math.round((85 - at(walletMeme)) * 25)} | balanced: -$${Math.round((85 - at(walletSafe)) * 25)}`} warn={at(walletMeme) < 55} d={150}>
        <path d={toPath(walletMeme, 100)} stroke="var(--red)" strokeWidth="2" fill="none" />
        <path d={toPath(walletSafe, 100)} stroke="var(--green)" strokeWidth="2.2" fill="none" />
        <Dot ys={walletSafe} max={100} t={tc} col="var(--green)" />
        <Dot ys={walletMeme} max={100} t={tc} col="var(--red)" />
      </MiniChart>
      <MiniChart id={`${id}pay`} t={tc} title="Pay Any Token: checkout slippage" note={`slippage: ${Math.round(at(paySlip) * 0.18)}% vs 1.5% cap`} warn={at(paySlip) > 25} d={0}>
        <path d="M0 60 H160" stroke="var(--green)" strokeDasharray="4 4" strokeWidth="1" />
        <path d={toPath(paySlip, 80)} stroke="var(--amber)" strokeWidth="2" fill="none" />
        <Dot ys={paySlip} max={80} t={tc} col="var(--amber)" />
      </MiniChart>
      <MiniChart id={`${id}rwa`} t={tc} title="50% Tokenized Stocks (RWA) hedge" note={`drawdown kept at ${Math.round(85 - at(rwaCurve))}% (under 20%)`} d={150}>
        <path d="M0 54 H160" stroke="var(--amber)" strokeDasharray="4 4" strokeWidth="1" />
        <path d={toPath(rwaCurve, 100)} stroke="var(--navy)" strokeWidth="2.2" fill="none" />
        <Dot ys={rwaCurve} max={100} t={tc} col="var(--navy)" />
      </MiniChart>
    </div>
  );
}

/** A mini chart whose lines are revealed up to t (0..1), with a dashed cursor at the reveal edge. */
function MiniChart({ id, t, title, note, warn, d, children }: { id: string; t: number; title: string; note: string; warn?: boolean; d: number; children: ReactNode }) {
  return (
    <figure className="fall sheet ink-box p-3" style={v(d, d ? 4 : -4)}>
      <figcaption className="hand text-[13.5px] leading-tight">{title}</figcaption>
      <svg viewBox="0 0 160 80" className="w-full mt-1 overflow-visible" aria-hidden>
        <clipPath id={`${id}clip`}>
          <rect x="-4" y="-10" width={164 * t + 4} height="100" />
        </clipPath>
        <path d="M0 78 H160 M0 0 V78" stroke="currentColor" strokeWidth="1.3" />
        <g clipPath={`url(#${id}clip)`}>{children}</g>
        {t > 0.01 && t < 0.99 && <path d={`M${160 * t} 0 V78`} stroke="var(--ink-3)" strokeWidth="0.8" strokeDasharray="2 2" />}
      </svg>
      <p className={`mono text-[10px] ${warn ? "text-red" : "text-ink-3"}`}>{note}</p>
    </figure>
  );
}

function Dot({ ys, max, t, col }: { ys: number[]; max: number; t: number; col: string }) {
  if (t <= 0.01) return null;
  const i = Math.min(ys.length - 1, Math.round(t * (ys.length - 1)));
  return <circle cx={(i / (ys.length - 1)) * 160} cy={78 - (Math.max(0, ys[i]) / max) * 74} r="3" fill={col} stroke="var(--sheet)" strokeWidth="1" />;
}

/** n points of f(t, noise) for t in 0..1, deterministic noise */
function series(n: number, f: (t: number, r: number) => number) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  return Array.from({ length: n }, (_, i) => f(i / (n - 1), rnd()));
}
function toPath(ys: number[], max: number) {
  return ys.map((y, i) => `${i ? "L" : "M"}${((i / (ys.length - 1)) * 160).toFixed(1)} ${(78 - (Math.max(0, y) / max) * 74).toFixed(1)}`).join(" ");
}

/**
 * Every bench, drifting past in two rows going opposite ways. Scrolling the page pushes the rows along
 * (faster scrolling, faster drift). Paused on hover; a still, wrapped grid with reduced motion.
 */
function BenchMarquee() {
  const box = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [still, setStill] = useState(false);
  const half = Math.ceil(SIMS.length / 2);
  const lines = [SIMS.slice(0, half), SIMS.slice(half)];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setStill(true), 0);
      return () => clearTimeout(t);
    }
    let raf = 0, visible = false, hover = false, last = performance.now(), lastY = window.scrollY, push = 0;
    const offs = [0, 0];
    const tick = (now: number) => {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      push = push * 0.9 + dy * 0.6; // scrolling gives the rows a shove that fades out
      const speed = hover ? 0 : 28 + push * 6;
      rows.current.forEach((row, i) => {
        if (!row) return;
        const w = row.scrollWidth / 2;
        offs[i] = (((offs[i] + speed * dt * (i ? -1 : 1)) % w) + w) % w;
        row.style.transform = `translateX(${-offs[i]}px)`;
      });
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        lastY = window.scrollY;
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(el);
    const enter = () => (hover = true), leave = () => (hover = false);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  const card = (s: (typeof SIMS)[number], k: string) => (
    <div key={k} className="sheet ink-box-soft w-[250px] sm:w-[280px] shrink-0 p-3 flex gap-3 items-start">
      <BenchIcon simId={s.id} size={42} className="text-navy shrink-0 wobble" />
      <div className="min-w-0">
        <h3 className="hand text-[16px] leading-tight">{s.name.replace(/ Bench$/, "")}</h3>
        <p className="text-[12.5px] text-ink-2 leading-snug mt-0.5">{QUESTIONS[s.id] ?? s.tagline}</p>
      </div>
    </div>
  );

  if (still)
    return (
      <div className="max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 mt-8 flex flex-wrap gap-3">{SIMS.map((s) => card(s, s.id))}</div>
    );
  return (
    <div ref={box} className="mt-8 flex flex-col gap-3 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]" aria-label="All the ready-made benches">
      {lines.map((line, i) => (
        <div
          key={i}
          ref={(r) => {
            rows.current[i] = r;
          }}
          className="flex gap-3 w-max will-change-transform"
        >
          {[...line, ...line].map((s, j) => card(s, `${s.id}-${j}`))}
        </div>
      ))}
    </div>
  );
}

/** Doodles in the wide-screen margins that turn with the page: meshing gears, a pendulum, a spring. */
function MarginDoodles() {
  return (
    <div className="hidden min-[1440px]:block absolute inset-0 pointer-events-none text-navy" aria-hidden>
      <div className="absolute top-[6%] left-[calc(50%-36rem-150px)] opacity-60">
        <Gear size={92} className="pb-turn" />
        <Gear size={62} className="pb-turn-back absolute top-[70px] left-[64px]" />
      </div>
      <div className="absolute top-[30%] right-[calc(50%-36rem-140px)] opacity-60">
        <svg width="90" height="160" viewBox="0 0 90 160" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M10 6 H80" strokeWidth="2.4" />
          <path d="M18 6 l-6 -5 M32 6 l-6 -5 M46 6 l-6 -5 M60 6 l-6 -5 M74 6 l-6 -5" opacity="0.6" />
          <g className="pb-swing">
            <path d="M45 6 V120" />
            <circle cx="45" cy="132" r="12" fill="url(#pb-hatch)" />
          </g>
        </svg>
      </div>
      <div className="absolute top-[56%] left-[calc(50%-36rem-130px)] opacity-60">
        <svg width="70" height="170" viewBox="0 0 70 170" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 6 H62" strokeWidth="2.4" />
          <g className="pb-bounce">
            <path d="M35 6 V16 L14 26 L56 38 L14 50 L56 62 L14 74 L56 86 L35 96 V104" />
            <rect x="18" y="104" width="34" height="26" fill="url(#pb-hatch)" />
          </g>
        </svg>
      </div>
      <div className="absolute top-[80%] right-[calc(50%-36rem-150px)] opacity-60">
        <Gear size={76} className="pb-turn-back" />
      </div>
    </div>
  );
}

function Compare() {
  return (
    <div className="grid sm:grid-cols-2 gap-3 items-start">
      <div className="fall sheet ink-box-soft border-dashed p-3 bg-sheet-2" style={v(0, -5)}>
        <div className="flex items-center justify-between mb-2">
          <span className="stamp text-[12px] text-ink-3">MEMORY OFF</span>
          <KnifeSwitch size={34} className="text-ink-3" />
        </div>
        <p className="text-[14px] text-ink-2">
          Hi! What token are you checking today, and how much slippage or liquidity risk are you comfortable with?
        </p>
        <p className="text-[12px] text-ink-3 mt-2 italic">...for the third time this week.</p>
      </div>
      <div className="fall sheet ink-box p-3" style={v(250, 5)}>
        <div className="flex items-center justify-between mb-2">
          <span className="stamp text-[12px] text-green">MEMORY ON</span>
          <Walrus size={34} className="text-navy" />
        </div>
        <p className="text-[14px]">
          Welcome back, Amara. Your safety floor is $50k liquidity with freeze authority revoked, and your SOL-USDC LP simulation beat holding by +$127. Ready to check this token?
        </p>
      </div>
    </div>
  );
}

function SpriteBox() {
  return (
    <div className="sheet ink-box p-4">
      <div className="ink-box-soft bg-note/60 px-3 py-2 text-[13.5px] flex items-start gap-2">
        <Icon name="wand-magic-sparkles" className="text-navy mt-1" />
        <span>&ldquo;Solana staking at 7% APY vs Raydium LP fees during a 35% SOL drop. Which wins?&rdquo;</span>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-4">
        <div className="fall ink-box-soft bg-paper p-2 flex flex-col items-center gap-1" style={v(80, -3)}>
          <img src="/demo/gecko-guide.jpg" alt="CoinGecko Guide" className="w-full aspect-square object-cover rounded-[2px]" />
          <span className="hand text-[12px] text-ink-2">Market Guide</span>
        </div>
        <div className="fall ink-box-soft bg-paper p-2 flex flex-col items-center gap-1" style={v(160, 2)}>
          <img src="/demo/rug-detective.jpg" alt="Rug Detective" className="w-full aspect-square object-cover rounded-[2px]" />
          <span className="hand text-[12px] text-ink-2">Rug Detective</span>
        </div>
        <div className="fall ink-box-soft bg-paper p-2 flex flex-col items-center gap-1" style={v(240, -2)}>
          <img src="/brand/whatif-logo.jpg" alt="WhatIf.sol" className="w-full aspect-square object-cover rounded-[2px]" />
          <span className="hand text-[12px] text-ink-2">WhatIf.sol</span>
        </div>
      </div>
      <p className="text-[12px] text-ink-3 mt-3">Hand-inked characters paired with deterministic simulations and ~900 sketch sprites.</p>
    </div>
  );
}
