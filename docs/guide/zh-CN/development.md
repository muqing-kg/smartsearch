[手册目录](../README.md) · [English](../en/development.md)

# 开发与发布

## 开发验证

仓库用 `mise.toml` 声明开发工具链。安装 [mise](https://mise.jdx.dev) 后，`mise install` 会装好固定版本的 Python 和 Node，同一份文件也把常用命令暴露为 task：

```bash
mise run install      # 创建 .venv，以可编辑模式安装包和 dev 依赖
mise run test         # 安装 dev 依赖并运行 pytest
mise run cli -- --v   # 从当前检出运行 CLI
mise run regression
mise run smoke
mise run check
mise run runtime:build   # 构建 DSH 插件使用的内置运行时
```

Python 任务共用当前检出的可编辑 `.venv`，包括 regression 和 smoke。额外开发脚本可通过 `mise run python path/to/script.py` 在同一环境执行。CI 独立覆盖 Python 3.10/3.12，并在 Windows 上以 Node 24 运行插件检查。

```powershell
.\.venv\Scripts\python.exe -m compileall -q src tests
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe -m smart_search.cli regression
.\.venv\Scripts\python.exe -m smart_search.cli smoke --mock --format json
```

DSH 插件在 `packages/smart-search-dsh`。在该目录下运行插件测试：

```powershell
node --test test/*.test.mjs
```

测试环境通过相应环境变量指向可用的 Python 解释器。

## DSH 插件包

`packages/smart-search-dsh` 就是 DSH 插件。它把 `desktop/scripts/build_backend.py` 构建的 Python 运行时打进插件的 `runtime` 目录。构建与校验：

```bash
cd packages/smart-search-dsh
pnpm run build:runtime
pnpm run verify:runtime
pnpm run check:package
```

## CI

`.github/workflows/ci.yml` 中的只读 `CI` workflow 在 pull request、推送到 `main` 和手动触发时运行。`test` job 在 Ubuntu Python 3.10/3.12 与 Windows Python 3.12 上运行 Python 测试、regression、mock smoke 与空白检查；`plugin-windows` job 在 Windows 上以 Node 24 同步环境、构建插件运行时、运行插件测试并校验包。

## 更新参考手册

修改命令、帮助或配置元数据后，在开发环境运行下面的命令，并检查两种语言的结果。

```sh
python scripts/generate_references.py
python -m pytest tests/test_guide.py
```
