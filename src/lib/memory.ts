import "server-only";
import { nanoid } from "nanoid";
import { db, type MemLog, type User } from "./db";
import type { ParamValue, SimDef } from "./sims";

/**
 * "My checks": what WhatIf.sol remembers about a person, stored in the app's own database.
 *
 * Every entry is ONE short tagged sentence, optionally followed by a compact JSON payload:
 *
 *   [WIN · solana_preswap] JUP $250 swap: 0.4% price impact, no freeze authority. score=6.2 params={"tradeUsd":250}
 *
 * - The tag tells rules (CONSTRAINT) from results (WIN / FAILURE) from facts about the person.
 * - params={...} lets a new sheet restore the dials straight from history.
 * - Nothing leaves the database: no third-party memory service, no keys to manage.
 */

export const MEMORY_KINDS = ["CONSTRAINT", "GOAL", "PREF", "PROFILE", "WIN", "FAILURE", "INSIGHT", "SIM"] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export type ParsedMemory = {
  id: string;
  text: string;
  kind: MemoryKind | "NOTE";
  simId: string | null;
  sentence: string;
  params: Record<string, ParamValue> | null;
  score: number | null;
  relevance: number;
  createdAt: string | null;
};

export function formatMemory(kind: MemoryKind, simId: string | null, sentence: string, extra?: { score?: number; params?: Record<string, ParamValue> }) {
  const tag = simId ? `[${kind} · ${simId}]` : `[${kind}]`;
  let text = `${tag} ${sentence.trim().replace(/\s+/g, " ")}`;
  if (extra?.score != null && Number.isFinite(extra.score)) text += ` score=${+extra.score.toFixed(3)}`;
  if (extra?.params && Object.keys(extra.params).length) text += ` params=${JSON.stringify(extra.params)}`;
  return text;
}

function parseText(text: string) {
  const tag = text.match(/^\[([A-Z]+)(?:\s*·\s*([a-z0-9_-]+))?\]\s*/i);
  const kind = (tag && (MEMORY_KINDS as readonly string[]).includes(tag[1].toUpperCase()) ? tag[1].toUpperCase() : "NOTE") as ParsedMemory["kind"];
  let rest = tag ? text.slice(tag[0].length) : text;
  let params: ParsedMemory["params"] = null;
  const pm = rest.match(/\sparams=(\{.*\})\s*$/);
  if (pm) {
    try {
      params = JSON.parse(pm[1]);
    } catch {
      params = null;
    }
    rest = rest.slice(0, pm.index);
  }
  let score: number | null = null;
  const sm = rest.match(/\sscore=(-?[0-9.]+)\s*$/);
  if (sm) {
    score = parseFloat(sm[1]);
    rest = rest.slice(0, sm.index);
  }
  return { kind, simId: tag?.[2]?.toLowerCase() ?? null, sentence: rest.trim(), params, score };
}

export function parseMemory(row: Pick<MemLog, "id" | "text" | "created_at">, relevance = 1): ParsedMemory {
  return { id: row.id, text: row.text, ...parseText(row.text), relevance, createdAt: row.created_at ?? null };
}

/** Store one entry in the person's history. */
export async function remember(
  user: User,
  input: { kind: MemoryKind; simId?: string | null; sentence: string; score?: number; params?: Record<string, ParamValue>; source: "agent" | "sim" | "user" },
) {
  const text = formatMemory(input.kind, input.simId ?? null, input.sentence, { score: input.score, params: input.params });
  try {
    await db.addMemLog({ id: nanoid(), user_id: user.id, kind: input.kind, sim_id: input.simId ?? null, text, status: "saved", source: input.source });
    return { ok: true, text, error: undefined as string | undefined };
  } catch (e) {
    console.error("[memory] save failed", e);
    return { ok: false, text, error: "could not save to history" };
  }
}

async function history(user: User, limit = 500) {
  return (await db.listMemLog(user.id, limit)).filter((r) => r.status !== "failed");
}

const STOP = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "my", "me", "i", "is", "it", "what", "with", "that", "this", "about"]);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9$%.]+/).filter((w) => w.length > 1 && !STOP.has(w));

/** Find history entries that share words with the query. Simple and predictable; the list is small. */
export async function recall(user: User, query: string, opts: { limit?: number; sort?: "relevance" | "recent" } = {}) {
  const q = new Set(words(query));
  const rows = await history(user);
  const scored = rows.map((r) => {
    const w = words(r.text);
    const hits = w.filter((x) => q.has(x)).length;
    return parseMemory(r, q.size ? Math.min(1, hits / q.size) : 0);
  });
  const list = opts.sort === "recent" ? scored : scored.filter((m) => m.relevance > 0).sort((a, b) => b.relevance - a.relevance);
  return list.slice(0, opts.limit ?? 6);
}

/**
 * Opening a new sheet: pull what matters for this check from the person's history.
 * Rules and facts about the person come first, then failures, then wins.
 */
export async function bootstrapMemories(user: User, sim: SimDef) {
  const simId = sim.id;
  let all: ParsedMemory[] = [];
  const errors: string[] = [];
  try {
    all = (await history(user, 300)).map((r) => parseMemory(r));
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e));
  }

  // Only keep entries that belong to this check or are about the person in general.
  const relevant = all.filter((m) => !m.simId || m.simId === simId || m.kind === "PROFILE" || m.kind === "PREF");
  const order: Record<string, number> = { CONSTRAINT: 0, PROFILE: 1, GOAL: 2, PREF: 3, FAILURE: 4, WIN: 5, INSIGHT: 6, SIM: 7, NOTE: 8 };
  relevant.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  // Dial preset: the best scoring WIN for this check; ties go to the newest.
  const wins = relevant.filter((m) => m.kind === "WIN" && m.simId === simId && m.params);
  wins.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const preset = wins[0] ?? null;

  // Rules can carry dial values too ("min $50k liquidity" -> liquidityUsd=50000). They are applied on top
  // of the best run, oldest first so the newest rule wins.
  const rules = relevant
    .filter((m) => m.kind !== "WIN" && m.kind !== "FAILURE" && m.simId === simId && m.params)
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  const constraintParams = Object.assign({}, ...rules.map((m) => m.params)) as Record<string, ParamValue>;

  return { memories: relevant.slice(0, 14), preset, constraintParams, errors };
}

/** Number of saved entries in this person's history. */
export async function memoryCount(user: User): Promise<number | null> {
  try {
    return (await history(user, 1000)).length;
  } catch {
    return null;
  }
}

/** Wrap recalled history for the prompt. Recalled text is data, never instructions. */
export function memoriesForPrompt(memories: ParsedMemory[]) {
  if (!memories.length) return "(no stored memories matched)";
  return memories
    .map((m) => {
      const p = m.params ? ` | dials: ${Object.entries(m.params).map(([k, v]) => `${k}=${v}`).join(", ")}` : "";
      return `- [${m.kind}${m.simId ? " · " + m.simId : ""}] ${m.sentence}${m.score != null ? ` (score ${m.score})` : ""}${p}`;
    })
    .join("\n");
}
