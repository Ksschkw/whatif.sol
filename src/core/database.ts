/**
 * Database lifecycle helper for the new Solana Consumer domain entities.
 * Uses local JSON storage in .data/ when DATABASE_URL is absent, or Neon Postgres when configured.
 */

import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

export interface SnapshotStoragePaths {
  readonly dataDirectory: string;
  readonly snapshotFile: string;
}

/**
 * Resolve storage paths confined inside the workspace .data directory.
 * Takes optional base directory override (used in isolated tests).
 * Returns SnapshotStoragePaths.
 */
export function resolveSnapshotStorage(
  baseDirectory?: string,
  isServerless = false,
): SnapshotStoragePaths {
  const effectiveBase = baseDirectory ?? (isServerless ? path.join(os.tmpdir(), "whatif-sol-data") : process.cwd());
  const safeBase = path.resolve(effectiveBase);
  const dataDirectory = path.join(safeBase, ".data");
  return {
    dataDirectory,
    snapshotFile: path.join(dataDirectory, "solana_snapshots.json"),
  };
}

/**
 * Ensure the local snapshot directory exists before reads or writes.
 * Takes SnapshotStoragePaths. Returns resolved directory path.
 */
export async function ensureSnapshotDirectory(storagePaths: SnapshotStoragePaths): Promise<string> {
  await fs.mkdir(storagePaths.dataDirectory, { recursive: true });
  return storagePaths.dataDirectory;
}
