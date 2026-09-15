# agent-capability-registry

Dynamic registry for agent capabilities with version tracking, compatibility checking, and automatic capability discovery

A lightweight, dependency-aware registry for AI agent runtimes: register the capabilities an agent (or tool, service, or protocol) can perform, version them with semantic versioning, search and discover them, and verify that a requested semver range is satisfiable before delegation.

## Why it exists

Multi-agent systems fail when one agent requests a capability that another agent cannot actually provide — at the wrong major version, with a breaking API surface, or under a name nobody indexed. `agent-capability-registry` gives every participant a single, versioned source of truth so discovery and compatibility are checked mechanically instead of assumed.

## Features

- **Versioned capabilities** — each capability tracks a full semantic-version history, not just the latest revision.
- **Compatibility checking** — verify a requested semver range (e.g. `^1.0.0`) is satisfied by an available version before delegating work.
- **Discovery & search** — search by keyword and filter by capability type (`tool`, `service`, `agent`, `protocol`) or tags.
- **Deprecation lifecycle** — mark an old version deprecated with a note so consumers move off it deliberately.
- **Persistent storage** — registry state is auto-saved to a local JSON file and reloaded across process runs.
- **TypeScript throughout** — full type safety across the CLI and the library API.

## Installation

```bash
git clone https://github.com/Retsumdk/agent-capability-registry.git
cd agent-capability-registry
bun install
```

## CLI usage

`agent-cap` requires **Bun**. Register a capability (note: `-v` for the version, since `--version` is reserved for the app version):

```bash
bun run src/index.ts register --name text-summarize -v 1.0.0 \
  --desc "Summarize a document" --type tool --tags nlp,summary
# ✓ Registered: text-summarize v1.0.0 (ju931kcuut8k5zidq2hh7r)
```

Search by keyword (positional) or filter by type / tags:

```bash
bun run src/index.ts search summarize
bun run src/index.ts search --type tool
bun run src/index.ts search --tags nlp,summary
```

Inspect the full version history of one capability:

```bash
bun run src/index.ts info text-summarize
```

Check whether a requested semver range is satisfiable before delegating:

```bash
bun run src/index.ts check text-summarize "^1.0.0"   # ✓ Compatible
bun run src/index.ts check text-summarize "^2.0.0"   # ✗ Incompatible
```

Deprecate a version that should no longer be used:

```bash
bun run src/index.ts deprecate text-summarize 1.0.0 "Use v2 API instead"
```

## Library usage

Use the `Registry` class programmatically for discovery and compatibility gates inside an orchestrator:

```ts
import { Registry } from "./src/registry.js";

const registry = new Registry();

const cap = registry.register(
  "text-summarize",
  "1.0.0",
  "Summarize a document",
  "tool",
  { input: { text: { type: "string", required: true } }, output: { summary: { type: "string" } } },
  { author: "Retsumdk", license: "MIT", tags: ["nlp", "summary"] }
);

const results = registry.search({ query: "summarize", type: "tool" });
const gate = registry.checkCompatibility("text-summarize", "^1.0.0");
```

## Architecture

```
                ┌──────────────────────────────────────────────┐
                │                  CLI (agent-cap)             │
                │  register · search · info · check · deprecate │
                └──────────────────────┬────────────────────────┘
                                       │
                ┌──────────────────────▼────────────────────────┐
                │               Registry (registry.ts)           │
                │  register / search / checkCompatibility /      │
                │  deprecate / findByName / getById              │
                └──────────────────────┬────────────────────────┘
                                       │  auto-save + load
                ┌──────────────────────▼────────────────────────┐
                │            JSON store  (data/registry.json)    │
                │            versioned capabilities + metadata   │
                └───────────────────────────────────────────────┘
```

Types live in `src/types.ts`; version parsing, semver compatibility, sorting, ID generation and string-similarity scoring live in `src/utils.ts`.

## Real-world use case

A task-delegation coordinator needs to route a "document summarization" job to whichever worker agent provides that capability. It queries the shared registry and requires a compatible version before dispatching:

```ts
import { Registry } from "./src/registry.js";

const registry = new Registry(); // shared registry across worker agents

if (!registry.checkCompatibility("text-summarize", "^1.0.0").compatible) {
  throw new Error("No agent provides text-summarize@^1.0.0");
}
const { capability, version } = registry.search({ query: "summarize" })[0];
console.log(`Dispatching to ${capability.name} v${version.version} (${capability.id})`);
```

## License

MIT License
