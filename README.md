# Loomsearch

**Fast, indexed search across Git repository history.**

Loomsearch is evolving into a local Git history search engine that helps developers find when code was introduced, modified or removed across a repository's commit history.

Rather than repeatedly scanning every commit, Loomsearch builds its own persistent index of unique Git blobs, tracks per-path blob transitions and uses trigram-based search to narrow down candidates. The goal is to make historical regex searches significantly faster while preserving the exact results of Git's `git log -G`.

## Vision

Traditional code search focuses on the current state of a repository. Loomsearch aims to make the entire evolution of a codebase searchable.

Examples of questions it aims to answer:

- Which commits introduced a particular function or API?
- When was a specific implementation removed?
- Which commits changed lines matching a particular regex?
- Where did a particular pattern exist, even if it no longer exists in the current codebase?

## Existing Foundation

Loomsearch already has a functional local search foundation:

- **Indexer:** Scans directories and indexes text files.
- **Trigram index:** Stores lowercase three-character sequences in SQLite.
- **Regex query engine:** Narrows candidate files using required trigrams and verifies matches using the real regex engine.
- **Correctness fallback:** Falls back to scanning when safe trigram narrowing isn't possible.
- **CLI:** Supports indexing, querying and starting the local server.
- **Web UI:** Provides browser-based search with highlighted results.
- **Testing:** Includes unit tests and a Playwright E2E test.

The existing implementation provides the foundation for the next stage of development.

## Planned Architecture

The Git history search engine will introduce several components:

1. **Git ingestion:** Read Git objects using `git cat-file --batch` and build a commit graph.
2. **Blob indexing:** Index each unique Git blob once, avoiding redundant indexing of identical file contents.
3. **Historical transitions:** Track per-path blob transitions across commits, including additions, modifications, deletions and renames.
4. **Trigram search:** Maintain a trigram index for historical blobs to narrow down potential matches.
5. **Commit bitmaps:** Efficiently associate matching historical content with relevant commits.
6. **Regex planning:** Parse regex patterns into an AST and derive Boolean AND/OR trigram queries.
7. **Exact verification:** Verify matching added and removed lines using the actual regex engine.

## Correctness

Correctness is a primary design requirement.

Loomsearch aims to produce exactly the same commit sets as Git's `git log -G` for an explicitly defined and tested set of Git options and regex semantics.

A differential testing framework will generate repositories containing:

- Branches and merges.
- File additions and deletions.
- Renames and modifications.
- Binary files.
- Different commit histories and regex edge cases.

Search results will be compared against Git's output to identify discrepancies. The test suite will also verify that incremental indexing produces the same index and results as a complete rebuild.

## Performance Goals

The project aims to:

- Search repositories containing many thousands of commits efficiently.
- Avoid repeatedly indexing identical historical blobs.
- Reduce candidate blobs using trigram-based query planning.
- Minimise unnecessary database reads and regex verification.
- Support incremental indexing as new commits arrive.
- Measure query latency and memory consumption on generated large histories.

Performance improvements must never compromise search correctness.

## Development Roadmap

### Milestone 1 — Git ingestion and test infrastructure
- Integrate Git object access using `git cat-file --batch`.
- Build commit graph and per-path blob transition tracking.
- Create generated Git repositories for testing.
- Establish `git log -G` as the reference oracle with pinned options.

### Milestone 2 — Historical indexing
- Index unique Git blobs.
- Build persistent trigram postings.
- Introduce commit bitmap structures.

### Milestone 3 — Regex query planning
- Implement regex parsing and AST construction.
- Derive Boolean trigram queries.
- Optimise candidate selection.
- Verify added and removed lines using the actual regex engine.

### Milestone 4 — Correctness and differential fuzzing
- Compare indexed results against Git.
- Cover merges, renames, deletions and edge cases.
- Run generated regex queries and investigate every discrepancy.

### Milestone 5 — Incremental indexing
- Detect newly introduced commits.
- Update affected blob and transition records.
- Verify equivalence against full index rebuilds.

### Milestone 6 — Performance and usability
- Benchmark large generated histories.
- Optimise search execution.
- Establish memory limits.
- Expand the web UI and introduce search filters.

## Technology Stack

- **Language:** TypeScript
- **Runtime:** Node.js
- **Database:** SQLite
- **Git integration:** Git CLI (`git cat-file`)
- **Search:** Trigram indexing and native regex verification
- **Testing:** Node.js built-in test runner and Playwright
- **Interface:** Local HTTP server and browser-based UI

## Requirements

- Node.js 22+
- Git installed and available in PATH
- SQLite through Node.js built-in `node:sqlite`
- A browser for the local UI

## Project Status

Loomsearch currently has a working local code and text search foundation. Development is moving towards its next major milestone: building an independently indexed Git history search engine with exact historical search semantics and efficient incremental indexing.

The historical indexing, transition tracking and advanced regex planning described above are planned development work, not yet implemented functionality.