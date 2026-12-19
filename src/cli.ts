import path from "node:path";
import { indexDirectory } from "./indexer.ts";
import { query } from "./query.ts";
import { startServer } from "./server.ts";

const [, , command, ...args] = process.argv;

function usage(): void {
  console.error(
    "Usage:\n" +
      "  node src/cli.ts index <root> [dbPath]\n" +
      "  node src/cli.ts query <dbPath> <regex>\n" +
      "  node src/cli.ts serve <dbPath> [port]"
  );
  process.exit(1);
}

if (command === "index") {
  const root = args[0];
  if (!root) usage();
  const dbPath = args[1] ?? path.join(root, ".loomsearch.db");
  const result = indexDirectory({ dbPath, root: path.resolve(root) });
  console.log(`Indexed ${result.files} files (${result.trigrams} trigram entries) -> ${dbPath}`);
} else if (command === "query") {
  const [dbPath, regex] = args;
  if (!dbPath || !regex) usage();
  const result = query(dbPath, regex);
  for (const m of result.matches) {
    console.log(`${m.file}:${m.line}:${m.column}: ${m.text.trim()}`);
  }
  console.log(
    `\n${result.matches.length} matches in ${result.scannedFiles}/${result.candidateFiles} candidate files`
  );
} else if (command === "serve") {
  const [dbPath, portArg] = args;
  if (!dbPath) usage();
  const port = portArg ? Number(portArg) : 4173;
  startServer({ dbPath, port });
} else {
  usage();
}
