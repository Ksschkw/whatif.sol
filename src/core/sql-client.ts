/**
 * One SQL client for any Postgres DATABASE_URL.
 *
 * Neon hosts use Neon's HTTPS driver (fast on serverless). Every other Postgres host
 * (Supabase, Render, Railway, Aiven, a self-hosted server...) uses the standard `pg` driver
 * over a small shared connection pool. Both are called the same way, as a tagged template:
 *
 *   const rows = await sql`SELECT * FROM users WHERE id = ${id}`;
 *
 * Values are always sent as query parameters, never pasted into the SQL text.
 */

import { neon } from "@neondatabase/serverless";
import { Pool, type PoolConfig } from "pg";

export type SqlRow = Record<string, unknown>;
export type SqlClient = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<SqlRow[]>;

export function isNeonUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.endsWith(".neon.tech") || host.endsWith(".neon.build");
  } catch {
    return false;
  }
}

/** Turn a tagged template into "$1, $2..." SQL text plus a values array. */
export function toParameterized(strings: TemplateStringsArray, values: unknown[]): { text: string; values: unknown[] } {
  let text = strings[0] ?? "";
  for (let i = 1; i < strings.length; i++) text += `$${i}` + strings[i];
  return { text, values };
}

/**
 * Pool settings for a non-Neon URL. The sslmode in the URL is read here and removed, because
 * the pg driver would otherwise treat "require" as full certificate checking, which many hosted
 * databases with their own certificates fail. Local hosts and sslmode=disable connect without SSL;
 * sslmode=verify-full keeps full checking; anything else uses encrypted SSL.
 */
export function poolConfig(url: string): PoolConfig {
  let connectionString = url;
  let ssl: PoolConfig["ssl"] = { rejectUnauthorized: false };
  try {
    const u = new URL(url);
    const mode = (u.searchParams.get("sslmode") ?? "").toLowerCase();
    for (const k of ["sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) u.searchParams.delete(k);
    connectionString = u.toString();
    const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname.toLowerCase());
    if (mode === "disable" || (local && mode === "")) ssl = false;
    else if (mode === "verify-full" || mode === "verify-ca") ssl = true;
  } catch {
    // leave the URL as given; pg reports a clear error if it is malformed
  }
  return { connectionString, ssl, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 };
}

const pools = ((globalThis as { __whatifPgPools?: Map<string, Pool> }).__whatifPgPools ??= new Map());

export function makeSqlClient(url: string): SqlClient {
  if (isNeonUrl(url)) {
    const n = neon(url);
    return async (strings, ...values) => (await n(strings, ...values)) as SqlRow[];
  }
  return async (strings, ...values) => {
    let pool = pools.get(url);
    if (!pool) {
      pool = new Pool(poolConfig(url));
      // An idle client dropping its connection must not crash the server.
      pool.on("error", (err: Error) => console.warn("[db] idle Postgres connection closed:", err.message));
      pools.set(url, pool);
    }
    const q = toParameterized(strings, values);
    const res = await pool.query(q.text, q.values);
    return res.rows as SqlRow[];
  };
}
