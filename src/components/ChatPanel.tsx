"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import type { ParamValue } from "@/lib/sims";
import type { LiveContext } from "./SolanaLiveBar";
import { AgentTraceCard, BootstrapCard, Markdown, RecallLine, TestCard, ToolCard } from "./MessageParts";

export type ChatBody = { simId: string; dials: Record<string, ParamValue>; memoryOn: boolean; live?: LiveContext | null };
export type ChatApi = { send: (text: string, body: ChatBody) => void; busy: () => boolean };

type Props = {
  threadId: string;
  initialMessages: UIMessage[];
  simId: string;
  dials: Record<string, ParamValue>;
  memoryOn: boolean;
  /** live numbers loaded on the bench from the live bar, if any */
  live?: LiveContext | null;
  username: string;
  sandbox?: boolean;
  suggestions: string[];
  registerApi: (api: ChatApi | null) => void;
  onSetDials: (o: { simId: string; params: Record<string, ParamValue>; runTest: boolean }) => void;
  onSwitchBench: (simId: string) => void;
  /** The AI built a new bench or changed the current one: load its code and open it. */
  onBenchChanged: (simId: string) => void;
  onMemoryChanged: () => void;
  onAddLocalMemory?: (rule: { kind: "CONSTRAINT" | "INSIGHT" | "WIN"; sentence: string; simId: string }) => void;
  onFinished: () => void;
};

export default function ChatPanel(props: Props) {
  const [transport] = useState(() => new DefaultChatTransport({ api: "/api/chat" }));
  const liveRef = useRef<LiveContext | null>(props.live ?? null);
  useEffect(() => {
    liveRef.current = props.live ?? null;
  }, [props.live]);
  const bodyNow = (): ChatBody => ({ simId: props.simId, dials: props.dials, memoryOn: props.memoryOn, live: liveRef.current });
  /** Every message carries the live context of the bench it is about. */
  const withLive = (b: ChatBody): ChatBody => ({ ...b, live: b.live ?? (liveRef.current?.benchId === b.simId ? liveRef.current : null) });

  const { messages, sendMessage, status, error, stop } = useChat({
    id: props.threadId,
    messages: props.initialMessages,
    transport,
    onFinish: () => props.onFinished(),
  });

  // Apply tool side-effects (dials, bench switches) exactly once per tool call.
  // Tool calls that were already in the thread when it was opened are not re-applied.
  const [applied] = useState(() => {
    const s = new Set<string>();
    for (const m of props.initialMessages) for (const p of m.parts as { toolCallId?: string }[]) if (p.toolCallId) s.add(p.toolCallId);
    return s;
  });
  useEffect(() => {
    for (const m of messages) {
      for (const raw of m.parts) {
        const p = raw as { type: string; state?: string; toolCallId?: string; output?: Record<string, unknown> };
        if (!p.toolCallId || p.state !== "output-available" || applied.has(p.toolCallId)) continue;
        applied.add(p.toolCallId);
        if (p.type === "tool-set_dials" && p.output) {
          props.onSetDials({ simId: String(p.output.simId), params: (p.output.params ?? {}) as Record<string, ParamValue>, runTest: Boolean(p.output.runTest) });
        } else if (
          (p.type === "tool-inspect_solana_token" ||
            p.type === "tool-fetch_pool_ohlcv" ||
            p.type === "tool-quote_fiat_or_rwa" ||
            p.type === "tool-inspect_wallet_exposure") &&
          p.output?.params
        ) {
          const targetSim = String(p.output.simId ?? props.simId);
          if (targetSim !== props.simId) props.onSwitchBench(targetSim);
          props.onSetDials({
            simId: targetSim,
            params: (p.output.params ?? {}) as Record<string, ParamValue>,
            runTest: Boolean(p.output.runTest),
          });
        } else if (p.type === "tool-switch_bench" && p.output) {
          props.onSwitchBench(String(p.output.simId));
        } else if ((p.type === "tool-build_bench" && p.output?.built) || (p.type === "tool-revise_bench" && p.output?.revised)) {
          props.onBenchChanged(String(p.output.simId));
          props.onMemoryChanged();
        } else if (p.type === "tool-remember") {
          props.onMemoryChanged();
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  const [agentBusy, setAgentBusy] = useState(false);
  const busy = status === "submitted" || status === "streaming" || agentBusy;
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const [sandboxNotes, setSandboxNotes] = useState<UIMessage[]>([]);
  const [input, setInput] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const seqRef = useRef(0);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, sandboxNotes, status, agentBusy]);

  async function runLiveAgentTurn(t: string, bodyOverride?: ChatBody) {
    seqRef.current += 1;
    const seq = seqRef.current;
    const userMsg: UIMessage = { id: `ag-u-${seq}`, role: "user", parts: [{ type: "text", text: t }] };
    setSandboxNotes((prev) => [...prev, userMsg]);
    setInput("");
    setAgentBusy(true);
    try {
      const targetSim = bodyOverride?.simId ?? props.simId;
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: t,
          simId: targetSim,
          memoryOn: bodyOverride?.memoryOn ?? props.memoryOn,
          live: liveRef.current?.benchId === targetSim ? liveRef.current : null,
        }),
      });
      const outcome = (await res.json()) as {
        simId?: string;
        dials?: Record<string, ParamValue>;
        runTest?: boolean;
        steps?: Array<{ stepId: string; tool: string; title: string; detail: string; status: "done" | "warn" }>;
        reply?: string;
        rememberRule?: { kind: "CONSTRAINT" | "INSIGHT" | "WIN"; sentence: string };
        error?: string;
      };
      if (!res.ok || outcome.error) {
        throw new Error(outcome.error || "Could not complete live inspection right now.");
      }

      const nextSimId = outcome.simId || targetSim;
      if (nextSimId !== props.simId) {
        props.onSwitchBench(nextSimId);
      }
      if (outcome.dials && Object.keys(outcome.dials).length > 0) {
        props.onSetDials({ simId: nextSimId, params: outcome.dials, runTest: Boolean(outcome.runTest) });
      }
      if (outcome.rememberRule && props.memoryOn && props.onAddLocalMemory) {
        props.onAddLocalMemory({
          kind: outcome.rememberRule.kind,
          sentence: outcome.rememberRule.sentence,
          simId: nextSimId,
        });
      }

      const parts: UIMessage["parts"] = [];
      if (outcome.steps && outcome.steps.length > 0) {
        parts.push({ type: "data-agent", data: { steps: outcome.steps } } as never);
      }
      parts.push({
        type: "text",
        text: outcome.reply || "Live inspection finished and synced to the workbench dials.",
      });
      const botMsg: UIMessage = { id: `ag-a-${seq}`, role: "assistant", parts };
      setSandboxNotes((prev) => [...prev, botMsg]);
    } catch (e) {
      const errMsg: UIMessage = {
        id: `ag-e-${seq}`,
        role: "assistant",
        parts: [
          {
            type: "text",
            text: e instanceof Error ? e.message : "Live CoinGecko lookup paused briefly; adjust dials directly on the workbench.",
          },
        ],
      };
      setSandboxNotes((prev) => [...prev, errMsg]);
    } finally {
      setAgentBusy(false);
    }
  }

  function submit(text: string, bodyOverride?: ChatBody) {
    const t = text.trim();
    if (!t || busy) return;
    if (props.sandbox) {
      void runLiveAgentTurn(t, bodyOverride);
      return;
    }
    sendMessage({ text: t }, { body: bodyOverride ? withLive(bodyOverride) : bodyNow() });
    setInput("");
  }

  useEffect(() => {
    props.registerApi({
      send: (text, body) => {
        if (props.sandbox) void runLiveAgentTurn(text, body);
        else sendMessage({ text }, { body: withLive(body) });
      },
      busy: () => busyRef.current,
    });
    return () => props.registerApi(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendMessage, props.sandbox, props.simId, props.memoryOn]);

  const shownMessages = props.sandbox ? [...messages, ...sandboxNotes] : messages;
  const onlyGreeting = shownMessages.length <= 1;

  return (
    <section className="flex flex-col flex-1 min-h-0">
      <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4 bg-sheet/85">
        {props.threadId.startsWith("demo-") && (
          <div className="ink-box-soft bg-note/70 px-3 py-2 text-[13px] text-ink-2" data-demo="example-banner">
            <span className="hand text-[14px] text-navy">Example conversation.</span> The numbers in it are made-up samples, not live data. Ask about any token (or pick one from Browse more tokens) to get real numbers.
          </div>
        )}
        {shownMessages.map((m) => (
          <Message key={m.id} m={m} username={props.username} />
        ))}
        {busy && <div className="hand text-ink-3 pulse">WhatIf.sol Agent is inspecting live data…</div>}
        {error && (
          <div className="ink-box-soft border-red text-red px-3 py-2 text-[13px] mono">
            {error.message || "Could not reach the assistant right now."} <button className="underline ml-2" onClick={() => location.reload()}>reload</button>
          </div>
        )}
        {onlyGreeting && props.suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-1">
            {props.suggestions.map((s) => (
              <button key={s} onClick={() => submit(s)} className="hand text-[13.5px] px-2.5 py-1 border-[1.5px] border-dashed border-ink/40 rounded hover:border-ink hover:bg-sheet-2 text-left">
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-3 pb-1.5 flex flex-wrap gap-1.5">
        {[
          { label: "Check $JUP", prompt: "Is $JUP safe for a $250 swap?" },
          { label: "LP vs hold", prompt: "Does SOL/USDC LP beat hold if SOL drops 35%?" },
          { label: "EUR to USDC", prompt: "Convert EUR 120 checkout into USDC using live FX" },
        ].map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={busy}
            onClick={() => submit(chip.prompt)}
            className="mono text-[10.5px] px-2 py-0.5 rounded-[3px] border border-navy/35 bg-note/60 text-navy hover:bg-note disabled:opacity-45"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        data-tour="chat"
        className="m-3 mt-0 sheet ink-box flex items-end gap-2 p-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(input);
            }
          }}
          rows={Math.min(5, Math.max(1, input.split("\n").length))}
          placeholder={props.memoryOn ? "What are you building? Or ask “what if…”" : "Memory is off: I won't remember this"}
          className="flex-1 resize-none bg-transparent outline-none text-[15px] px-2 py-1.5 placeholder:text-ink-3"
        />
        {busy ? (
          <button type="button" onClick={stop} className="btn-ink px-3 py-1.5 text-[15px]">
            stop
          </button>
        ) : (
          <button disabled={!input.trim()} className="btn-ink px-3 py-1.5 text-[15px]">
            send ↵
          </button>
        )}
      </form>
    </section>
  );
}

function Message({ m, username }: { m: UIMessage; username: string }) {
  if (m.role === "user") {
    const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    if (text.startsWith("[test]")) return <div className="self-start"><TestCard text={text} /></div>;
    return (
      <div className="self-end max-w-[85%] flex flex-col items-end">
        <span className="hand text-[12px] text-ink-3 mb-0.5">{username}</span>
        <div className="bg-note border border-ink/25 shadow-[2px_2px_0_var(--shadow)] rounded-[2px] px-3 py-2 text-[15px] whitespace-pre-wrap rotate-[0.3deg]">{text}</div>
      </div>
    );
  }
  return (
    <div className="self-start max-w-[95%] w-full">
      <div className="flex items-center gap-2 mb-0.5">
        <span className="hand text-[12px] text-navy">WhatIf.sol</span>
      </div>
      {m.parts.map((part, i) => {
        if (part.type === "text") return part.text.trim() ? <Markdown key={i} text={part.text} /> : null;
        if (part.type === "data-bootstrap") return <BootstrapCard key={i} data={part.data as never} />;
        if (part.type === "data-memory") return <RecallLine key={i} data={part.data as never} />;
        if (part.type === "data-agent") {
          const payload = (part as { data?: { steps?: ReadonlyArray<{ stepId: string; tool: string; title: string; detail: string; status: "done" | "warn" }> } }).data;
          return payload?.steps ? <AgentTraceCard key={i} steps={payload.steps} /> : null;
        }
        if (part.type.startsWith("tool-")) return <ToolCard key={i} part={part as never} />;
        return null;
      })}
    </div>
  );
}
