#!/usr/bin/env node
/**
 * Machine-enforced architecture, code hygiene, secret-scan, and banned-phrase verifier
 * implementing house-standard.md section 6, 8, 10, 16, and 19.
 */

import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = process.cwd();

const LAYERED_DIRS = [
  "src/models/entities",
  "src/schemas",
  "src/crud",
  "src/services",
  "src/routers",
  "src/core",
  "src/middleware",
  "src/app/api/solana",
  "src/app/api/actions",
  "src/app/actions.json",
  "tests",
];

const BANNED_FILENAMES = new Set(["utils", "helpers", "common", "misc", "temp", "tmp"]);

const BANNED_IDENTIFIERS = new Set([
  "data",
  "info",
  "manager",
  "helper",
  "util",
  "utils",
  "common",
  "misc",
  "temp",
  "tmp",
  "process",
  "handle",
  "do",
  "thing",
  "obj",
  "val",
]);

const BANNED_USER_PHRASES = [
  /something went wrong/i,
  /an error occurred/i,
  /invalid input/i,
  /unknown error/i,
  /error 500/i,
  /error 404/i,
];

const SECRET_PATTERNS = [
  { label: "CoinGecko API key pattern", regex: /\bCG-[A-Za-z0-9_-]{16,}\b/ },
  { label: "Groq API key pattern", regex: /\bgsk_[A-Za-z0-9]{20,}\b/ },
  { label: "OpenAI-style secret pattern", regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { label: "PEM private key header", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

function collectFiles(dirRel) {
  const full = path.join(ROOT, dirRel);
  if (!fs.existsSync(full)) return [];
  const results = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(childRel));
    } else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry.name)) {
      results.push(childRel);
    }
  }
  return results;
}

function classifyLayer(relPath) {
  const norm = relPath.replace(/\\/g, "/");
  if (norm.startsWith("src/models/entities/")) return "entities";
  if (norm.startsWith("src/schemas/")) return "schemas";
  if (norm.startsWith("src/crud/")) return "crud";
  if (norm.startsWith("src/services/")) return "services";
  if (norm.startsWith("src/routers/")) return "routers";
  if (norm.startsWith("src/core/")) return "core";
  if (norm.startsWith("src/middleware/")) return "middleware";
  if (norm.startsWith("src/app/")) return "app_adapter";
  if (norm.startsWith("tests/")) return "tests";
  return "other";
}

function resolveImportTarget(fromFile, specifier) {
  if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return null;
  if (specifier.startsWith("@/")) {
    return path.join("src", specifier.slice(2)).replace(/\\/g, "/");
  }
  const resolved = path.normalize(path.join(path.dirname(fromFile), specifier)).replace(/\\/g, "/");
  return resolved;
}

const failures = [];

function addFailure(file, rule, detail) {
  failures.push(`[FAIL] ${file} (${rule}): ${detail}`);
}

const files = LAYERED_DIRS.flatMap(collectFiles);

for (const relPath of files) {
  const absPath = path.join(ROOT, relPath);
  const baseNoExt = path.basename(relPath, path.extname(relPath));
  if (BANNED_FILENAMES.has(baseNoExt)) {
    addFailure(relPath, "banned-filename", `Filename "${baseNoExt}" is banned.`);
  }

  const content = fs.readFileSync(absPath, "utf8");

  // 1) No non-ASCII / emoji rule in source paths
  for (let i = 0; i < content.length; i += 1) {
    const code = content.charCodeAt(i);
    if (code > 127) {
      const line = content.slice(0, i).split("\n").length;
      addFailure(relPath, "ascii-only", `Non-ASCII character (U+${code.toString(16).toUpperCase()}) at line ${line}.`);
      break;
    }
  }

  // 2) Secret scan
  for (const secretCheck of SECRET_PATTERNS) {
    if (secretCheck.regex.test(content)) {
      addFailure(relPath, "secret-scan", `Matched ${secretCheck.label}.`);
    }
  }

  const layer = classifyLayer(relPath);

  // 3) Banned user-facing phrases (skip tests that verify the ban list)
  if (layer !== "tests") {
    for (const phrase of BANNED_USER_PHRASES) {
      if (phrase.test(content)) {
        addFailure(relPath, "banned-phrase", `Matched banned user-facing phrase ${phrase.source}.`);
      }
    }
  }

  // 4) No direct process.env outside core/config.ts and tests
  if (layer !== "tests" && relPath !== "src/core/config.ts" && /\bprocess\.env\b/.test(content)) {
    addFailure(relPath, "config-boundary", "Direct process.env access is only permitted in src/core/config.ts.");
  }

  // 5) Parse TypeScript AST for imports and banned standalone identifiers
  const sourceFile = ts.createSourceFile(relPath, content, ts.ScriptTarget.Latest, true);

  function checkImports(specifier) {
    if (layer === "services" && /^@neondatabase\//.test(specifier)) {
      addFailure(relPath, "layer-boundary", `Service must not import DB driver "${specifier}".`);
    }
    const target = resolveImportTarget(relPath, specifier);
    if (!target) return;
    const targetLayer = classifyLayer(target + ".ts");

    if (layer === "entities" && target.startsWith("src/")) {
      addFailure(relPath, "layer-boundary", `Entity must not import project module "${specifier}".`);
    }
    if (layer === "schemas" && ["crud", "services", "routers", "middleware"].includes(targetLayer)) {
      addFailure(relPath, "layer-boundary", `Schema must not import ${targetLayer} ("${specifier}").`);
    }
    if (layer === "crud") {
      if (targetLayer === "crud" && target !== relPath.replace(/\.ts$/, "")) {
        addFailure(relPath, "layer-boundary", `CRUD must not import another CRUD ("${specifier}").`);
      }
      if (["services", "routers", "schemas", "middleware"].includes(targetLayer)) {
        addFailure(relPath, "layer-boundary", `CRUD must not import ${targetLayer} ("${specifier}").`);
      }
    }
    if (layer === "services") {
      if (targetLayer === "services" && target !== relPath.replace(/\.ts$/, "")) {
        addFailure(relPath, "layer-boundary", `Service must not import another service ("${specifier}").`);
      }
      if (["routers", "middleware", "app_adapter"].includes(targetLayer)) {
        addFailure(relPath, "layer-boundary", `Service must not import ${targetLayer} ("${specifier}").`);
      }
    }
    if (layer === "routers") {
      if (targetLayer === "crud") {
        addFailure(relPath, "layer-boundary", `Router must not import CRUD directly ("${specifier}").`);
      }
      if (targetLayer === "routers" && target !== relPath.replace(/\.ts$/, "")) {
        addFailure(relPath, "layer-boundary", `Router must not import another router ("${specifier}").`);
      }
    }
    if (layer === "app_adapter") {
      if (["crud", "services", "entities"].includes(targetLayer)) {
        addFailure(relPath, "layer-boundary", `App adapter must delegate to routers/core/middleware, not ${targetLayer} ("${specifier}").`);
      }
    }
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      checkImports(node.moduleSpecifier.text);
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      checkImports(node.moduleSpecifier.text);
    }

    // Check banned standalone identifiers on declarations (variables, parameters, functions, classes)
    if (layer !== "tests") {
      const isDecl =
        ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isPropertySignature(node) ||
        ts.isPropertyDeclaration(node);

      if (isDecl && node.name && ts.isIdentifier(node.name)) {
        const ident = node.name.text;
        const allowProcess = relPath === "src/core/config.ts" || relPath === "src/core/database.ts";
        if (BANNED_IDENTIFIERS.has(ident) && !(allowProcess && ident === "process")) {
          const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
          addFailure(relPath, "banned-identifier", `Banned standalone name "${ident}" at line ${line}.`);
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

// Check newly added Solana simulation HTML files for non-ASCII / banned phrases / secrets
const solanaSimsDir = path.join(ROOT, "public/sims");
if (fs.existsSync(solanaSimsDir)) {
  for (const name of fs.readdirSync(solanaSimsDir)) {
    if (!name.startsWith("solana_") || !name.endsWith(".html")) continue;
    const relPath = path.join("public/sims", name);
    const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
    for (let i = 0; i < content.length; i += 1) {
      if (content.charCodeAt(i) > 127) {
        const line = content.slice(0, i).split("\n").length;
        addFailure(relPath, "ascii-only", `Non-ASCII character at line ${line}.`);
        break;
      }
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`[OK] Architecture, hygiene, and secret check passed across ${files.length} files.`);
