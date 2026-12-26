# Smart Search

### Let your AI search the web, read the original pages, and answer with sources you can check

[简体中文](README.zh-CN.md) | English

Smart Search is a DSH plugin together with a Python engine: you pick the providers and bring the keys, and Jev decides which channel each question should go to.

- **DSH plugin** (`packages/smart-search-dsh`, package `@muqing-kg/smart-search-dsh`) connects search, page reading, live research and routing directly to DSH tools, with a bundled runtime.
- **Python engine and CLI** (`src/smart_search`) provides all retrieval, fetching, research and configuration capabilities; it can be installed from source with uv.

## Capabilities and providers

| Capability | Providers | What it does |
| --- | --- | --- |
| Main search | OpenAI-compatible API | The only model-backed search channel, for OpenAI official, relays, and third-party endpoints; a model searches and answers with citations |
| Documentation search | Context7, Exa | Library, API and official documentation pages |
| Web search | Zhipu, Zhipu Coding Plan, Tavily, TinyFish, DeepSeek, Firecrawl, Yuanbao Search, SpecStream (experimental) | Discovers pages and excerpts |
| Page fetching | Jina, Firecrawl, Zhipu page reading, Tavily, TinyFish, DeepSeek, SpecStream (experimental) | Reads a known URL as clean text |
| Vertical retrieval (experimental) | AnySearch, SciVerse | Domain and academic retrieval; SciVerse runs only when named explicitly |
| Intent routing (optional) | Jev (TypeSafe) | Scores candidate channels and routes |

One provider per capability is enough. Save keys with `smart-search config set` or through a configuration file.

## Quick start

**In DSH:** install the plugin package `@muqing-kg/smart-search-dsh`, configure provider keys, then ask in natural language to search, read pages or research.

**With the terminal CLI:**

```sh
uv tool install git+https://github.com/muqing-kg/smartsearch.git
smart-search setup          # terminal wizard; smart-search ui opens a local configuration page instead
smart-search doctor --format json
```

## Common commands

| Command | What it does |
| --- | --- |
| `smart-search search "question" --format markdown` | Ordinary search: one channel, results and sources |
| `smart-search fetch "https://…" --format markdown` | Reads a page as clean text |
| `smart-search research "question" --budget standard` | Live research: rounds of retrieval and reading, with evidence judgments |
| `smart-search deep "question" --budget standard` | Writes a research plan only; no network, no cost |
| `smart-search route "question"` | Previews routing locally without calling providers; `--remote` calls Jev (may be billed) |
| `smart-search doctor --format json` | Probes every configured provider with real requests |
| `smart-search setup` / `smart-search ui` | Terminal wizard / temporary local configuration page |
| `smart-search skills status` / `skills update` | Checks or syncs installed Skills |

All commands: [Complete command reference](docs/guide/en/cli-reference.md).

## How it works

The default intent router is **Jev semantic routing** (`SMART_SEARCH_INTENT_ROUTER=jev`); the judgments come from TypeSafe's Jev model:

```mermaid
flowchart LR
    Q["Your question"] --> C["Candidate operations<br/>configured, enabled channels only"]
    C --> J["Jev judges each one<br/>one Noul probability per candidate"]
    J --> F{"Above 0.5?<br/>sorted by probability"}
    F -- "search" --> S["Dispatch the top one"]
    F -- "research" --> R["Dispatch several per round, concurrently"]
    R --> E{"Enough evidence?<br/>threshold 0.75"}
    E -- "gaps remain" --> R
    E -- "enough" --> A["Result cites only pages actually read"]
    S --> A2["Results and sources"]
```

- **The program lists the candidates; Jev only chooses.** Each candidate carries its provider, operation, capability, the actual query or URL, and your preference order, never a channel key.
- **search routes once.** It picks one suitable channel and returns results and sources, without sufficiency assessment, follow-up searches, filtering or synthesis.
- **research follows the evidence gaps.** Each round Jev picks complementary actions that run concurrently; only fetched or read text enters the citations.
- **It still works without Jev.** Without a TypeSafe key, or without a valid judgment, the default `--fallback auto` routes by local capability rules and marks the result as degraded; `--fallback off` fails instead. Explicit `local` mode never calls Jev.
- **Budgets are bounded.** Live research at quick / standard / deep allows at most 2 / 3 / 10 rounds and 1 / 2 / 10 channels per round, further limited by your Jev settings (3 rounds and 3 channels by default), and stops early once the evidence is enough.

The full description, settings and output fields are in [Jev multi-channel routing](docs/jev-routing.md) (Chinese).

## Supported AI tools

Skills can be installed for 17 targets: Codex, Claude Code, Cursor, OpenCode, GitHub Copilot, Gemini CLI, Cline, Roo Code, Kiro, Qoder, CodeBuddy, Factory Droid, Pi Agent, Kilo CLI, Antigravity, Windsurf and Hermes Agent.

## FAQ

<details>
<summary><strong>How many providers do I need?</strong></summary>

One working retrieval channel is enough to search. With all three capability groups configured, routing has enough channels to choose from and page reading has a dedicated fetcher.

</details>

<details>
<summary><strong>Does it work without a TypeSafe key?</strong></summary>

Yes. Jev is optional. Without a key, channels are chosen by local capability rules and the result is marked as degraded.

</details>

<details>
<summary><strong>Does it cost money?</strong></summary>

Smart Search itself is free and open source. Provider tests, searches, `doctor` and `route --remote` call the services you configured and may use their quota. `route` without `--remote` and `deep` never make paid requests.

</details>

## Known limits

- A search hit is a lead. Read the source before relying on an important claim.
- Ordinary search does not assess evidence; use live research, or have your AI read the original page, when a claim needs checking.
- Jev's thresholds (0.5 for routing, 0.75 for sufficient evidence) are a starting policy and need calibrating against real questions.
- Availability, quota and result quality depend on each provider.

## Documentation

| Topic | Link |
| --- | --- |
| Guide home | [docs/guide/README.md](docs/guide/README.md) |
| CLI guide | [docs/guide/en/cli.md](docs/guide/en/cli.md) |
| Providers and configuration | [docs/guide/en/configuration.md](docs/guide/en/configuration.md) |
| Search, research and evidence | [docs/guide/en/research.md](docs/guide/en/research.md) |
| Jev multi-channel routing | [docs/jev-routing.md](docs/jev-routing.md) |
| Troubleshooting | [docs/guide/en/troubleshooting.md](docs/guide/en/troubleshooting.md) |
| Development and releases | [docs/guide/en/development.md](docs/guide/en/development.md) |

## Acknowledgements

Thanks to the [LINUX DO](https://linux.do/) community for its feedback and discussion.

## License

Licensed under [MIT](LICENSE).
