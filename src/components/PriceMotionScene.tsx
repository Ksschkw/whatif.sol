"use client";

import { useEffect, useRef, useState } from "react";
import { describePriceMotion, type PricePace, type PriceTrend } from "@/models/entities/price_motion_model";

/**
 * A price line with a dot riding along it. At the dot we draw the speed (first derivative, the tangent)
 * and read the acceleration (second derivative) off the curve, then say both in plain words, the same way
 * the Pre-swap check does with live hourly candles.
 */

const W = 360;
const H = 190;
const PAD_X = 14;
const TOP = 16;
const BOTTOM = 150;
const LOOP_MS = 14_000;

/** A made-up price path over x in 0..1 (0 = oldest, 1 = now), values roughly 0..1. */
function priceAt(x: number) {
  return 0.52 + 0.3 * Math.sin(2 * Math.PI * x + 0.35) + 0.07 * Math.sin(2 * Math.PI * 2.4 * x);
}
function speedAt(x: number) {
  return 0.3 * 2 * Math.PI * Math.cos(2 * Math.PI * x + 0.35) + 0.07 * 2 * Math.PI * 2.4 * Math.cos(2 * Math.PI * 2.4 * x);
}
function accelAt(x: number) {
  const a = 2 * Math.PI;
  const b = 2 * Math.PI * 2.4;
  return -0.3 * a * a * Math.sin(a * x + 0.35) - 0.07 * b * b * Math.sin(b * x);
}

const toX = (x: number) => PAD_X + x * (W - 2 * PAD_X);
const toY = (p: number) => BOTTOM - p * (BOTTOM - TOP);

const PATH = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const x = i / 120;
    pts.push(`${i ? "L" : "M"}${toX(x).toFixed(1)} ${toY(priceAt(x)).toFixed(1)}`);
  }
  return pts.join(" ");
})();

const MAX_SPEED = 2.6;
const MAX_ACCEL = 18;

function readMotion(x: number): { trend: PriceTrend; pace: PricePace; label: string } {
  const v = speedAt(x);
  const a = accelAt(x);
  const trend: PriceTrend = Math.abs(v) < 0.12 ? "flat" : v > 0 ? "rising" : "falling";
  const pace: PricePace = trend === "flat" ? "steady" : Math.abs(a) < 1.2 ? "steady" : Math.sign(a) === Math.sign(v) ? "speeding_up" : "slowing_down";
  return { trend, pace, label: describePriceMotion(trend, pace) };
}

function Gauge({ label, value, max, plus, minus }: { label: string; value: number; max: number; plus: string; minus: string }) {
  const share = Math.max(-1, Math.min(1, value / max));
  const half = 50;
  const width = Math.abs(share) * half;
  return (
    <div className="flex items-center gap-2 text-[12px]">
      <span className="hand text-[14px] w-[78px] sm:w-[92px] shrink-0">{label}</span>
      <span className="mono text-[10px] text-ink-3 w-[46px] text-right shrink-0">{minus}</span>
      <div className="relative h-3 flex-1 border border-ink/40 rounded-[3px] bg-sheet overflow-hidden">
        <div className="absolute top-0 bottom-0 border-l border-dashed border-ink/50" style={{ left: "50%" }} />
        <div
          className={`absolute top-[2px] bottom-[2px] ${share >= 0 ? "bg-green/70" : "bg-red/70"}`}
          style={{ left: `${share >= 0 ? half : half - width}%`, width: `${width}%` }}
        />
      </div>
      <span className="mono text-[10px] text-ink-3 w-[46px] shrink-0">{plus}</span>
    </div>
  );
}

export default function PriceMotionScene() {
  const box = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0.62);

  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let start = 0;
    let visible = false;
    const tick = (now: number) => {
      if (!start) start = now - 0.62 * LOOP_MS;
      const t = ((now - start) % LOOP_MS) / LOOP_MS;
      setX(0.04 + 0.92 * t);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    watcher.observe(el);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const px = toX(x);
  const py = toY(priceAt(x));
  const v = speedAt(x);
  const a = accelAt(x);
  // Tangent direction in screen space.
  const dxs = W - 2 * PAD_X;
  const dys = -(BOTTOM - TOP) * v;
  const len = Math.hypot(dxs, dys) || 1;
  const tx = (dxs / len) * 46;
  const ty = (dys / len) * 46;
  const motion = readMotion(x);
  const tone = motion.trend === "falling" ? (motion.pace === "speeding_up" ? "text-red" : "text-amber") : motion.trend === "rising" ? "text-green" : "text-ink-2";

  return (
    <div ref={box} className="relative sheet ink-box p-4 sm:p-5">
      <div className="flex items-center justify-between mb-1">
        <span className="hand text-[16px]">A token&rsquo;s price, hour by hour</span>
        <span className="mono text-[10px] text-ink-3 border border-ink/30 px-1 rounded-[2px]">SAMPLE</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Sample price line. Right now the price is ${motion.label}.`}>
        <g stroke="currentColor" fill="none" strokeLinecap="round" className="text-ink-3">
          <path d={`M${PAD_X} ${BOTTOM + 6} H${W - PAD_X}`} strokeWidth="1.2" />
          <path d={`M${PAD_X} ${TOP - 4} V${BOTTOM + 6}`} strokeWidth="1.2" />
        </g>
        <text x={W - PAD_X} y={BOTTOM + 20} textAnchor="end" className="mono" fontSize="9" fill="currentColor" opacity="0.6">
          time
        </text>
        <text x={PAD_X + 4} y={TOP + 2} className="mono" fontSize="9" fill="currentColor" opacity="0.6">
          price
        </text>
        {/* the whole path, faint, and the part already travelled, in ink */}
        <path d={PATH} fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2" strokeDasharray="3 5" />
        <clipPath id="pm-done">
          <rect x="0" y="0" width={px} height={H} />
        </clipPath>
        <path d={PATH} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" clipPath="url(#pm-done)" className="text-ink" />
        {/* speed: the tangent at the dot */}
        <line x1={px - tx} y1={py - ty} x2={px + tx} y2={py + ty} stroke="currentColor" strokeWidth="2" className={tone} strokeDasharray="6 4" />
        <circle cx={px + tx} cy={py + ty} r="2.6" fill="currentColor" className={tone} />
        <circle cx={px} cy={py} r="6" fill="var(--sheet)" stroke="currentColor" strokeWidth="2" className="text-ink" />
        <text x={Math.min(W - 70, px + 10)} y={Math.max(TOP + 10, py - 12)} className={`hand ${tone}`} fontSize="13" fill="currentColor">
          dP/dt
        </text>
      </svg>
      <p className={`hand text-[19px] leading-tight mt-1 ${tone}`} aria-live="off">
        Right now: {motion.label}
      </p>
      <div className="flex flex-col gap-1.5 mt-2">
        <Gauge label="Speed" value={v} max={MAX_SPEED} minus="falling" plus="rising" />
        <Gauge label="Acceleration" value={a} max={MAX_ACCEL} minus="pulling down" plus="pulling up" />
      </div>
    </div>
  );
}

/** The two formulas, small, each beside what it means. */
export function PriceMotionFormulas() {
  return (
    <div className="fall mt-5 flex flex-col gap-2.5" style={{ ["--d" as string]: "180ms", ["--tilt" as string]: "0deg" }}>
      <div className="ink-box-soft bg-note/50 px-3 py-2">
        <p className="mono text-[12px] sm:text-[12.5px] text-ink break-words">
          speed&nbsp;&nbsp;v = dP/dt &asymp; (P<sub>t</sub> &minus; P<sub>t&minus;1</sub>) / &Delta;t
        </p>
        <p className="text-[13.5px] text-ink-2 mt-0.5">How fast the price is moving right now, and which way.</p>
      </div>
      <div className="ink-box-soft bg-note/50 px-3 py-2">
        <p className="mono text-[12px] sm:text-[12.5px] text-ink break-words">
          acceleration&nbsp;&nbsp;a = d&sup2;P/dt&sup2; &asymp; (P<sub>t</sub> &minus; 2P<sub>t&minus;1</sub> + P<sub>t&minus;2</sub>) / &Delta;t&sup2;
        </p>
        <p className="text-[13.5px] text-ink-2 mt-0.5">Whether that move is speeding up or running out of steam.</p>
      </div>
    </div>
  );
}
