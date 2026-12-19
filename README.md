# loomsearch

Fast local code and text search with a trigram index.

Point it at a folder, build an index once, then search with regex over the whole
tree in milliseconds — like `grep`, but indexed. Matches come back with file,
line, column, and highlighted snippets in a local browser UI.

## How it works

1. **Index** — walk a directory, store each text file's content and a
   lowercase trigram (3-character window) -> file map in SQLite.
2. **Query** — extract required trigrams from the regex, intersect to get
   candidate files, run the real regex only on those candidates.
3. **Correctness invariant** — trigram narrowing must never change results
   vs. brute-force regex over every file (tested).

Complex regexes (alternation, quantifiers, groups) fall back to scanning all
files, so results are always exact.

## Requirements

- Node 22+ (uses the built-in `node:sqlite` module; no native deps)
- A browser for the local UI

## Usage

    node src/cli.ts index <folder> [dbPath]
    node src/cli.ts query <dbPath> <regex>
    node src/cli.ts serve <dbPath> [port]

Example:

    node src/cli.ts index test/corpus /tmp/loom.db
    node src/cli.ts query /tmp/loom.db Hello
    node src/cli.ts serve /tmp/loom.db 4173
    # open http://localhost:4173

## Tests

    npm test            # unit tests (indexer + query equivalence)
    npx playwright test # end-to-end UI test

## Project status

This is a functional starting point: indexer, trigram index, regex query
engine, CLI, local HTTP server, minimal web UI, unit tests, and an E2E test
are all working.

### What's next (ambitious milestones)

1. **Exactness at scale** — differential harness: 200 regex queries over a
   ~1 GB tree, results must match `grep` exactly, every query under 100 ms.
2. **Ranking and relevance** — ranked results by file/term signals, still
   exact.
3. **Incremental reindex and filters** — reindex only changed files; filter
   by language/path; documented memory ceiling.
