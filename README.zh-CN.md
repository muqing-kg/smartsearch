# Smart Search

### 让 AI 联网查资料、读原网页，回答时附上能核对的来源

简体中文 | [English](README.md)

Smart Search 是一个 DeepSeek Harness（DSH）插件，把联网搜索、读取网页和在线研究作为工具交给模型。插件自带已经打包好的 Python 引擎，DSH 是它唯一的受支持入口。

- **DSH 插件**（`packages/smart-search-dsh`，包名 `@muqing-kg/smart-search-dsh`）把工具和 Smart Search 设置页接入 DSH，内置 Windows x64 运行环境。
- **Python 引擎**（`src/smart_search`）是冻结进运行时的核心：检索、抓取、研究、路由和配置。

## 能力

| 能力 | 可选服务商 | 做什么 |
| --- | --- | --- |
| 主搜索 | OpenAI 兼容接口 | 唯一模型主搜索渠道，统一接入 OpenAI 官方、中转和第三方；由模型联网搜索并回答，附引用 |
| 文档检索 | Context7、Exa | 查软件库、API 文档和官方页面 |
| 网页搜索 | 智谱、智谱 Coding Plan、Tavily、TinyFish、DeepSeek、Firecrawl、元宝搜索、SpecStream（实验性） | 发现网页和摘录 |
| 网页抓取 | Jina、Firecrawl、智谱网页阅读、Tavily、TinyFish、DeepSeek、SpecStream（实验性） | 把已知网址读成正文 |
| 垂直检索（实验性） | AnySearch、SciVerse | 特定领域与学术检索；SciVerse 只在明确指定时调用 |
| 意图路由（可选） | Jev（TypeSafe） | 给候选渠道打分并选路 |

每类能力任选一家即可。服务商的 Key 和选项都在 DSH 的 Smart Search 设置页里填。

## 快速开始

1. 在 DSH 里安装插件包 `@muqing-kg/smart-search-dsh`，插件自带运行环境，不需要另外安装。
2. 打开 DSH 里的 Smart Search 设置页，填你要用的服务商 Key；至少配好一个可用的检索渠道就能开始。
3. 直接用自然语言让模型搜索、读网页或做在线研究。

设置页会显示当前生效的配置、服务商健康状态，每个服务商都有「测试」按钮。配置默认存在 `~/.dsh/smart-search`。

## 工具

模型拿到的工具覆盖搜索、读网页、路由、规划与诊断，完整列表见 [插件说明](packages/smart-search-dsh/README.md#tools)。常用的几个：

| 工具 | 作用 |
| --- | --- |
| `smart_search_search` | 普通搜索：选一个渠道，返回结果和来源 |
| `smart_search_fetch` | 把网页读成干净正文 |
| `smart_search_research` | 在线研究：多轮检索、读正文、判断证据 |
| `smart_search_deep` | 只生成研究计划，不联网、不花钱 |
| `smart_search_route` | 在本地预览选路，不调用服务商；远程模式才调用 Jev（可能计费） |
| `smart_search_map` | 探测文档站或域名的结构 |
| `smart_search_doctor` | 逐个探测已配置的服务商，会发真实请求 |

Exa、智谱、Context7、AnySearch 和 SciVerse 的专用工具见插件说明。

## 工作原理

默认的意图路由是 **Jev 语义路由**，判断由 TypeSafe 的 Jev 模型完成：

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
- **没有 Jev 也能用。** 没填 TypeSafe Key 或得不到有效判断时，按本地能力规则选路并标记降级；显式的 `local` 模式从不调用 Jev。
- **预算有上限。** 在线研究的 quick / standard / deep 上限分别是 3 / 3 / 10 轮、每轮 1 / 2 / 10 个渠道，同时受 Jev 设置约束（默认最多 3 轮、每轮 3 个渠道）；证据够了会提前停止。

## 常见问题

<details>
<summary><strong>最少要配几个服务商？</strong></summary>

至少一个可用的检索渠道就能搜索；三类都配上，Jev 才有足够的渠道可选，读原网页也有专门的抓取服务。

</details>

<details>
<summary><strong>不填 TypeSafe Key 能用吗？</strong></summary>

能。Jev 是可选的。没有 Key 时，按本地能力规则选路，结果里会标记为降级。

</details>

<details>
<summary><strong>会花钱吗？</strong></summary>

Smart Search 本身免费开源。服务商测试、搜索、`doctor` 和远程 `route` 会调用你配置的服务，可能消耗对应额度。本地 `route` 和 `deep` 不会发起付费请求。

</details>

## 已知限制

- 搜索命中只是线索。重要结论请读来源正文，不要只凭摘要下判断。
- 普通搜索不做证据评估；需要核对时用在线研究，或让 AI 读原网页。
- Jev 的阈值（选路 0.5、证据充分 0.75）是初始策略，需要用实际问题校准。
- 服务商的可用性、额度和返回质量由服务商决定。

## 文档

| 主题 | 链接 |
| --- | --- |
| 插件说明：安装、工具、管理页、验证 | [packages/smart-search-dsh/README.md](packages/smart-search-dsh/README.md) |

## 致谢

感谢 [LINUX DO](https://linux.do/) 社区的反馈和讨论。

## 许可证

本项目采用 [MIT](LICENSE) 许可。
