/**
 * Persistence for Solana safety attestation and digest snapshots in local JSON storage.
 * Single-entity CRUD boundary; never imports services, schemas, or other CRUD files.
 */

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

export class WalletSnapshotCrud {
  private readonly storagePaths: SnapshotStoragePaths;

  constructor(baseDirectory?: string, isServerless = false) {
    this.storagePaths = resolveSnapshotStorage(baseDirectory, isServerless);
  }

  /**
   * Append a safety attestation snapshot record with an idempotency check by id.
   * Takes SafetyAttestationSnapshot. Returns saved SafetyAttestationSnapshot.
   */
  async createAttestation(snapshot: SafetyAttestationSnapshot): Promise<SafetyAttestationSnapshot> {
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
