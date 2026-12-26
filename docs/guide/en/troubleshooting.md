[Guide](../README.md) · [简体中文](../zh-CN/troubleshooting.md)

# Troubleshooting

## Troubleshooting

If `doctor` reports `config_error`:

```powershell
smart-search setup
smart-search config list --format json
smart-search doctor --format markdown
```

If OpenAI-compatible `search` hangs or times out after `doctor` passes:

```powershell
smart-search doctor --format markdown
smart-search diagnose openai-compatible --format markdown
```

The diagnose report masks the API key and says whether the problem is missing config, the upstream/relay hanging on the real Smart Search prompt, or a stream/no-stream compatibility mismatch.

If search is slow:

- reduce `--extra-sources`;
- split broad questions into smaller queries;
- use `exa-search` or `zhipu-search` for source discovery, then `fetch` key pages.

If installed CLI health is uncertain:

```powershell
smart-search --help
smart-search --version
smart-search regression
smart-search smoke --mock --format json
```

On Windows, verify non-ASCII JSON piping:

```powershell
smart-search deep "深度搜索一下最近的比特币行情" --format json | ConvertFrom-Json
```

## Using Smart Search in WSL or on Linux

Install and configure the CLI directly in WSL or Linux (glibc 2.35+ is required, for example Ubuntu 22.04 or later):

```bash
smart-search setup                                # or open the web config page with smart-search ui
smart-search skills update --targets claude,codex
```

WSL keeps its own configuration (`~/.config/smart-search`) and Skills (for example `~/.claude/skills`), separate from the Windows copy. Agents running in WSL read only the WSL copy, so set up keys and Skills inside WSL as well.

In WSL, `smart-search ui` opens the Windows default browser through `wslview` or `explorer.exe`, or through `BROWSER` when it is set. WSL's default NAT networking forwards `127.0.0.1` to Windows. With `networkingMode=mirrored` in `.wslconfig`, the Hyper-V firewall blocks connections from Windows into WSL by default and the page never loads. In that case, fix the port in WSL:

```bash
smart-search ui --port 8765
```

Then allow that port from an administrator PowerShell, as described in [Microsoft's documentation](https://learn.microsoft.com/windows/wsl/networking#mirrored-mode-networking):

```powershell
New-NetFirewallHyperVRule -Name SmartSearchUI -DisplayName "Smart Search UI" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8765
```

## Interface language

Set the CLI language with `smart-search config set SMART_SEARCH_LANGUAGE en`. If the CLI still uses another language, check a per-call `--lang` and the `SMART_SEARCH_LANGUAGE` environment override. `auto` follows the CLI locale. Use `smart-search --lang en --help` to test without changing settings. Unreadable preferences fall back with a warning; repair that configuration file without deleting provider keys. Original page text and third-party logs do not change language.

## AI integration is still pending

Use `smart-search skills status` to check installed Skills and `smart-search skills update --targets …` to sync them. A software version change alone does not require Skill sync. Matching files do not prove the Agent loaded the Skill. Reopen the session or use Gemini `/skills reload`, then verify the actual CLI version. Changed content is backed up and the result shows its recovery path. See [CLI guide](cli.md).
