# Smart Search

### 让 AI 联网查资料、读原网页，回答时附上能核对的来源

简体中文 | [English](README.md)

Smart Search 是一个 DSH 插件与配套的 Python 引擎：服务商由你挑，Key 由你填；每个问题走哪个渠道，由 Jev 判断。

- **DSH 插件**（`packages/smart-search-dsh`，包名 `@muqing-kg/smart-search-dsh`）把搜索、读取网页、在线研究和路由直接接到 DSH 的工具里，内置打包好的运行环境。
- **Python 引擎与 CLI**（`src/smart_search`）提供全部检索、抓取、研究与配置能力，可用 uv 从源码安装。

## 能力

| 能力 | 可选服务商 | 做什么 |
| --- | --- | --- |
| 主搜索 | OpenAI 兼容接口 | 唯一模型主搜索渠道，统一接入 OpenAI 官方、中转和第三方；由模型联网搜索并回答，附引用 |
| 文档检索 | Context7、Exa | 查软件库、API 文档和官方页面 |
| 网页搜索 | 智谱、智谱 Coding Plan、Tavily、TinyFish、DeepSeek、Firecrawl、元宝搜索、SpecStream（实验性） | 发现网页和摘录 |
| 网页抓取 | Jina、Firecrawl、智谱网页阅读、Tavily、TinyFish、DeepSeek、SpecStream（实验性） | 把已知网址读成正文 |
| 垂直检索（实验性） | AnySearch、SciVerse | 特定领域与学术检索；SciVerse 只在明确指定时调用 |
| 意图路由（可选） | Jev（TypeSafe） | 给候选渠道打分并选路 |

每类能力任选一家即可，Key 用 `smart-search config set` 写入或导入配置文件。

## 快速开始

**在 DSH 里**：安装插件包 `@muqing-kg/smart-search-dsh`，配置服务商 Key，直接用自然语言让 AI 搜索、读网页或做在线研究。

**用终端 CLI**：

```sh
uv tool install git+https://github.com/muqing-kg/smartsearch.git
smart-search setup          # 终端向导；也可以用 smart-search ui 打开本地配置页
smart-search doctor --format json
```

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `smart-search search "问题" --format markdown` | 普通搜索：选一个渠道，返回结果和来源 |
| `smart-search fetch "https://…" --format markdown` | 把网页读成干净正文 |
| `smart-search research "问题" --budget standard` | 在线研究：多轮检索、读正文、判断证据 |
| `smart-search deep "问题" --budget standard` | 只生成研究计划，不联网、不花钱 |
| `smart-search route "问题"` | 在本地预览选路，不调用服务商；加 `--remote` 才调用 Jev（可能计费） |
| `smart-search doctor --format json` | 逐个探测已配置的服务商，会发真实请求 |
| `smart-search setup` / `smart-search ui` | 终端向导 / 临时的本地配置页 |
| `smart-search skills status` / `skills update` | 检查、同步已安装的 Skills |

全部命令见 [完整命令参考](docs/guide/zh-CN/cli-reference.md)。

## 工作原理

默认的意图路由是 **Jev 语义路由**（`SMART_SEARCH_INTENT_ROUTER=jev`），判断由 TypeSafe 的 Jev 模型完成：

```mermaid
flowchart LR
    Q["你的问题"] --> C["候选操作<br/>只含已配置、已启用的渠道"]
    C --> J["Jev 逐个判断<br/>每个候选一个 Noul 概率"]
    J --> F{"过阈值 0.5？<br/>按概率排序"}
    F -- "search" --> S["派发最高的 1 个"]
    F -- "research" --> R["每轮派发多个，并发执行"]
    R --> E{"证据够了吗？<br/>阈值 0.75"}
    E -- "还缺" --> R
    E -- "够了" --> A["结果：只引用读过的正文"]
    S --> A2["结果与来源"]
```

- **程序列候选，Jev 只做选择。** 候选包括服务商、操作、能力和实际的查询词或网址，以及你的偏好顺序；不包含任何渠道密钥。
- **search 只选一次路。** 选一个合适的渠道，返回结果与来源；不做充分性评估、补搜、过滤或汇总。
- **research 按证据缺口继续。** 每轮由 Jev 挑互补的动作并发执行，读取发现的网页；只有实际读过的正文会进入引用。
- **没有 Jev 也能用。** 没填 TypeSafe Key 或得不到有效判断时，默认（`--fallback auto`）按本地能力规则选路并标记降级；`--fallback off` 则直接报错。显式的 `local` 模式从不调用 Jev。
- **预算有上限。** 在线研究的 quick / standard / deep 上限分别是 2 / 3 / 10 轮、每轮 1 / 2 / 10 个渠道，同时受 Jev 设置约束（默认最多 3 轮、每轮 3 个渠道）；证据够了会提前停止。

完整说明、配置项和输出字段见 [Jev 多渠道路由](docs/jev-routing.md)。

## 支持的 AI 工具

Skills 可以装进 17 个目标：Codex、Claude Code、Cursor、OpenCode、GitHub Copilot、Gemini CLI、Cline、Roo Code、Kiro、Qoder、CodeBuddy、Factory Droid、Pi Agent、Kilo CLI、Antigravity、Windsurf、Hermes Agent。

## 常见问题

<details>
<summary><strong>最少要配几个服务商？</strong></summary>

至少一个可用的检索渠道就能搜索；三类都配上，Jev 才有足够的渠道可选，读原网页也有专门的抓取服务。

</details>

<details>
<summary><strong>不填 TypeSafe Key 能用吗？</strong></summary>

能。Jev 是可选的。没有 Key 时，默认按本地能力规则选路，结果里会标记为降级。

</details>

<details>
<summary><strong>会花钱吗？</strong></summary>

Smart Search 本身免费开源。服务商测试、搜索、`doctor` 和 `route --remote` 会调用你配置的服务，可能消耗对应额度。`route`（不加 `--remote`）和 `deep` 不会发起付费请求。

</details>

## 已知限制

- 搜索命中只是线索。重要结论请读来源正文，不要只凭摘要下判断。
- 普通搜索不做证据评估；需要核对时用在线研究，或让 AI 读原网页。
- Jev 的阈值（选路 0.5、证据充分 0.75）是初始策略，需要用实际问题校准。
- 服务商的可用性、额度和返回质量由服务商决定。

## 文档

| 主题 | 链接 |
| --- | --- |
| 使用手册 | [docs/guide/README.md](docs/guide/README.md) |
| CLI 使用指南 | [docs/guide/zh-CN/cli.md](docs/guide/zh-CN/cli.md) |
| 服务商与配置 | [docs/guide/zh-CN/configuration.md](docs/guide/zh-CN/configuration.md) |
| 搜索、研究与证据 | [docs/guide/zh-CN/research.md](docs/guide/zh-CN/research.md) |
| Jev 多渠道路由 | [docs/jev-routing.md](docs/jev-routing.md) |
| 排障 | [docs/guide/zh-CN/troubleshooting.md](docs/guide/zh-CN/troubleshooting.md) |
| 开发与发布 | [docs/guide/zh-CN/development.md](docs/guide/zh-CN/development.md) |

## 致谢

感谢 [LINUX DO](https://linux.do/) 社区的反馈和讨论。

## 许可证

本项目采用 [MIT](LICENSE) 许可。
