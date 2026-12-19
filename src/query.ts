import { DatabaseSync } from "node:sqlite";

export interface Match {
  file: string;
  line: number;
  column: number;
  text: string;
}

export interface QueryResult {
  matches: Match[];
  candidateFiles: number;
  scannedFiles: number;
}

/**
 * Extract a set of required lowercase trigrams from a regex source.
 * We only use literal runs (letters/digits) of length >= 3. If the regex
 * has alternation or optional parts we can't safely narrow, we return null
 * meaning "scan all files".
 */
export function requiredTrigrams(regexSource: string): Set<string> | null {
  // If there is top-level alternation or any quantifier/optional/group that
  // could make a literal optional, bail out and scan everything.
  if (/[|?*+()[\]{}^$\\]/.test(regexSource)) return null;

  const trigrams = new Set<string>();
  const lower = regexSource.toLowerCase();
  for (let i = 0; i + 3 <= lower.length; i++) {
    const tri = lower.slice(i, i + 3);
    if (/^[a-z0-9]{3}$/.test(tri)) trigrams.add(tri);
  }
  return trigrams.size > 0 ? trigrams : null;
}

export function query(dbPath: string, regexSource: string, flags = ""): QueryResult {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const re = new RegExp(regexSource, flags.includes("g") ? flags : flags + "g");

  const required = requiredTrigrams(regexSource);

  let candidateIds: number[] | null = null;
  if (required) {
    const placeholders = [...required].map(() => "?").join(",");
    const rows = db
      .prepare(
        `SELECT file_id FROM trigrams WHERE trigram IN (${placeholders})
         GROUP BY file_id HAVING COUNT(DISTINCT trigram) = ?`
      )
      .all(...required, required.size) as { file_id: number }[];
    candidateIds = rows.map((r) => r.file_id);
  }

  const allFiles = db.prepare("SELECT id, path, content FROM files").all() as {
    id: number;
    path: string;
    content: string;
  }[];

  const toScan =
    candidateIds === null
      ? allFiles
      : allFiles.filter((f) => candidateIds!.includes(f.id));

  const matches: Match[] = [];
  for (const file of toScan) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(file.content)) !== null) {
      const idx = m.index;
      const before = file.content.slice(0, idx);
      const line = before.split("\n").length;
      const column = idx - before.lastIndexOf("\n");
      const lineStart = before.lastIndexOf("\n") + 1;
      const lineEnd = file.content.indexOf("\n", idx);
      const text = file.content.slice(
        lineStart,
        lineEnd === -1 ? file.content.length : lineEnd
      );
      matches.push({ file: file.path, line, column, text });
      if (m[0].length === 0) re.lastIndex++;
    }
  }

  db.close();
  return {
    matches,
    candidateFiles: candidateIds === null ? allFiles.length : candidateIds.length,
    scannedFiles: toScan.length,
  };
}
