/**
 * Persistence for Solana safety attestation snapshots (one row per Blink receipt).
 * Postgres (table safety_attestations, created on first use) when a database URL is set,
 * otherwise local JSON storage in .data/.
 * Single-entity CRUD boundary; never imports services, schemas, or other CRUD files.
 */

import { neon } from "@neondatabase/serverless";
import { promises as fs } from "node:fs";
import { ensureSnapshotDirectory, resolveSnapshotStorage, type SnapshotStoragePaths } from "../core/database.ts";

export interface SafetyAttestationSnapshot {
  readonly id: string;
  readonly walletAddress: string;
  readonly tokenAddress: string;
  readonly safetyGrade: string;
  readonly correlationId: string;
  readonly createdAtIso: string;
}

type SqlClient = ReturnType<typeof neon>;

type AttestationRow = {
  id: string;
  wallet_address: string;
  token_address: string;
  safety_grade: string;
  correlation_id: string;
  created_at: string | Date;
};

export class WalletSnapshotCrud {
  private readonly storagePaths: SnapshotStoragePaths;
  private readonly sql: SqlClient | null;
  private schemaReady: Promise<void> | null = null;

  constructor(baseDirectory?: string, isServerless = false, databaseUrl = "") {
    this.storagePaths = resolveSnapshotStorage(baseDirectory, isServerless);
    this.sql = databaseUrl ? neon(databaseUrl) : null;
  }

  /** Which store is in use: "postgres" or "file". */
  get backend(): "postgres" | "file" {
    return this.sql ? "postgres" : "file";
  }

  private async ensureTable(sql: SqlClient): Promise<void> {
    this.schemaReady ??= (async () => {
      await sql`CREATE TABLE IF NOT EXISTS safety_attestations (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        token_address TEXT NOT NULL,
        safety_grade TEXT NOT NULL,
        correlation_id TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS safety_attestations_wallet_idx ON safety_attestations(wallet_address, created_at DESC)`;
    })();
    try {
      await this.schemaReady;
    } catch (err) {
      this.schemaReady = null;
      throw err;
    }
  }

  /**
   * Append a safety attestation snapshot record with an idempotency check by id.
   * Takes SafetyAttestationSnapshot. Returns saved SafetyAttestationSnapshot.
   */
  async createAttestation(snapshot: SafetyAttestationSnapshot): Promise<SafetyAttestationSnapshot> {
    if (this.sql) {
      const sql = this.sql;
      await this.ensureTable(sql);
      await sql`INSERT INTO safety_attestations (id, wallet_address, token_address, safety_grade, correlation_id, created_at)
        VALUES (${snapshot.id}, ${snapshot.walletAddress}, ${snapshot.tokenAddress}, ${snapshot.safetyGrade}, ${snapshot.correlationId}, ${snapshot.createdAtIso})
        ON CONFLICT (id) DO NOTHING`;
      return snapshot;
    }
    await ensureSnapshotDirectory(this.storagePaths);
    const existingList = await this.listByWallet(snapshot.walletAddress, 200);
    const duplicate = existingList.find((item) => item.id === snapshot.id);
    if (duplicate) return duplicate;

    const allRows = await this.readAll();
    const updated = [snapshot, ...allRows].slice(0, 500);
    await fs.writeFile(this.storagePaths.snapshotFile, JSON.stringify(updated, null, 2), "utf8");
    return snapshot;
  }

  /**
   * List recent safety attestations for a specific Solana wallet address (bounded pagination).
   * Takes walletAddress and bounded limit. Returns SafetyAttestationSnapshot array.
   */
  async listByWallet(walletAddress: string, limit = 20): Promise<readonly SafetyAttestationSnapshot[]> {
    const safeLimit = Math.max(1, Math.min(200, limit));
    if (this.sql) {
      const sql = this.sql;
      await this.ensureTable(sql);
      const rows = (await sql`SELECT * FROM safety_attestations WHERE wallet_address = ${walletAddress}
        ORDER BY created_at DESC LIMIT ${safeLimit}`) as AttestationRow[];
      return rows.map((r) => ({
        id: r.id,
        walletAddress: r.wallet_address,
        tokenAddress: r.token_address,
        safetyGrade: r.safety_grade,
        correlationId: r.correlation_id,
        createdAtIso: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      }));
    }
    const allRows = await this.readAll();
    return allRows.filter((item) => item.walletAddress === walletAddress).slice(0, safeLimit);
  }

  private async readAll(): Promise<SafetyAttestationSnapshot[]> {
    try {
      const rawContent = await fs.readFile(this.storagePaths.snapshotFile, "utf8");
      const parsed = JSON.parse(rawContent);
      return Array.isArray(parsed) ? (parsed as SafetyAttestationSnapshot[]) : [];
    } catch {
      return [];
    }
  }
}
