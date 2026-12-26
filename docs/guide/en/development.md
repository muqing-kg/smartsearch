[Guide](../README.md) · [简体中文](../zh-CN/development.md)

# Development and releases

## Development

The repository declares its development toolchain in `mise.toml`. With [mise](https://mise.jdx.dev) installed, `mise install` provisions the pinned Python and Node versions, and the same file exposes the common commands as tasks:

```bash
mise run install      # create .venv and install the editable package with dev dependencies
mise run test         # install dev dependencies and run pytest
mise run cli -- --v   # run the CLI from this checkout
mise run regression
mise run smoke
mise run check
mise run runtime:build   # build the bundled runtime used by the DSH plugin
```

The Python tasks share the editable `.venv` checkout, including regression and smoke. `mise run python path/to/script.py` runs additional development scripts in that environment. CI independently tests Python 3.10/3.12 and runs the plugin checks on Windows with Node 24.

```powershell
.\.venv\Scripts\python.exe -m compileall -q src tests
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe -m smart_search.cli regression
.\.venv\Scripts\python.exe -m smart_search.cli smoke --mock --format json
```

The DSH plugin lives in `packages/smart-search-dsh`. Its tests run with:

```powershell
node --test test/*.test.mjs
```

from that directory, with the Python interpreter available through the test environment.

## DSH plugin package

`packages/smart-search-dsh` is the DSH plugin. It bundles the Python runtime built by `desktop/scripts/build_backend.py` into the plugin's `runtime` directory. Building and installing the package:

```bash
cd packages/smart-search-dsh
pnpm run build:runtime
pnpm run verify:runtime
pnpm run check:package
```

## CI

The read-only `CI` workflow in `.github/workflows/ci.yml` runs on pull requests, pushes to `main`, and manual dispatch. The `test` job runs the Python tests, regression, mock smoke, and whitespace check on Ubuntu Python 3.10/3.12 and Windows Python 3.12. The `plugin-windows` job syncs the environment, builds the plugin runtime, runs the plugin tests, and verifies the package on Windows with Node 24.

## Refresh the references

After changing commands, help text or config metadata, run the following in the development environment and review both languages.

```sh
python scripts/generate_references.py
python -m pytest tests/test_guide.py
```
