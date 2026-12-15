"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SIMS } from "@/lib/sims";
import { BenchIcon, Gear, InkArt, SketchDefs } from "./Doodles";
import EmailSignup from "./EmailSignup";
import Icon from "./Icon";
import LiveScene from "./LiveScene";
import PriceMotionScene, { PriceMotionFormulas } from "./PriceMotionScene";
import { LoginCard } from "./Login";
import type { UiIconName } from "./ui-icons";

/**
 * The public landing page for WhatIf.sol (Consumer Apps track):
 * Solana pre-swap checks, LP reality checks, wallet shock tests, Pay-Any-Token/RWAs, and "My checks" history.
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
      // the headline's wavy line: slide one full wave per ~60px of scroll, looping seamlessly (the svg repeats every 10%)
      el.style.setProperty("--wave", `${(-((sy * 0.16) % 50)).toFixed(2)}%`);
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
          <InkArt name="whatif-logo" label="WhatIf.sol" className="w-7 h-7 sm:w-8 sm:h-8 text-navy shrink-0" />
          <span className="hand text-[20px] sm:text-2xl leading-none">WhatIf.sol</span>
        </a>
        <nav className="hidden md:flex items-center gap-5 ml-6 hand text-[15px] text-ink-2">
          <a href="#uses" className="hover:text-ink">The four checks</a>
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#mine" className="hover:text-ink">My checks</a>
        </nav>
        <div className="flex-1 min-w-0" />
        <Link
          href="/video"
          className="btn-ink px-2.5 sm:px-3 py-1 text-[13px] sm:text-[14px] bg-note text-navy flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Icon name="bolt" className="text-red" />
          <span className="sm:hidden">Video</span>
          <span className="hidden sm:inline">Watch demo video</span>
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
            <BenchIcon simId="solana_preswap" size={26} className="wobble shrink-0" />
            <span>Solana checks with live data from</span>
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline decoration-dotted">
              CoinGecko API
            </a>
          </div>
          <h1 className="fall hand text-[36px] sm:text-[54px] leading-[1.06] mt-3" style={v(80)}>
            Check a Solana token <Squiggle>before you buy</Squiggle>.
          </h1>
          <p className="fall text-[16px] sm:text-[17px] text-ink-2 mt-5 max-w-[34rem]" style={v(160)}>
            Type a token like JUP or BONK. You watch your trade play out with live prices, then get a green, amber or red light and the reason in plain words.
          </p>
          <div className="fall flex flex-wrap gap-2.5 sm:gap-3 mt-6 sm:mt-7" style={v(240)}>
            <Link href={cta.href} className="btn-ink px-4 sm:px-5 py-2 text-[16px] sm:text-[18px] bg-note">
              {cta.fullLabel} →
            </Link>
            <Link
              href="/?demo=1"
              className="btn-ink px-4 py-2 text-[16px] sm:text-[17px] flex items-center gap-2"
            >
              <Icon name="hand-pointer" className="text-navy" /> 2:30 Tour
            </Link>
            <Link
              href="/video"
              className="btn-ink px-4 py-2 text-[16px] sm:text-[17px] flex items-center gap-2"
            >
              <Icon name="bolt" className="text-red" /> Watch demo video
            </Link>
            <a href="#start" className="hand text-[16px] sm:text-[17px] px-2 py-2 underline decoration-dotted underline-offset-4 flex items-center gap-1.5">
              Sign in to save your checks <Icon name="arrow-down" />
            </a>
          </div>
          <p className="fall text-[13px] text-ink-3 mt-4" style={v(300)}>
            Free. No sign-up needed to try it.
          </p>
        </div>
        <HeroMock />
      </section>

      {/* everything the arrow runs through */}
      <div ref={wrap} className="relative">
        <ScrollArrow wrap={wrap} />
        <MarginDoodles />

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
        <Row id="see" side="right" visual={<SceneTabs />}>
          <Mark />
          <Kicker icon="eye">See it happen</Kicker>
          <H2>Every check is a little scene you can watch</H2>
          <P>
            Coins flow through the pool, the storm hits your wallet, the shop gets paid or doesn&rsquo;t. The numbers come from real math and live CoinGecko and Solana data, never from the AI guessing.
          </P>
          <P>When a check fails, you get the reason in everyday words and a Blink link you can share.</P>
        </Row>

        {/* 4. My checks */}
        <Row id="mine" side="left" visual={<MyChecksDiagram />}>
          <Mark />
          <Kicker icon="list-check">My checks</Kicker>
          <H2>Set a rule once, and every check uses it</H2>
          <P>
            Tell WhatIf.sol &ldquo;never swap into a pool under $50k&rdquo; and it saves that rule with your account. Every test result is saved too, so the next check starts
            from your rules and your best settings, not from zero.
          </P>
          <P>Sign in on your phone or laptop and your saved checks are there. Nothing to set up and no keys to manage.</P>
        </Row>

        {/* 4b. Price speed and acceleration */}
        <Row id="speed" side="right" visual={<PriceMotionScene />}>
          <Mark />
          <Kicker icon="chart-line">Speed and acceleration</Kicker>
          <H2>Is the price falling, and falling faster?</H2>
          <P>
            Before you buy, the Pre-swap check reads the last two days of hourly prices from CoinGecko and works out two things: how fast the price is moving, and whether that move is speeding up or slowing down.
          </P>
          <P>You get it in plain words, like &ldquo;rising, but slowing down&rdquo;. A drop that keeps speeding up adds a caution flag.</P>
          <PriceMotionFormulas />
        </Row>

        {/* 5. Use cases */}
        <section id="uses" className="relative pt-14 sm:pt-20 pb-10 sm:pb-14">
          <div className="max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6">
            <div className="max-w-[34rem]">
              <Mark />
              <Kicker icon="lightbulb">Four checks</Kicker>
              <H2>Built for everyday Solana decisions</H2>
              <P>
                Four checks, each answering one plain question before you put money in. Start with the Pre-swap check: it is the one most people need first.
              </P>
            </div>
          </div>
          <CheckGrid />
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
            It draws with the same kit as the four checks: stick figures, tanks, coins and hundreds of sketch icons, so even a custom check reads like a page from a notebook.
          </P>
        </Row>

        {/* 7. Start */}
        <section id="start" className="relative max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 pt-14 sm:pt-20 pb-16">
          <div className="max-w-[30rem]">
            <Mark />
            <Kicker icon="hand-pointer">Try it</Kicker>
            <H2>Open your notebook</H2>
            <P>Pick a username and a passcode. That&rsquo;s your account. Use the same ones on any device and your saved checks come with you.</P>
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
            <BenchIcon simId="solana_preswap" size={22} /> WhatIf.sol, built on Playbook for the CoinGecko Long Tail Hackathon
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
  { icon: "magnifying-glass", title: "Search any token or wallet", body: "Type \"jup\" or \"bonk\", paste a mint address, or connect Phantom. No explorer tabs needed." },
  { icon: "sliders", title: "Live CoinGecko & Solana data", body: "WhatIf.sol pulls pool depth, 30d OHLCV, holder share, and mint/freeze authority straight onto the dials." },
  { icon: "power-off", title: "Press the big red button", body: "Watch the deterministic simulation run. Pass or fail, you get plain-English reasons and a shareable Blink.", red: true },
  { icon: "brain", title: "It remembers your rules", body: "Your safety rules (like min $50k liquidity) are saved in My checks, so every future check starts with them." },
];

/** The question each bench answers, for the drifting bench marquee. */
const QUESTIONS: Record<string, string> = {
  solana_preswap: "Is this Solana token safe for a $250 swap, or is it a rug trap?",
  solana_lp: "If SOL drops 35%, does my Raydium LP still beat just holding?",
  solana_wallet: "What happens to my real Phantom wallet if SOL drops 40%?",
  solana_rwa: "Can I pay a EUR 120 bill with a long-tail token, or hedge with tokenized stocks?",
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

/**
 * A wavy pen line under a phrase. It draws itself on load and its waves slide along as you scroll
 * (the page sets --sy, the scroll position, on the root).
 */
function Squiggle({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block text-navy whitespace-nowrap">
      {children}
      <span className="absolute left-0 right-0 -bottom-2 h-3 overflow-hidden" aria-hidden>
        <svg className="pb-squiggle block h-3 w-[200%]" viewBox="0 0 400 12" preserveAspectRatio="none">
          <path
            d="M0 6 Q 10 0 20 6 T 40 6 T 60 6 T 80 6 T 100 6 T 120 6 T 140 6 T 160 6 T 180 6 T 200 6 T 220 6 T 240 6 T 260 6 T 280 6 T 300 6 T 320 6 T 340 6 T 360 6 T 380 6 T 400 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
    </span>
  );
}

/**
 * The hero picture: simple, but a whole little story. Your coin walks to the magnifier, three plain questions
 * get ticked one by one, and the light goes from amber (checking) to green. The full checks play further down.
 */
const HERO_CHECKS: { icon: UiIconName; text: string }[] = [
  { icon: "door-open", text: "You can sell it back" },
  { icon: "stamp", text: "Nobody can print more" },
  { icon: "chart-line", text: "Price isn't crashing" },
];

function HeroMock() {
  return (
    <div className="relative" aria-label="Your coin goes to the check, three questions get ticked, then the light turns green" role="img">
      <div className="fall sheet ink-box px-4 sm:px-7 py-5 sm:py-7 rotate-[0.6deg] flex flex-col gap-4 sm:gap-5" style={v(150, 6)}>
        <div className="flex items-end justify-between gap-2 sm:gap-3">
          <div className="flex flex-col items-center gap-1 text-ink shrink-0">
            <Icon name="person-walking" size={48} className="pb-bob" />
            <span className="hand text-[13px] sm:text-[14px] text-ink-3">you</span>
          </div>
          <div className="relative flex-1 min-w-0 h-8 mb-7 border-b-2 border-dashed border-ink/30">
            <span className="pb-travel absolute bottom-1 text-amber" style={{ width: 24 }}>
              <Icon name="coins" size={22} />
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 text-navy shrink-0 px-1">
            <Icon name="magnifying-glass" size={52} className="hero-scan" />
            <span className="hand text-[13px] sm:text-[14px] text-ink-3">the check</span>
          </div>
        </div>
        <ul className="flex flex-col gap-1.5 sm:gap-2">
          {HERO_CHECKS.map((c, k) => (
            <li key={c.text} className="flex items-center gap-2.5 sm:gap-3 border border-ink/20 rounded-[3px] px-2.5 sm:px-3 py-1.5 bg-sheet">
              <Icon name={c.icon} size={18} className="text-ink-2 shrink-0" />
              <span className="hand text-[15px] sm:text-[16px] text-ink flex-1 min-w-0">{c.text}</span>
              <Icon name="circle-check" size={20} className={`hero-tick hero-tick-${k + 1} text-green shrink-0`} />
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-ink bg-red opacity-[0.18]" />
          <span className="hero-lamp hero-lamp-a w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-ink bg-amber" />
          <span className="hero-lamp hero-lamp-g w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-ink bg-green" />
          <span className="hero-ok hand text-[17px] sm:text-[19px] text-green ml-1 whitespace-nowrap">OK to swap</span>
        </div>
      </div>
      <p className="hand text-[15px] text-ink-3 mt-3 text-center">Look first. Then swap.</p>
    </div>
  );
}

const SCENES: { id: string; tab: string; icon: UiIconName; caption: string; params?: Record<string, unknown> }[] = [
  { id: "solana_preswap", tab: "Before a swap", icon: "door-open", caption: "A thin pool with a creator who can still print and lock coins.", params: { tradeUsd: 1500, liquidityUsd: 25000, top10Pct: 62, sellPressurePct: 64, poolAgeDays: 0.5, mintRevoked: false, freezeRevoked: false } },
  { id: "solana_lp", tab: "Pool income", icon: "store", caption: "Rent your coins to a stall: do the fees beat the price swings?" },
  { id: "solana_wallet", tab: "Wallet storm", icon: "umbrella", caption: "SOL drops 35%. Dollar coins stay dry under the umbrella." },
  { id: "solana_rwa", tab: "Pay a shop", icon: "shop", caption: "Pay a 120 euro bill with your token; the shop gets steady dollars." },
];

/** The four checks as live scenes, one at a time, with tabs. It moves to the next one by itself while you watch. */
function SceneTabs() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((k) => (k + 1) % SCENES.length), 9000);
    return () => clearTimeout(t);
  }, [i, auto]);
  const sc = SCENES[i];
  return (
    <div className="fall sheet ink-box p-2 sm:p-3" style={v(0, -3)}>
      <div className="flex flex-wrap gap-1.5 mb-2" role="tablist" aria-label="Pick a check to watch">
        {SCENES.map((t, k) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={k === i}
            onClick={() => {
              setI(k);
              setAuto(false);
            }}
            className={`hand text-[14px] px-2.5 py-1 border rounded-[3px] flex items-center gap-1.5 ${
              k === i ? "bg-navy text-sheet border-navy" : "border-ink/30 text-ink-2 hover:bg-note"
            }`}
          >
            <Icon name={t.icon} /> {t.tab}
          </button>
        ))}
      </div>
      <LiveScene key={sc.id} simId={sc.id} params={sc.params} label={`${sc.tab}: ${sc.caption}`} className="aspect-[4/3] sm:aspect-[16/10]" />
      <p className="hand text-[15px] text-navy mt-2 px-1">{sc.caption}</p>
    </div>
  );
}

const MEMS: { kind: string; color: string; text: string }[] = [
  { kind: "CONSTRAINT", color: "text-red border-red", text: "Min $50k liquidity, freeze authority revoked" },
  { kind: "WIN", color: "text-green border-green", text: "SOL-USDC LP: +$150 fees beat -2.26% IL" },
  { kind: "FAILURE", color: "text-red border-red", text: "Thin memecoin flagged: 68% whale share" },
];

function MyChecksDiagram() {
  return (
    <div className="relative sheet ink-box p-4 sm:p-5">
      <div className="flex items-end justify-around gap-2">
        {(["mobile-screen", "laptop"] as const).map((d, i) => (
          <div key={d} className="fall flex flex-col items-center gap-1 text-ink-2" style={v(i * 120, i ? 5 : -5)}>
            <Icon name={d} size={34} />
            <span className="hand text-[13px]">{i ? "your laptop" : "your phone"}</span>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 300 40" className="w-full h-10 text-ink-3 my-1" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="4 5">
          <path className="draw-in" pathLength={1} d="M80 4 C100 30 130 34 150 36" />
          <path className="draw-in" pathLength={1} d="M220 4 C200 30 170 34 150 36" />
        </g>
      </svg>
      <div className="ink-box-soft bg-blue-soft/50 p-3 relative">
        <div className="flex items-center justify-between mb-2">
          <span className="hand text-[16px] flex items-center gap-2">
            <Icon name="list-check" className="text-navy" /> My checks
          </span>
          <span className="mono text-[10px] text-ink-3">amara</span>
        </div>
        <ul className="flex flex-col gap-1.5">
          {MEMS.map((m, i) => (
            <li key={m.kind} className="fall sheet border border-ink/20 px-2 py-1.5 flex items-center gap-2 text-[13px]" style={v(450 + i * 220, i % 2 ? 7 : -7)}>
              <span className={`mono text-[9.5px] px-1 py-[2px] border rounded-[2px] tracking-wider shrink-0 ${m.color}`}>{m.kind}</span>
              <span className="text-ink-2">{m.text}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11.5px] text-ink-3 mt-2">Each entry is one short sentence: a rule you set or a result you got.</p>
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
          <PoolTank level={Math.max(0.08, 0.7 - thinSlip / 100)} bad={thinFailed} />
          <span className="hand text-[15px] flex-1">Thin memecoin ($6k pool, creator can freeze)</span>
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
          <PoolTank level={0.85 - deepSlip / 100} />
          <span className="hand text-[15px] flex-1">Liquid token ($450k pool, no creator controls)</span>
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

/** A small hand-drawn pool tank: the water drops as your trade drains it. */
function PoolTank({ level, bad }: { level: number; bad?: boolean }) {
  const y = 4 + 30 * (1 - Math.min(1, Math.max(0, level)));
  const col = bad ? "var(--red)" : "var(--navy)";
  return (
    <svg width="38" height="40" viewBox="0 0 38 40" className="shrink-0" aria-hidden>
      <rect x="4" y={y} width="30" height={34 - y} fill={col} fillOpacity="0.28" />
      <path d={`M4 ${y} q 7.5 -3 15 0 t 15 0`} fill="none" stroke={col} strokeWidth="1.4" />
      <path d="M4 2 V34 H34 V2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter="url(#pb-wobble)" />
      <path d="M8 34 V39 M30 34 V39" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

/** Each check as a tiny picture made of icons: who is involved, what they hold, and what can go wrong. */
const CHECK_ART: Record<string, { left: UiIconName[]; mid: UiIconName; right: UiIconName[]; tone: string }> = {
  solana_preswap: { left: ["person-walking", "sack-dollar"], mid: "door-open", right: ["fish", "stamp", "key"], tone: "text-red" },
  solana_lp: { left: ["user", "coins"], mid: "store", right: ["people-group", "hand-holding-dollar"], tone: "text-green" },
  solana_wallet: { left: ["wallet"], mid: "cloud-bolt", right: ["umbrella", "coins"], tone: "text-blue" },
  solana_rwa: { left: ["user", "coins"], mid: "cash-register", right: ["shop", "receipt"], tone: "text-amber" },
};

function CheckGrid() {
  return (
    <div className="max-w-6xl mx-auto pl-12 pr-4 sm:pr-6 md:px-6 mt-8 grid sm:grid-cols-2 gap-3" aria-label="The four checks">
      {SIMS.map((s, i) => {
        const art = CHECK_ART[s.id];
        return (
          <div key={s.id} className="fall sheet ink-box-soft p-3 flex flex-col gap-2" style={v(i * 80, i % 2 ? 3 : -3)}>
            {art && (
              <div className="ink-box-soft bg-sheet-2 px-3 py-2.5 flex items-center justify-between gap-2 text-ink-2" aria-hidden>
                <span className="flex items-end gap-1.5">
                  {art.left.map((n, k) => (
                    <Icon key={n} name={n} size={k ? 20 : 30} className={k ? "text-navy pb-bob" : "text-ink"} />
                  ))}
                </span>
                <span className="flex-1 border-t-2 border-dotted border-ink/30 relative mx-1">
                  <span className="pb-travel absolute -top-[9px] text-navy">
                    <Icon name="coins" size={14} />
                  </span>
                </span>
                <Icon name={art.mid} size={34} className={`${art.tone} wobble`} />
                <span className="flex-1 border-t-2 border-dotted border-ink/30 mx-1" />
                <span className="flex items-end gap-1.5">
                  {art.right.map((n, k) => (
                    <Icon key={n} name={n} size={k ? 18 : 26} className={k ? "text-ink-2" : "text-ink"} />
                  ))}
                </span>
              </div>
            )}
            <div className="min-w-0 flex gap-2 items-start">
              <BenchIcon simId={s.id} size={26} className="text-navy shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h3 className="hand text-[17px] leading-tight">{s.name.replace(/ Bench$/, "")}</h3>
                <p className="text-[13px] text-ink-2 leading-snug mt-0.5">{QUESTIONS[s.id] ?? s.tagline}</p>
              </div>
            </div>
          </div>
        );
      })}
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

const WALL: UiIconName[] = [
  "user", "person-dress", "user-tie", "child", "person-walking", "people-group", "user-secret", "person-running",
  "coins", "sack-dollar", "wallet", "money-bill-wave", "gem", "piggy-bank", "receipt", "hand-holding-dollar",
  "shop", "store", "landmark", "building", "house", "cash-register", "fish", "key",
  "stamp", "hourglass", "umbrella", "cloud-bolt", "cloud-sun", "scale-balanced", "dice", "anchor",
];

function SpriteBox() {
  return (
    <div className="sheet ink-box p-4">
      <div className="ink-box-soft bg-note/60 px-3 py-2 text-[13.5px] flex items-start gap-2">
        <Icon name="wand-magic-sparkles" className="text-navy mt-1" />
        <span>&ldquo;Solana staking at 7% vs pool fees during a 35% SOL drop. Which wins?&rdquo;</span>
      </div>
      <div className="grid grid-cols-8 gap-x-2 gap-y-3 mt-4 text-ink-2" aria-hidden>
        {WALL.map((n, i) => (
          <span key={n} className="fall flex items-center justify-center" style={v(i * 30, i % 2 ? 8 : -8)}>
            <Icon name={n} size={22} className={i % 7 === 0 ? "text-navy" : i % 5 === 0 ? "text-green" : ""} />
          </span>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3 mt-4">
        {(
          [
            ["gecko-guide", "Market guide"],
            ["rug-detective", "Rug detective"],
            ["whatif-logo", "WhatIf.sol"],
          ] as const
        ).map(([n, label], i) => (
          <div key={n} className="fall ink-box-soft bg-paper p-2 flex flex-col items-center gap-1" style={v(300 + i * 80, i % 2 ? 2 : -3)}>
            <InkArt name={n} label={label} className={`w-full aspect-square text-navy ${n === "whatif-logo" ? "p-3" : ""}`} />
            <span className="hand text-[12px] text-ink-2">{label}</span>
          </div>
        ))}
      </div>
      <p className="text-[12px] text-ink-3 mt-3">A few of the sketch icons and ink characters your own checks can use.</p>
    </div>
  );
}
