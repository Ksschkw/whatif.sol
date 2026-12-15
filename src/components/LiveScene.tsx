"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A real bench, running on the page as a picture: the same sketch scene the app shows, in an iframe.
 * It plays its test when it scrolls into view and again every few seconds while you watch, follows the
 * light/dark theme, and takes no clicks (it is a picture, not a control).
 */
export default function LiveScene({
  simId,
  params,
  every = 9000,
  label,
  className = "",
}: {
  simId: string;
  params?: Record<string, unknown>;
  every?: number;
  label: string;
  className?: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const paramsKey = JSON.stringify(params ?? {});

  useEffect(() => {
    const f = frame.current;
    if (!f || !ready) return;
    const post = (msg: unknown) => f.contentWindow?.postMessage(msg, "*");
    const theme = () => post({ type: "SET_THEME", theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light" });
    theme();
    const p = JSON.parse(paramsKey) as Record<string, unknown>;
    if (Object.keys(p).length) post({ type: "UPDATE_PARAMS", params: p });
    const mo = new MutationObserver(theme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearInterval(timer);
        if (!e.isIntersecting) return;
        post({ type: "RUN_TEST" });
        if (!still) timer = setInterval(() => post({ type: "RUN_TEST" }), every);
      },
      { threshold: 0.35 },
    );
    io.observe(f);
    return () => {
      io.disconnect();
      mo.disconnect();
      clearInterval(timer);
    };
  }, [ready, paramsKey, every]);

  return (
    <iframe
      ref={frame}
      src={`/sims/${simId}.html`}
      title={label}
      aria-label={label}
      loading="lazy"
      tabIndex={-1}
      onLoad={() => setReady(true)}
      className={`block w-full border-0 pointer-events-none bg-transparent ${className}`}
      sandbox="allow-scripts"
    />
  );
}
