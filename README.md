# Smart Search

### Let your AI search the web, read the original pages, and answer with sources you can check

[简体中文](README.zh-CN.md) | English

Smart Search is a DeepSeek Harness (DSH) plugin that gives the model web search, page reading and live research tools. The plugin carries its own bundled Python engine, and DSH is its only supported entry point.

- **DSH plugin** (`packages/smart-search-dsh`, package `@muqing-kg/smart-search-dsh`) connects the tools and the Smart Search settings page to DSH, with a bundled Windows x64 runtime.
- **Python engine** (`src/smart_search`) is the core frozen into that runtime: retrieval, fetching, research, routing and configuration.

## Capabilities and providers

| Capability | Providers | What it does |
| --- | --- | --- |
| Main search | OpenAI-compatible API | The only model-backed search channel, for OpenAI official, relays, and third-party endpoints; a model searches and answers with citations |
| Documentation search | Context7, Exa | Library, API and official documentation pages |
| Web search | Zhipu, Zhipu Coding Plan, Tavily, TinyFish, DeepSeek, Firecrawl, Yuanbao Search, SpecStream (experimental) | Discovers pages and excerpts |
| Page fetching | Jina, Firecrawl, Zhipu page reading, Tavily, TinyFish, DeepSeek, SpecStream (experimental) | Reads a known URL as clean text |
| Vertical retrieval (experimental) | AnySearch, SciVerse | Domain and academic retrieval; SciVerse runs only when named explicitly |
| Intent routing (optional) | Jev (TypeSafe) | Scores candidate channels and routes |

One provider per capability is enough. Provider keys and options are saved on the Smart Search settings page in DSH.

## Quick start

1. Install the plugin package `@muqing-kg/smart-search-dsh` in DSH; the plugin carries its own runtime and needs no separate installation.
2. Open the Smart Search settings page in DSH and fill in the provider keys you want to use. One working retrieval channel is enough to start.
3. Ask the model to search, read a page, or research a question in natural language.

The settings page shows the effective configuration, provider health, and a test button for each provider. Configuration is stored under `~/.dsh/smart-search` by default.

## Tools

The model receives one tool per search, page-reading, routing, planning and diagnostic action; the full list is in the [plugin guide](packages/smart-search-dsh/README.md#tools). Common ones:

| Tool | What it does |
| --- | --- |
| `smart_search_search` | Ordinary search: one channel, results and sources |
| `smart_search_fetch` | Reads a known URL as clean text |
| `smart_search_research` | Live research: rounds of retrieval and reading, with evidence judgments |
| `smart_search_deep` | Writes a research plan only; no network, no cost |
| `smart_search_route` | Previews routing locally without calling providers; the remote mode calls Jev (may be billed) |
| `smart_search_map` | Documentation site or domain structure discovery |
| `smart_search_doctor` | Probes every configured provider with real requests |

Provider-specific tools for Exa, Zhipu, Context7, AnySearch and SciVerse are listed in the plugin guide.

## How it works

The default intent router is **Jev semantic routing**; the judgments come from TypeSafe's Jev model:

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
- **It still works without Jev.** Without a TypeSafe key, or without a valid judgment, local capability rules route the request and the result is marked as degraded. Explicit `local` mode never calls Jev.
- **Budgets are bounded.** Live research at quick / standard / deep allows at most 3 / 3 / 10 rounds and 1 / 2 / 10 channels per round, further limited by your Jev settings (3 rounds and 3 channels by default), and stops early once the evidence is enough.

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

Smart Search itself is free and open source. Provider tests, searches, `doctor` and remote `route` call the services you configured and may use their quota. Local `route` and `deep` never make paid requests.

</details>

## Known limits

- A search hit is a lead. Read the source before relying on an important claim.
- Ordinary search does not assess evidence; use live research, or have your AI read the original page, when a claim needs checking.
- Jev's thresholds (0.5 for routing, 0.75 for sufficient evidence) are a starting policy and need calibrating against real questions.
- Availability, quota and result quality depend on each provider.

## Documentation

| Topic | Link |
| --- | --- |
| Plugin guide: install, tools, management page, verification | [packages/smart-search-dsh/README.md](packages/smart-search-dsh/README.md) |

## Acknowledgements

Thanks to the [LINUX DO](https://linux.do/) community for its feedback and discussion.

## License

Licensed under [MIT](LICENSE).
