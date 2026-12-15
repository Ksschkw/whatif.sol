import "server-only";
import { neon } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

/**
 * Tiny persistence layer: users, chat threads, AI-built benches, and "My checks"
 * (the memlog table: saved rules, results and facts, see memory.ts).
 *
 * Backend: Postgres when DATABASE_URL is set. Without it, a JSON file (.data/ locally).
 * On Vercel the only writable disk is /tmp, which is wiped on every cold start, so in production
 * set DATABASE_URL. With DATABASE_URL set on Vercel there is no silent fallback to /tmp: a
 * database error is thrown and logged, so saved checks are never quietly written somewhere temporary.
 */

export type User = {
  id: string;
  username: string;
  pass_hash: string;
  created_at: string;
};

export type Thread = {
  id: string;
  user_id: string;
  title: string;
  sim_id: string;
  memory_on: boolean;
  messages: unknown[];
  created_at: string;
  updated_at: string;
};

export type MemLog = {
  id: string;
  user_id: string;
  kind: string;
  sim_id: string | null;
  text: string;
  status: string;
  source: string;
  created_at: string;
};

/** An AI-built bench. title = bench name, description = tagline, code = the sim script (see sim-gen.ts). */
export type CustomSim = {
  id: string;
  user_id: string;
  title: string;
  description: string;
  brief: string;
  prompt: string;
  code: string;
  params: unknown[];
  version: number;
  created_at: string;
};

/** Email list sign-ups (landing page and settings). */
export type Subscriber = { email: string; source: string; user_id: string | null; created_at: string };

type Tables = {
  users: User[];
  threads: Thread[];
  memlog: MemLog[];
  custom_sims: CustomSim[];
  subscribers?: Subscriber[];
};

const DATABASE_URL = process.env.DATABASE_URL;

// ---------------------------------------------------------------------------
// Postgres backend
// ---------------------------------------------------------------------------

const sql = DATABASE_URL ? neon(DATABASE_URL) : null;
let schemaReady: Promise<void> | null = null;
let pgDisabled = false;

async function ensureSchema() {
  if (!sql || pgDisabled) return;
  schemaReady ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      pass_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      sim_id TEXT NOT NULL,
      memory_on BOOLEAN NOT NULL DEFAULT true,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS memlog (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      sim_id TEXT,
      text TEXT NOT NULL,
      status TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS custom_sims (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      html TEXT NOT NULL,
      params JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    // v2: custom sims store the generated script + brief (html column kept for old rows)
    await sql`ALTER TABLE custom_sims ADD COLUMN IF NOT EXISTS brief TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE custom_sims ADD COLUMN IF NOT EXISTS prompt TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE custom_sims ADD COLUMN IF NOT EXISTS code TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE custom_sims ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1`;
    await sql`CREATE TABLE IF NOT EXISTS subscribers (
      email TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      user_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS threads_user_idx ON threads(user_id, updated_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS memlog_user_idx ON memlog(user_id, created_at DESC)`;
  })();
  try {
    await schemaReady;
  } catch (err) {
    schemaReady = null;
    throw err;
  }
}

let warnedTmp = false;

async function withBackend<T>(
  pgFn: (client: NonNullable<typeof sql>) => Promise<T>,
  fileFn: () => Promise<T>,
): Promise<T> {
  if (sql && !pgDisabled) {
    try {
      await ensureSchema();
      return await pgFn(sql);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Local dev only: fall back to the file store when the database can't be reached.
      // On Vercel that file would live in /tmp and vanish, so surface the error instead.
      if (!process.env.VERCEL && /fetch failed|ECONN|ENOTFOUND|database|timeout|invalid.*url|connection/i.test(msg)) {
        console.warn("[db] Postgres unreachable, falling back to the local .data/ file store:", msg);
        pgDisabled = true;
        schemaReady = null;
        return await fileFn();
      }
      throw err;
    }
  }
  if (process.env.VERCEL && !warnedTmp) {
    warnedTmp = true;
    console.warn("[db] DATABASE_URL is not set: saving to /tmp, which is wiped when the server restarts. Set DATABASE_URL to keep users, chats and My checks.");
  }
  return await fileFn();
}

export type StorageStatus = {
  storage: "postgres" | "postgres-error" | "file" | "tmp";
  persistent: boolean;
  /** "neon" when DATABASE_URL points at a Neon host, "other" for any other Postgres host. */
  host?: "neon" | "other" | "unreadable";
  /** Rough kind of failure when storage is postgres-error. Never the message itself. */
  reason?: "not-neon" | "network" | "auth" | "missing-database" | "ssl" | "schema" | "permission" | "other";
};

function hostKind(url: string): "neon" | "other" | "unreadable" {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.endsWith(".neon.tech") || host.endsWith(".neon.build") ? "neon" : "other";
  } catch {
    return "unreadable";
  }
}

function failureKind(err: unknown): NonNullable<StorageStatus["reason"]> {
  const e = err as { code?: unknown; message?: unknown } | null;
  const code = typeof e?.code === "string" ? e.code : "";
  const msg = typeof e?.message === "string" ? e.message : String(err);
  if (code === "28P01" || code === "28000" || /password authentication|authentication failed/i.test(msg)) return "auth";
  if (code === "3D000" || /database .* does not exist/i.test(msg)) return "missing-database";
  if (code === "42501" || /permission denied/i.test(msg)) return "permission";
  if (/^42/.test(code) || /column .* does not exist|relation .* does not exist|already exists/i.test(msg)) return "schema";
  if (/ssl|tls|certificate/i.test(msg)) return "ssl";
  if (/fetch failed|ENOTFOUND|ECONN|EAI_AGAIN|timeout|network/i.test(msg)) return "network";
  return "other";
}

/**
 * Where saved data goes right now: "postgres", "postgres-error" (DATABASE_URL set but unusable),
 * "file" (.data/, local dev) or "tmp" (Vercel without DATABASE_URL, wiped on restart).
 */
export async function storageStatus(): Promise<StorageStatus> {
  if (sql && !pgDisabled && DATABASE_URL) {
    const host = hostKind(DATABASE_URL);
    try {
      await ensureSchema();
      await sql`SELECT 1`;
      return { storage: "postgres", persistent: true, host };
    } catch (err) {
      const kind = failureKind(err);
      // The Neon driver talks to Neon over HTTPS, so another Postgres host can't answer it.
      const reason = host === "other" && (kind === "network" || kind === "other") ? "not-neon" : kind;
      console.warn("[db] Postgres check failed:", reason);
      return { storage: "postgres-error", persistent: false, host, reason };
    }
  }
  return process.env.VERCEL ? { storage: "tmp", persistent: false } : { storage: "file", persistent: true };
}

function iso<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const k of ["created_at", "updated_at"]) {
    if (out[k] instanceof Date) out[k] = (out[k] as Date).toISOString();
  }
  return out as T;
}

// ---------------------------------------------------------------------------
// JSON file backend (local dev only — not safe for concurrent serverless use)
// ---------------------------------------------------------------------------

const FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), "whatif-sol-data", "db.json")
  : path.join(process.cwd(), ".data", "db.json");
let fileLock: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<Tables> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return { users: [], threads: [], memlog: [], custom_sims: [] };
  }
}

function withFile<R>(fn: (t: Tables) => R | Promise<R>, write = false): Promise<R> {
  const run = fileLock.then(async () => {
    const t = await readFile();
    const r = await fn(t);
    if (write) {
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      await fs.writeFile(FILE, JSON.stringify(t, null, 2));
    }
    return r;
  });
  fileLock = run.catch(() => undefined);
  return run;
}

const now = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export const db = {
  backend: sql ? "postgres" : "file",

  /** Returns false if the address was already on the list. */
  async addSubscriber(email: string, source: string, userId: string | null): Promise<boolean> {
    return withBackend(
      async (pg) => {
        const rows = await pg`INSERT INTO subscribers (email, source, user_id) VALUES (${email}, ${source}, ${userId})
          ON CONFLICT (email) DO NOTHING RETURNING email`;
        return rows.length > 0;
      },
      () =>
        withFile((t) => {
          t.subscribers ??= [];
          if (t.subscribers.some((x) => x.email === email)) return false;
          t.subscribers.push({ email, source, user_id: userId, created_at: now() });
          return true;
        }, true),
    );
  },

  async getUserByName(username: string): Promise<User | null> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, username, pass_hash, created_at FROM users WHERE username = ${username}`;
        return rows[0] ? iso(rows[0] as User) : null;
      },
      () => withFile((t) => t.users.find((u) => u.username === username) ?? null),
    );
  },

  async getUser(id: string): Promise<User | null> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, username, pass_hash, created_at FROM users WHERE id = ${id}`;
        return rows[0] ? iso(rows[0] as User) : null;
      },
      () => withFile((t) => t.users.find((u) => u.id === id) ?? null),
    );
  },

  async createUser(u: Omit<User, "created_at">): Promise<User> {
    return withBackend(
      async (pg) => {
        const rows = await pg`INSERT INTO users (id, username, pass_hash)
          VALUES (${u.id}, ${u.username}, ${u.pass_hash})
          RETURNING *`;
        return iso(rows[0] as User);
      },
      () =>
        withFile((t) => {
          const user = { ...u, created_at: now() };
          t.users.push(user);
          return user;
        }, true),
    );
  },

  async listThreads(userId: string): Promise<Omit<Thread, "messages">[]> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, user_id, title, sim_id, memory_on, created_at, updated_at
          FROM threads WHERE user_id = ${userId} ORDER BY updated_at DESC LIMIT 100`;
        return rows.map((r) => iso(r as Thread));
      },
      () =>
        withFile((t) =>
          t.threads
            .filter((x) => x.user_id === userId)
            .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            .map(({ messages, ...rest }) => rest),
        ),
    );
  },

  async getThread(userId: string, id: string): Promise<Thread | null> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT * FROM threads WHERE id = ${id} AND user_id = ${userId}`;
        return rows[0] ? iso(rows[0] as Thread) : null;
      },
      () => withFile((t) => t.threads.find((x) => x.id === id && x.user_id === userId) ?? null),
    );
  },

  async createThread(th: Omit<Thread, "created_at" | "updated_at">): Promise<Thread> {
    return withBackend(
      async (pg) => {
        const rows = await pg`INSERT INTO threads (id, user_id, title, sim_id, memory_on, messages)
          VALUES (${th.id}, ${th.user_id}, ${th.title}, ${th.sim_id}, ${th.memory_on}, ${JSON.stringify(th.messages)}::jsonb)
          RETURNING *`;
        return iso(rows[0] as Thread);
      },
      () =>
        withFile((t) => {
          const thread = { ...th, created_at: now(), updated_at: now() };
          t.threads.push(thread);
          return thread;
        }, true),
    );
  },

  async updateThread(
    userId: string,
    id: string,
    patch: Partial<Pick<Thread, "title" | "sim_id" | "memory_on" | "messages">>,
  ) {
    await withBackend(
      async (pg) => {
        const curRows = await pg`SELECT * FROM threads WHERE id = ${id} AND user_id = ${userId}`;
        const cur = curRows[0] ? iso(curRows[0] as Thread) : null;
        if (!cur) return;
        const next = { ...cur, ...patch };
        await pg`UPDATE threads SET title = ${next.title}, sim_id = ${next.sim_id}, memory_on = ${next.memory_on},
          messages = ${JSON.stringify(next.messages)}::jsonb, updated_at = now()
          WHERE id = ${id} AND user_id = ${userId}`;
      },
      () =>
        withFile((t) => {
          const th = t.threads.find((x) => x.id === id && x.user_id === userId);
          if (th) Object.assign(th, patch, { updated_at: now() });
        }, true),
    );
  },

  async deleteThread(userId: string, id: string) {
    await withBackend(
      async (pg) => {
        await pg`DELETE FROM threads WHERE id = ${id} AND user_id = ${userId}`;
      },
      () =>
        withFile((t) => {
          t.threads = t.threads.filter((x) => !(x.id === id && x.user_id === userId));
        }, true),
    );
  },

  async addMemLog(m: Omit<MemLog, "created_at">): Promise<MemLog> {
    return withBackend(
      async (pg) => {
        const rows = await pg`INSERT INTO memlog (id, user_id, kind, sim_id, text, status, source)
          VALUES (${m.id}, ${m.user_id}, ${m.kind}, ${m.sim_id}, ${m.text}, ${m.status}, ${m.source})
          RETURNING id, user_id, kind, sim_id, text, status, source, created_at`;
        return iso(rows[0] as MemLog);
      },
      () =>
        withFile((t) => {
          const row = { ...m, created_at: now() };
          t.memlog.push(row);
          return row;
        }, true),
    );
  },

  async listMemLog(userId: string, limit = 200): Promise<MemLog[]> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, user_id, kind, sim_id, text, status, source, created_at FROM memlog WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT ${limit}`;
        return rows.map((r) => iso(r as MemLog));
      },
      () =>
        withFile((t) =>
          t.memlog
            .filter((x) => x.user_id === userId)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, limit),
        ),
    );
  },

  async createCustomSim(s: Omit<CustomSim, "created_at" | "version">): Promise<CustomSim> {
    return withBackend(
      async (pg) => {
        const rows = await pg`INSERT INTO custom_sims (id, user_id, title, description, html, brief, prompt, code, params)
          VALUES (${s.id}, ${s.user_id}, ${s.title}, ${s.description}, '', ${s.brief}, ${s.prompt}, ${s.code}, ${JSON.stringify(s.params)}::jsonb)
          RETURNING id, user_id, title, description, brief, prompt, code, params, version, created_at`;
        return iso(rows[0] as CustomSim);
      },
      () =>
        withFile((t) => {
          const row = { ...s, version: 1, created_at: now() };
          t.custom_sims.push(row);
          return row;
        }, true),
    );
  },

  async updateCustomSim(userId: string, id: string, patch: Partial<Pick<CustomSim, "title" | "description" | "brief" | "code" | "params">>) {
    return withBackend(
      async (pg) => {
        const curRows = await pg`SELECT id, user_id, title, description, brief, prompt, code, params, version, created_at
          FROM custom_sims WHERE id = ${id} AND user_id = ${userId}`;
        const cur = curRows[0] ? iso(curRows[0] as CustomSim) : null;
        if (!cur) return null;
        const n = { ...cur, ...patch };
        const rows = await pg`UPDATE custom_sims SET title = ${n.title}, description = ${n.description}, brief = ${n.brief},
            code = ${n.code}, params = ${JSON.stringify(n.params)}::jsonb, version = version + 1
          WHERE id = ${id} AND user_id = ${userId}
          RETURNING id, user_id, title, description, brief, prompt, code, params, version, created_at`;
        return rows[0] ? iso(rows[0] as CustomSim) : null;
      },
      () =>
        withFile((t) => {
          const row = t.custom_sims.find((x) => x.id === id && x.user_id === userId);
          if (!row) return null;
          Object.assign(row, patch, { version: (row.version ?? 1) + 1 });
          return row;
        }, true),
    );
  },

  async getCustomSim(userId: string, id: string): Promise<CustomSim | null> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, user_id, title, description, brief, prompt, code, params, version, created_at
          FROM custom_sims WHERE id = ${id} AND user_id = ${userId}`;
        return rows[0] ? iso(rows[0] as CustomSim) : null;
      },
      () => withFile((t) => t.custom_sims.find((x) => x.id === id && x.user_id === userId) ?? null),
    );
  },

  async listCustomSims(userId: string): Promise<Omit<CustomSim, "code">[]> {
    return withBackend(
      async (pg) => {
        const rows = await pg`SELECT id, user_id, title, description, brief, prompt, params, version, created_at
          FROM custom_sims WHERE user_id = ${userId} ORDER BY created_at DESC`;
        return rows.map((r) => iso(r as CustomSim));
      },
      () =>
        withFile((t) =>
          t.custom_sims
            .filter((x) => x.user_id === userId)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            .map(({ code, ...rest }) => rest),
        ),
    );
  },
};
