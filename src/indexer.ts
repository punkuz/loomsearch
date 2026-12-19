import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface IndexOptions {
  dbPath: string;
  root: string;
  maxFileBytes?: number;
}

const TEXT_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".py", ".md", ".txt", ".json", ".yml", ".yaml",
  ".go", ".rs", ".c", ".h", ".cpp", ".java", ".sql",
  ".html", ".css", ".sh", ".toml", ".ini", ".cfg",
]);

export function isIndexableFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  if (TEXT_EXTENSIONS.has(ext)) return true;
  const base = path.basename(filePath).toLowerCase();
  return base === "readme" || base === "makefile" || base === "dockerfile";
}

export function initDb(dbPath: string): DatabaseSync {
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY,
      path TEXT UNIQUE NOT NULL,
      content TEXT NOT NULL,
      size INTEGER NOT NULL,
      mtime INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS trigrams (
      trigram TEXT NOT NULL,
      file_id INTEGER NOT NULL,
      PRIMARY KEY (trigram, file_id)
    );
    CREATE INDEX IF NOT EXISTS idx_trigrams_trigram ON trigrams(trigram);
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return db;
}

export function trigramsOf(text: string): Set<string> {
  const lower = text.toLowerCase();
  const out = new Set<string>();
  for (let i = 0; i + 3 <= lower.length; i++) {
    out.add(lower.slice(i, i + 3));
  }
  return out;
}

function* walk(dir: string): Generator<string> {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

export function indexDirectory(opts: IndexOptions): { files: number; trigrams: number } {
  const { dbPath, root } = opts;
  const maxBytes = opts.maxFileBytes ?? 5 * 1024 * 1024;
  const db = initDb(dbPath);

  const insertFile = db.prepare(
    "INSERT INTO files (path, content, size, mtime) VALUES (?, ?, ?, ?) " +
    "ON CONFLICT(path) DO UPDATE SET content=excluded.content, size=excluded.size, mtime=excluded.mtime"
  );
  const getFileId = db.prepare("SELECT id FROM files WHERE path = ?");
  const deleteTrigrams = db.prepare("DELETE FROM trigrams WHERE file_id = ?");
  const insertTrigram = db.prepare(
    "INSERT OR IGNORE INTO trigrams (trigram, file_id) VALUES (?, ?)"
  );
  const setMeta = db.prepare(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
  );

  let fileCount = 0;
  let trigramCount = 0;

  db.exec("BEGIN");
  try {
    for (const full of walk(root)) {
      if (!isIndexableFile(full)) continue;
      const stat = fs.statSync(full);
      if (stat.size > maxBytes) continue;

      let content: string;
      try {
        content = fs.readFileSync(full, "utf8");
      } catch {
        continue;
      }
      if (content.includes("\u0000")) continue;

      const rel = path.relative(root, full);
      insertFile.run(rel, content, stat.size, Math.floor(stat.mtimeMs));
      const row = getFileId.get(rel) as { id: number };
      deleteTrigrams.run(row.id);

      for (const t of trigramsOf(content)) {
        insertTrigram.run(t, row.id);
        trigramCount++;
      }
      fileCount++;
    }
    setMeta.run("root", root);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  db.close();
  return { files: fileCount, trigrams: trigramCount };
}
