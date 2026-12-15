import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const BANNED_PHRASES = [
  /something went wrong/i,
  /an error occurred/i,
  /invalid input/i,
  /unknown error/i,
  /error 500/i,
  /error 404/i,
];

const SCAN_DIRS = [
  "src/models/entities",
  "src/schemas",
  "src/crud",
  "src/services",
  "src/routers",
  "src/core",
  "src/middleware",
  "src/app/api/solana",
  "src/app/api/actions",
];

function listFiles(relDir: string): string[] {
  const full = path.join(process.cwd(), relDir);
  if (!fs.existsSync(full)) return [];
  const entries = fs.readdirSync(full, { withFileTypes: true });
  const collected: string[] = [];
  for (const entry of entries) {
    const child = path.join(relDir, entry.name);
    if (entry.isDirectory()) collected.push(...listFiles(child));
    else if (/\.(ts|tsx)$/.test(entry.name)) collected.push(child);
  }
  return collected;
}

describe("user-facing message hygiene", () => {
  it("contains zero banned vague phrases in any new layered module", () => {
    const files = SCAN_DIRS.flatMap(listFiles);
    assert.ok(files.length > 0);
    for (const relPath of files) {
      const text = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
      for (const pattern of BANNED_PHRASES) {
        assert.equal(
          pattern.test(text),
          false,
          `File ${relPath} matched banned phrase ${pattern.source}`,
        );
      }
    }
  });
});
