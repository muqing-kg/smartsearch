# Smart Search for DeepSeek Harness

> **Experimental.** This bundle is an experimental part of Smart Search. It is tested against a developer-preview DeepSeek Harness baseline; see [Compatibility](#compatibility).

`@muqing-kg/smart-search-dsh` is a separate DeepSeek Harness (DSH) bundle.
It exposes bounded tools that invoke only the public Smart Search CLI JSON
contract and carries its own Windows x64 Smart Search runtime. It does not add
DSH dependencies to the core Smart Search package.

## Compatibility

This bundle targets `@deepseek-ai/dsh@0.3.0-rc.4` and its matching
`@deepseek-ai/dsh-tools@0.3.0-rc.4` API. DSH is preview software; rerun the
isolated lifecycle check against a different DSH release before relying on it.

Both DSH packages are exact optional peers: the running Harness supplies them,
so installing this bundle does not add a second DSH runtime to a profile.

## Install

The Windows x64 bundle is published as a GitHub Release asset. DSH owns
profile creation, the profile `package.json`, bundle order,
`pnpm-workspace.yaml`, and credentials.

`dsh plugin` delegates package operations to `pnpm`; make `pnpm >=10`
available before using add, update, or remove. This bundle's
archive declares no install lifecycle script, so it does not add an
`allowBuilds` approval requirement.

Use DSH's public plugin command instead of editing those files yourself:

```sh
dsh plugin --profile desktop add https://github.com/muqing-kg/smartsearch/releases/download/v0.1.38/muqing-kg-smart-search-dsh-0.5.7.tgz
dsh --profile desktop --dump-config
```

The core CLI version and the DSH bundle version are independent. The `v0.1.38`
release carries `@muqing-kg/smart-search-dsh@0.5.7`; the release notes and
`SHA256SUMS.txt` identify the exact asset. The scoped bundle is not published
to npm. For a locally packed release candidate, pass its explicit tarball path:

```sh
dsh plugin --profile desktop add ./muqing-kg-smart-search-dsh-0.5.7.tgz
```

The config dump should contain the `smart-search-dsh` row and
`@muqing-kg/smart-search-dsh` bundle layer. Importing the package does not
create or edit a DSH profile.

## Tools

The model receives one tool per saved Smart Search desktop catalog action.
Tool schemas, required fields, choices, types, and advanced options come from
that catalog; the catalog is bundled with the plugin, so tool discovery does
not depend on the desktop process running.

| Category | Tools | Purpose |
| --- | --- | --- |
| Core search | `smart_search_search`, `smart_search_fetch` | Routed web search and reading a known URL |
| Routing & planning | `smart_search_route`, `smart_search_deep` | Intent routing diagnostics and offline Deep Research planning |
| Live research | `smart_search_research` | Multi-step evidence gathering and synthesis |
| Site mapping | `smart_search_map` | Documentation site or domain structure discovery |
| Exa | `smart_search_exa_search`, `smart_search_exa_similar` | Exa search with provider filters and similar-page lookup |
| Zhipu web | `smart_search_zhipu_search`, `smart_search_zhipu_mcp_search`, `smart_search_zhipu_mcp_reader` | Zhipu search variants and page reading |
| Zhipu repository docs | `smart_search_zhipu_mcp_search_doc`, `smart_search_zhipu_mcp_repo_structure`, `smart_search_zhipu_mcp_read_file` | Repository documentation search, layout discovery, and file reading |
| AnySearch | `smart_search_anysearch_domains`, `smart_search_anysearch_search`, `smart_search_anysearch_extract`, `smart_search_anysearch_batch` | Experimental vertical-domain discovery, search, extraction, and batch queries |
| SciVerse | `smart_search_sciverse_catalog`, `smart_search_sciverse_search`, `smart_search_sciverse_semantic`, `smart_search_sciverse_read`, `smart_search_sciverse_relations` | Experimental academic source catalog, structured and semantic paper discovery, record reading, and relations |
| Context7 | `smart_search_context7_library`, `smart_search_context7_docs` | Resolve a library name and search its documentation |
| Diagnostics | `smart_search_doctor` | Configuration and provider health check |

For example, `context7_library` resolves a software library name without
requiring a separate CLI shell, and the resolved identifier can be passed
directly to `context7_docs`. `deep` accepts `quick`, `standard`, or `deep` for
`budget`. Multi-value options and batch queries keep their values as separate
arguments; they are never concatenated into a shell command.

## Management page

The DSH desktop UI adds a Chinese **Smart Search** settings section. It shows
the bundled engine's current configuration and diagnostics, previews changes,
saves them with DSH's own review and confirmation, and can reset provider
health. Provider credentials are entered in their own secret fields; the
management API returns only their presence indicators, configuration file
locations are not exposed, and apply responses contain no configuration data.
The page serves its requests from the same DSH origin. Leaving the page or
editing a draft cancels an in-flight test, and saving disables the form until
the save settles so edits made during a save are not discarded.

The model still receives only the search, read, routing, planning, and
diagnostic tools in the catalog. There is no separate chat search box, shell
tool, credential-reading tool, or arbitrary command tool. DSH decides during
the conversation when to call a search tool, and answers return through the
normal model reply. Configuration remains in the bundled Smart Search engine;
DSH model credentials are never mapped into Smart Search arguments or its
configuration.

## Bounds and Errors

The bundle defaults are defined in `cordis.patch.yml`:

```yaml
executableArgs: []
timeoutMs: 181000
maxOutputBytes: 262144
```

When `executable` is omitted, the bundle launches its own
`runtime/smart-search/smart-search.exe` by absolute path; no PATH entry or
separate Smart Search installation is needed. An explicit `executable` remains
an optional override. The runtime contains a frozen copy of this fork's Python
CLI and its package assets.

`executableArgs` is a profile-owned fixed vector for deployment adapters; it is
not tool input. The 181000 ms default preserves Smart Search's 180-second
budget for `search` and reserves one second for JSON serialization. `research`
keeps its own depth-based time limit; pass a tool-level `timeout` only when a
call should override that limit. A tool-level `timeout` overrides the budget
for one call.
`timeoutMs` must
be from 1000 through 600000, and
`maxOutputBytes` must be from 4096 through 1048576. The process is started with
an argument vector, never a model-provided shell command. On Windows, npm
PowerShell 7 (`pwsh.exe`) shims are preferred when an external executable
override is configured. CMD/BAT-only launchers are rejected.

The Smart Search engine stores its configuration and activity under
`~/.dsh/smart-search` unless the profile sets `configDir` or the process
provides `DSH_SMART_SEARCH_HOME`. An explicit `configDir` takes precedence over
the environment default. The tool bridge and management page pass the same
resolved directory to the bundled engine.

Successful tool results are:

```json
{
  "ok": true,
  "command": "search",
  "result": { "ok": true }
}
```

Expected failures return a structured envelope with one of
`SMART_SEARCH_INVALID_INPUT`, `SMART_SEARCH_EXECUTABLE_NOT_FOUND`,
`SMART_SEARCH_TIMEOUT`, `SMART_SEARCH_CANCELLED`,
`SMART_SEARCH_OUTPUT_TOO_LARGE`, `SMART_SEARCH_INVALID_JSON`,
`SMART_SEARCH_UNSUPPORTED_INPUT`, or `SMART_SEARCH_CLI_ERROR`. The bridge keeps byte counts and public CLI JSON
where available, but never forwards raw process stderr into the tool result.

## Update, Remove, and Rollback

```sh
dsh plugin --profile desktop remove @muqing-kg/smart-search-dsh
dsh plugin --profile desktop add https://github.com/muqing-kg/smartsearch/releases/download/v0.1.38/muqing-kg-smart-search-dsh-0.5.7.tgz
dsh --profile desktop --dump-config
```

A fixed-version tarball does not follow npm registry updates. To upgrade or
roll back, remove the installed bundle and add the exact target release asset
URL through DSH. Do not hand-edit the profile manifest, profile patch, bundle
order, pnpm workspace, or credentials.

## Verification

Build the bundled Windows x64 runtime from this fork in the repository root,
using Python with this checkout installed in editable mode and the pinned
PyInstaller version:

```powershell
uv sync --frozen --extra build
npm --prefix packages/smart-search-dsh run build:runtime
```

The build script calls `desktop/scripts/build_backend.py`, which checks the
installed package version against `pyproject.toml`, runs PyInstaller with the
desktop entry point, and performs a backend protocol smoke test before copying
the complete output into `runtime/smart-search`.

The local package checks need no Smart Search provider credential:

```sh
npm --prefix packages/smart-search-dsh test
npm --prefix packages/smart-search-dsh run verify:runtime
npm --prefix packages/smart-search-dsh run check:package
```

`verify:runtime` invokes the bundled executable with an empty PATH and checks
an offline routing response. `check:package` requires the executable and
runtime metadata to be present in the npm archive. The plugin requires Node
`^24.22.3 || >=26.13.1`, matching its DSH host; the general repository CLI
retains its broader Node support.

The isolated lifecycle tool deliberately requires a new work directory and
never removes it. It scrubs secret-like and package-manager configuration
environment variables, disables DSH telemetry, and puts `DSH_HOME`, home,
application-data paths, npm cache, pnpm home, and pnpm store under that
directory. It creates an isolated DSH profile through `dsh plugin`, installs a
packed tarball, dumps the config, invokes a registered tool through a no-secret
mock CLI, removes the bundle, re-adds that exact tarball to exercise rollback,
removes it again, and byte-compares unrelated profile files.

Install DSH only below an ignored local runtime directory, then pass its direct
JavaScript entrypoint rather than a user profile or global shim:

```powershell
$runtime = Join-Path $PWD 'node_modules/.dsh-runtime'
$runtimeStore = Join-Path $runtime '.pnpm-store'
New-Item -ItemType Directory -Path $runtime -ErrorAction Stop | Out-Null
$env:PNPM_STORE_DIR = $runtimeStore
$env:PNPM_CONFIG_STORE_DIR = $runtimeStore
pnpm --dir $runtime init
pnpm --dir $runtime add --ignore-scripts --lockfile=false @deepseek-ai/dsh@0.3.0-rc.4
$entry = Join-Path $runtime 'node_modules/@deepseek-ai/dsh/lib/bin.js'
$work = Join-Path $PWD 'node_modules/.smart-search-dsh-lifecycle-001'
node .\scripts\isolated-profile-lifecycle.mjs --dsh-entry $entry --work-dir $work
```

This is an isolated lifecycle check, not an authorized live-provider smoke.
Run a live Smart Search call only with user-supplied configuration and separate
authorization.

## License

MIT. See [LICENSE](./LICENSE).

## Scope and CLI contract regression

This is a model-tool bridge over the saved search/read actions in Smart
Search's desktop command catalog, with a Chinese DSH management page for that
engine. Package installation, shell commands, and provider signup remain
outside this bundle. The file-export `output` switch is not exposed to tools;
tool results are always structured JSON. Context7
documentation search takes a resolved library identifier, which the
`smart_search_context7_library` tool can resolve for the model.

Run the optional real-parser regression with `SMART_SEARCH_TEST_PYTHON`
pointing to a Python executable with the Smart Search dependencies installed:

```text
node --test test/cli-contract.test.mjs
```

The test loads this repository's Python CLI parser without making provider
requests. Without that environment variable it is explicitly skipped. Mock
tests alone are not CLI compatibility proof.
