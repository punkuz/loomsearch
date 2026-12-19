import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { indexDirectory } from "../src/indexer.ts";
import { query, requiredTrigrams } from "../src/query.ts";

function setup(): { dbPath: string; cleanup: () => void } {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "loomsearch-q-"));
  const dbPath = path.join(tmp, "index.db");
  indexDirectory({ dbPath, root: path.resolve("test/corpus") });
  return { dbPath, cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

function bruteForce(dbPath: string, regexSource: string) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const files = db.prepare("SELECT path, content FROM files").all() as {
    path: string;
    content: string;
  }[];
  const re = new RegExp(regexSource, "g");
  const out: { file: string; line: number; column: number }[] = [];
  for (const f of files) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(f.content)) !== null) {
      const before = f.content.slice(0, m.index);
      out.push({
        file: f.path,
        line: before.split("\n").length,
        column: m.index - before.lastIndexOf("\n"),
      });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  db.close();
  return out;
}

test("requiredTrigrams bails on complex regex, narrows on literals", () => {
  assert.deepEqual([...requiredTrigrams("hello")!].sort(), ["ell", "hel", "llo"]);
  assert.equal(requiredTrigrams("a|b"), null);
  assert.equal(requiredTrigrams("hel+o"), null);
  assert.equal(requiredTrigrams("ab"), null);
});

test("trigram narrowing matches brute force on literal queries", () => {
  const { dbPath, cleanup } = setup();
  try {
    const queries = ["Hello", "Goodbye", "trigram", "search"];
    for (const q of queries) {
      const indexed = query(dbPath, q).matches.map((m) => ({
        file: m.file,
        line: m.line,
        column: m.column,
      }));
      const brute = bruteForce(dbPath, q);
      assert.deepEqual(indexed, brute, `mismatch for query: ${q}`);
    }
  } finally {
    cleanup();
  }
});

test("complex regex falls back to scanning all files and still matches", () => {
  const { dbPath, cleanup } = setup();
  try {
    const r = query(dbPath, "Hello|Goodbye");
    assert.equal(r.scannedFiles, r.candidateFiles);
    const brute = bruteForce(dbPath, "Hello|Goodbye");
    assert.deepEqual(
      r.matches.map((m) => ({ file: m.file, line: m.line, column: m.column })),
      brute
    );
    assert.ok(r.matches.length >= 2);
  } finally {
    cleanup();
  }
});
