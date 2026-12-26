[手册目录](../README.md) · [English](../en/troubleshooting.md)

# 排障

## 排障

如果 `doctor` 返回 `config_error`：

```powershell
smart-search setup
smart-search config list --format json
smart-search doctor --format markdown
```

如果搜索慢：

- 降低 `--extra-sources`；
- 把大问题拆成多个小问题；
- 先用 `exa-search` 或 `zhipu-search` 找来源，再 `fetch` 关键网页。

如果想确认安装是否正常：

```powershell
smart-search --help
smart-search --version
smart-search regression
smart-search smoke --mock --format json
```

Windows 下建议验证中文 JSON 管道：

```powershell
smart-search deep "深度搜索一下最近的比特币行情" --format json | ConvertFrom-Json
```

## 在 WSL 或 Linux 上使用

在 WSL 或 Linux 中直接安装和配置 CLI（需要 glibc 2.35+，例如 Ubuntu 22.04 及以上）：

```bash
smart-search setup                                # 或用 smart-search ui 打开网页配置页
smart-search skills update --targets claude,codex
```

WSL 的配置（`~/.config/smart-search`）和 Skills（例如 `~/.claude/skills`）与 Windows 上的副本分开保存。运行在 WSL 里的 Agent 只读取 WSL 这一份，所以 Key 和 Skills 要在 WSL 里各配一次。

在 WSL 中运行 `smart-search ui` 会用 `wslview` 或 `explorer.exe` 打开 Windows 默认浏览器；设置了 `BROWSER` 时按 `BROWSER` 打开。WSL 默认的 NAT 网络模式会把 `127.0.0.1` 转发给 Windows。`.wslconfig` 设置 `networkingMode=mirrored` 时，Hyper-V 防火墙默认拦截从 Windows 进入 WSL 的连接，页面会一直加载不出来。这时在 WSL 中固定端口：

```bash
smart-search ui --port 8765
```

再按[微软文档](https://learn.microsoft.com/windows/wsl/networking#mirrored-mode-networking)在管理员 PowerShell 中放行这个端口：

```powershell
New-NetFirewallHyperVRule -Name SmartSearchUI -DisplayName "Smart Search UI" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8765
```

## 界面语言没有变化

用 `smart-search config set SMART_SEARCH_LANGUAGE zh` 保存 CLI 语言偏好。如果 CLI 仍是另一种语言，检查单次 `--lang` 和 `SMART_SEARCH_LANGUAGE` 环境变量覆盖。`auto` 跟随 CLI 的 locale。可用 `smart-search --lang zh --help` 检查，不会改变设置。偏好无法读取时会提示并回退；修复该配置文件时保留服务商 Key。网页原文和第三方日志不随界面翻译。

## AI 接入仍显示待验证

用 `smart-search skills status` 检查已安装的 Skills，用 `smart-search skills update --targets …` 同步。仅软件版本变化不会要求同步 Skills。Skill 文件一致不代表 Agent 已加载，重新打开会话或使用 Gemini `/skills reload` 后验证实际版本。内容不同会先备份，结果显示恢复副本路径。详见 [CLI 使用指南](cli.md)。
