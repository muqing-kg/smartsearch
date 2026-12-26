# Project Spec

> **读者：** 第一次进入项目的开发者——现在是什么、能做什么、从哪开始、边界在哪。
>
> 本页是全局地图，只写能在仓内文档或代码里找到出处的当前事实：文档出处见「想深入时」，代码落点见「证据索引」。子系统的细页改到哪里再补；目标全景归 Vision，尚未整理。

## 这个项目是什么

Smart Search 让 AI 联网查资料、读原网页，回答时附上能核对的来源。它自己不提供搜索：检索和读网页由用户挑选的服务商完成，Key 由用户自备，保存在本机的配置目录。

它由三部分组成，分别安装、分别更新：

- **独立 CLI**（`smart-search`）：真正执行搜索、读网页和在线研究，AI 通过它联网。
- **桌面 App**（Windows / macOS）：安装并连接 CLI、配置服务商、更新 Skills，也能直接搜索、查看活动。App 只做管理，关掉后 AI 照样按 Skill 调用 CLI。
- **Skills**：写进 AI 工具的使用说明，告诉 AI 什么时候、怎样调用 CLI；目前支持 17 个 Agent 目标。

仓里还有一个给 DeepSeek Harness 用的实验性插件包，边界见「边界与考量」。

服务两类人：普通用户装 App、填配置、看状态，不需要终端知识；开发者和 AI 工具使用者从终端或智能体调用 CLI，再从 App 观察进度、服务商和错误。产品的成功标准是：用户能完成配置、执行任务、看懂真实运行状态，App 没打开时照样能用 CLI。

## 一次使用怎样发生

```mermaid
flowchart LR
  AI["AI 工具<br/>按 Skill 调用"] --> CLI["独立 CLI"]
  T["终端"] --> CLI
  App["桌面 App"] -- "以私有后端方式启动所选 CLI<br/>stdin/stdout 一行一个 JSON" --> CLI
  CLI --> Core["共享 Python 核心<br/>配置 · 选路 · 执行"]
  Core --> P["用户配置的服务商"]
  Core --> D["本机配置目录<br/>配置文件 · 活动记录"]
```

图为当前的调用关系。三种入口最后都落到同一个 Python 核心：

- **在 AI 工具里**：用户自然提问，AI 按 Skill 调 CLI。查资料用 `search`（选一个渠道检索，返回结果和来源）；读链接用 `fetch`（把网页读成干净正文）；深入研究用 `research`（多轮检索、读正文、判断证据）；只要研究计划用 `deep`（不联网、不花钱）。
- **在 App 里**：按「概览」的顺序走——找到 npm，安装并连接 CLI；在「服务商」为主搜索、文档检索、网页抓取各配一个，测试后保存；可选在「意图路由」填 TypeSafe Key；在「更新 Skills」选 Agent 同步。之后在「搜索与研究」直接用，在「活动」里能看到包括 AI 从终端发起的任务。
- **只用终端**：`npm install -g @muqing-kg/smart-search@latest` 之后，用 `smart-search setup`（终端向导）或 `smart-search ui`（临时的本地配置页）配置，再用 `smart-search doctor` 逐个真实探测已配置的服务商。

## 能力与选路

服务商按能力分组，每项能力配一个就能用；同一服务商可以兼有几项能力。

| 能力 | 做什么 | 可选服务商 |
| --- | --- | --- |
| 主搜索 | 由模型联网搜索并回答，附引用 | OpenAI 兼容接口（统一接入 OpenAI 官方、中转和第三方；默认 Chat Completions，可显式选 Responses） |
| 文档检索 | 查软件库、API 文档和官方页面 | Context7、Exa（Context7 不填 key 时只有显式命令匿名可用，自动路由需要 key） |
| 网页搜索 | 发现网页和摘录 | 智谱、智谱 Coding Plan、Tavily、TinyFish、DeepSeek、Firecrawl、元宝搜索、SpecStream（实验性） |
| 网页抓取 | 把已知网址读成正文 | Jina、Firecrawl、智谱网页阅读、Tavily、TinyFish、DeepSeek、SpecStream（实验性） |
| 垂直检索（实验性） | 特定领域与学术检索 | AnySearch、SciVerse（只在明确指定时调用） |
| 意图路由（可选） | 给候选渠道打分并选路 | Jev（TypeSafe） |

选路的分工是「程序列候选，Jev 只做选择」：程序只把已配置、已启用的渠道列成候选，每个候选带服务商、操作、能力、实际查询或网址和用户的偏好顺序，不含密钥；Jev 给每个候选一个概率，不生成查询，也不调工具。

- `search` 只选一次路：派发过 0.5 的最高一个，不做充分性评估、补搜或汇总。检索成功不等于事实已核验。
- `research` 每轮并发派发几个互补渠道，只有真正读过的正文进入引用；证据判断过 0.75 就提前停。quick / standard / deep 三档最多 2 / 3 / 10 轮、每轮 1 / 2 / 10 个渠道，还受 Jev 设置约束（默认最多 3 轮、每轮 3 个）。
- 没有 TypeSafe Key 或拿不到有效判断时，默认按本地能力规则选路并把结果标为降级；也可以设成直接报错，或固定用本地路由，本地路由从不调用 Jev。
- 两个阈值是初始策略，还要用真实问题校准。

## CLI、DSH 插件与核心怎样分工

一套业务核心、两个入口。配置、校验、选路和状态都由共享 Python 核心决定；DSH 插件不自己重算服务商能力、Key 是否有效、回退或冷却结果。

- **CLI 入口。** `smart-search` 命令提供全部检索、抓取、研究、配置、诊断、意图路由、Skills 安装维护和活动记录能力。
- **DSH 插件入口。** `packages/smart-search-dsh` 把打包好的运行时（PyInstaller 冻结的 `smart-search` 可执行文件）内置在插件 `runtime/` 下，由 Node 宿主进程调用它并解析 JSON 输出；DSH 凭据不传进 Smart Search，Python 主包也不依赖 DSH。
- **怎样构建运行时。** `packages/smart-search-dsh/scripts/build-runtime.mjs` 调用 `desktop/scripts/build_backend.py`，产物落在插件包 `runtime/smart-search/`。
- **Skills 归 CLI 管。** 目标清单、正文、状态、安装、备份和移除都由 CLI 提供。
- **活动是共享的元数据。** CLI 把每次调用的命令、来源、阶段、服务商、耗时和结果状态写进配置目录里的活动记录。

## 界面（当前）

界面只有 CLI 的文本输出（结果先给可读正文和来源，`--format json` 给机器可读输出）和 `smart-search ui` 起的临时本地配置页。CLI 有自己的语言偏好，也可以单次加 `--lang`；配置页跟随所选语言。

## 统一语言

- **服务商 / 能力**：服务商是提供检索或读网页的第三方服务。能力是它被使用的方式，分主搜索、文档检索、网页搜索、网页抓取、垂直检索五类，外加可选的意图路由；按后端声明的能力归类，不按必填字段或是否已配置推断。
- **渠道**：某个服务商的某项能力；已配置、已启用时才成为选路候选。
- **兜底链**：同一能力内服务商的固定先后顺序，例如网页搜索从智谱排到 SpecStream。
- **意图路由 / 降级**：意图路由决定请求派给哪个渠道，默认是 Jev 语义路由，另有本地路由。没有有效的 Jev 判断、改按本地规则选路时，结果标记为降级。
- **有效配置**：每个配置项当前生效的值，来源是环境变量、配置文件或默认值之一；来自环境变量的字段在 App 里只读。
- **配置目录**：本机保存配置文件和活动记录的目录；App 可以切换，也可以恢复默认。
- **测试 / 用未保存的修改测试**：对点击时的有效配置（后者叠加草稿修改）发一次真实请求，结果不保存；草稿测试不能说成已保存配置通过了验证。
- **活动**：一次调用的元数据记录，来源是 App 或 CLI；运行中的记录随事件更新，不伪造完成百分比。
- **私有后端**：App 以 `--desktop-backend` 启动的 CLI 进程，只通过标准输入输出跟启动它的 App 通信；每个进程有新的 generation，旧进程的数据要丢弃。
- **自动维护**：CLI 在日常使用、版本变化后和此后每天检查已接入的 Agent 目标并更新 Skill，不需要 App 在运行，也不发网络请求；个人修改、缺失文件和未接入的目标都保留不动。

## 边界与考量

**做 / 不做**

- 不自带搜索。服务商测试、搜索、研究、`doctor` 和加 `--remote` 的 `route` 会调用服务商，可能消耗对方额度；读取状态、检查本地环境、不加 `--remote` 的 `route` 和 `deep` 都不发计费请求。
- 卸载 CLI 或插件后，配置和 Skills 仍在。
- 实验性能力保持显式的实验性标识。
- DeepSeek Harness 插件包是独立的有界桥接：工具只调用公开 CLI 的 JSON 输出，不暴露配置、安装、凭据、选服务商、shell 或任意命令；DSH 凭据不会传进 Smart Search，也不给主包加 DSH 依赖。

**排除了什么**

- codex-tweaks 只作结构和原生桌面体验的参考，不继承它的品牌、插件注入业务或全部实现。

**长期质量约束**

- 兼容性：CLI 的命令、参数、别名、输出和退出码保持兼容；观测消息不进入 CLI 的业务标准输出。
- 功能适宜性（功能正确性）：状态要有来源和时间，未知不等于正常；活动只展示真实发生的阶段、耗时、尝试和失败，不伪造进度或健康状态。
- 信息安全性（保密性）：Key 不进通用状态、详情或诊断，Web 与 CLI 的状态输出保持脱敏；活动记录不含请求参数、查询内容、请求头或凭据。
- 可靠性（容错性）：操作失败不损坏旧配置；保存时遇到版本冲突，保留草稿并提示刷新。
- 交互能力（包容性）：遵循各平台的键盘导航、可见焦点、系统缩放和主题习惯；状态同时给文字，不能只靠颜色。

## 想深入时

- 改选路 → `docs/jev-routing.md`
- 改研究流程的证据选路、原文回退和完成状态 → [研究证据流程](research-evidence.md)
- 用户视角的完整说明 → `docs/guide/zh-CN/`（英文在 `docs/guide/en/`）
- 开发与发布 → `docs/guide/zh-CN/development.md`；每版说明在 `.github/releases/`

## 证据索引

| 想找 | 落点 |
| --- | --- |
| CLI 入口与命令 | `src/smart_search/cli.py` |
| 搜索、抓取、研究的执行，兜底链 | `src/smart_search/service.py` |
| 意图路由与 Jev | `src/smart_search/intent_router.py`、`src/smart_search/jev.py`、`src/smart_search/jev_search.py` |
| 各服务商的适配 | `src/smart_search/providers/` |
| 配置、字段元数据与状态 | `src/smart_search/config.py`、`src/smart_search/ui_metadata.py`、`src/smart_search/ui_api.py` |
| 临时本地配置页 | `src/smart_search/ui_server.py` |
| 桌面私有后端 | `src/smart_search/desktop_backend.py`，以及同目录 desktop_ 开头的模块 |
| 活动记录 | `src/smart_search/activity.py` |
| Skill 安装与维护 | `src/smart_search/skill_installer.py`、`src/smart_search/skill_maintenance.py` |
| Skill 正文 | `skills/smart-search-cli/`；打包副本在 `src/smart_search/assets/skills/smart-search-cli/`，两份保持一致 |
| 运行时构建 | `packages/smart-search-dsh/scripts/build-runtime.mjs`、`desktop/scripts/build_backend.py` |
| CI | `.github/workflows/ci.yml` |
| DSH 插件包（实验性） | `packages/smart-search-dsh/` |
| 测试 | `tests/` |
| 开发命令 | `mise.toml`、`pyproject.toml` |
