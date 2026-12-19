import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { indexDirectory, trigramsOf, isIndexableFile } from "../src/indexer.ts";

test("trigramsOf produces lowercase 3-char windows", () => {
  const tris = trigramsOf("Hello");
  assert.deepEqual([...tris].sort(), ["ell", "hel", "llo"]);
});

test("isIndexableFile accepts source and docs, rejects binaries", () => {
  assert.equal(isIndexableFile("a.ts"), true);
  assert.equal(isIndexableFile("README"), true);
  assert.equal(isIndexableFile("image.png"), false);
  assert.equal(isIndexableFile("archive.zip"), false);
});

test("indexDirectory indexes the sample corpus and survives restart", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "loomsearch-"));
  const dbPath = path.join(tmp, "index.db");
  const corpus = path.resolve("test/corpus");

  const result = indexDirectory({ dbPath, root: corpus });
  assert.ok(result.files >= 3, `expected >=3 files, got ${result.files}`);
  assert.ok(result.trigrams > 0);

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const fileCount = (db.prepare("SELECT COUNT(*) AS c FROM files").get() as { c: number }).c;
  assert.equal(fileCount, result.files);

  const helloFiles = db
    .prepare("SELECT COUNT(DISTINCT file_id) AS c FROM trigrams WHERE trigram = ?")
    .get("hel") as { c: number };
  assert.ok(helloFiles.c >= 2, "expected 'hel' in at least alpha.ts and beta.py");

  db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
