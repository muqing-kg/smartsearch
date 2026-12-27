"""Private stdio bridge for the DSH plugin backend. No listener, shell, or mandatory daemon."""
from __future__ import annotations

import asyncio
import contextlib
import json
import io
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time
import uuid

from . import cli, service, ui_api
from .activity import ActivityStore, RETENTION_SECONDS
from .config import config
from .desktop_catalog import command_arguments, command_catalog
from .i18n import render_messages, resolve, tr, use_language
from .provider_errors import sanitize_provider_error_message as sanitize_error_message
from .ui_metadata import CONFIG_FIELDS

PROTOCOL_VERSION = 1
MAX_LINE = 2 * 1024 * 1024
RELEASE_URL = "https://github.com/muqing-kg/smartsearch/releases"
RUN_TIMEOUT_SECONDS = 1800


def engine_command(*arguments):
    if getattr(sys, "frozen", False):
        return [sys.executable, *arguments]
    return [sys.executable, "-m", "smart_search.desktop_entry", *arguments]


def absolute_directory(value):
    if not isinstance(value, str) or not value.strip() or not Path(value).expanduser().is_absolute():
        raise ValueError(tr('配置目录必须是绝对路径。'))
    return str(Path(value).expanduser().resolve())


def child_environment(directory):
    # Provider credentials travel only in the private worker's stdin snapshot.
    return {**{key: value for key, value in os.environ.items() if key not in config._CONFIG_KEYS},
            "SMART_SEARCH_CONFIG_DIR": directory, "PYTHONUTF8": "1"}


class Backend:
    def __init__(self, emit):
        self.emit = emit
        self.generation = uuid.uuid4().hex
        self.directory = ""
        self.initialized = False
        self.include_config_secrets = False
        self.language = "zh"  # Protocol v1 clients without a language keep their existing presentation.
        self.stopping = False
        self.runs = {}

    def event(self, name, data):
        self.emit(render_messages({"event": name, "generation": self.generation,
                                   "data": {**data, "generation": self.generation}}, self.language))

    def activity(self, params=None):
        params = params or {}
        directories = params.get("directories", [self.directory])
        if not isinstance(directories, list):
            raise ValueError(tr('最多可观察 20 个明确选择的配置目录。'))
        directories = list(dict.fromkeys(absolute_directory(value) for value in directories))
        if len(directories) > 20:
            raise ValueError(tr('最多可观察 20 个明确选择的配置目录。'))
        limit = params.get("limit", 100)
        if type(limit) is not int or not 1 <= limit <= 1000:
            raise ValueError(tr('limit 必须介于 1 与 1000。'))
        runs, errors, enabled = [], [], True
        for directory in directories:
            try:
                store = ActivityStore(directory)
                runs.extend(store.list_runs(limit))
                if directory == self.directory:
                    enabled = store.enabled()
            except (OSError, ValueError, sqlite3.Error):
                errors.append({"config_dir": directory, "error": tr('活动记录不可读，当前状态未知。')})
        by_id = {row["run_id"]: row for row in runs}
        # Copy before iterating: activity() runs off the event loop while start() edits self.runs.
        for run in list(self.runs.values()):
            if run["directory"] not in directories or run.get("history_cleared") or time.time() - run.get("finished_at", time.time()) > RETENTION_SECONDS:
                continue
            row = by_id.get(run["run_id"])
            if row is None:
                by_id[run["run_id"]] = self.run_metadata(run)
            elif run["status"] not in {"running", "cancelling"}:
                row["status"] = run["status"]
        runs = list(by_id.values())
        return {"ok": not errors, "runs": sorted(runs, key=lambda row: row["started_at"], reverse=True)[:limit],
                "errors": errors, "enabled": enabled}

    @staticmethod
    def run_metadata(run):
        now = time.time()
        terminal = run["status"] not in {"running", "cancelling"}
        result = run["result"] or {}
        return {"run_id": run["run_id"], "command": run["command"], "origin": "app", "config_dir": run["directory"],
                "version": cli._get_version(), "pid": run["process"].pid if run["process"] else None,
                "status": run["status"], "phase": "completed" if terminal else "running",
                "provider": result.get("provider") or run.get("provider", ""), "model": result.get("model", ""),
                "started_at": run["started_at"], "updated_at": run.get("finished_at", now),
                "finished_at": run.get("finished_at"), "elapsed_ms": (run.get("finished_at", now) - run["started_at"]) * 1000,
                "sequence": 0, "error_type": (run["result"] or {}).get("error_type", ""), "config_revision": "",
                "recorded": False}

    def state(self):
        data = ui_api.state()
        default_directory = config._default_config_dir().resolve()
        data.update(protocol_version=PROTOCOL_VERSION, version=cli._get_version(), generation=self.generation,
                    config_dir=self.directory, default_config_dir=str(default_directory),
                    is_default_config_dir=config._same_config_dir(Path(self.directory), default_directory),
                    commands=command_catalog(), activity=self.activity(), language=self.language)
        checks = {}
        for run in sorted(list(self.runs.values()), key=lambda item: item.get("finished_at", 0)):
            if run["command"] != "provider.test" or run["directory"] != self.directory or not run.get("finished_at"):
                continue
            result = run["result"] or {}
            checks[run["provider"]] = {"status": result.get("status", run["status"]), "checked_at": run["finished_at"],
                                       "source": "app", "scope": run["scope"], "probe": result.get("probe", "none"),
                                       "message": result.get("message", result.get("error", ""))}
        data["provider_checks"] = checks
        if self.include_config_secrets:
            # Only an opted-in native client receives editable credentials over
            # its private pipe. Shared Web/CLI status remains masked.
            effective = config.effective_values(masked=False)
            data["config_secrets"] = {
                field.key: effective.get(field.key, "")
                for field in CONFIG_FIELDS
                if field.kind == "secret" and config.get_config_source(field.key) != "environment"
            }
        return data

    def start(self, method, params):
        if sum(run["status"] in {"running", "cancelling"} for run in self.runs.values()) >= 8:
            raise ValueError(tr('最多同时运行 8 个任务。'))
        command = params.get("command") if method == "run.start" else method
        if method == "run.start":
            argv = command_arguments(command, params.get("arguments", []))
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                try:
                    cli.build_parser().parse_args(argv)
                except SystemExit as error:
                    raise ValueError(tr('参数无效，请检查必填项和参数范围。')) from error
        elif method == "provider.test":
            if params.get("provider") not in service.PROBE_KIND:
                raise ValueError(tr('未知服务商。'))
            raw_overrides = params.get("overrides", {})
            if not isinstance(raw_overrides, dict) or any(not isinstance(v, str) for v in raw_overrides.values()):
                raise ValueError(tr('overrides 必须是字符串键值对象。'))
            overrides = {}
            for key, value in raw_overrides.items():
                if not isinstance(key, str) or key.strip().upper() not in config._CONFIG_KEYS:
                    raise ValueError(tr('未知配置键。'))
                normalized = key.strip().upper()
                if value:
                    config._validate_config_value(normalized, value)
                overrides[normalized] = value
            params = {**params, "overrides": overrides}
        values = config.effective_values(masked=False)
        if method == "provider.test":
            values.update(params.get("overrides", {}))
        run_id = uuid.uuid4().hex
        payload = {"method": method, "command": command, "params": params, "values": values,
                   "sources": config.get_config_sources(), "config_dir": self.directory, "run_id": run_id,
                   "language": self.language}
        run = {"run_id": run_id, "status": "running", "result": None, "process": None, "cancel_requested": False,
               "directory": self.directory, "command": command, "started_at": time.time(),
               "deadline": time.time() + RUN_TIMEOUT_SECONDS,
               "provider": params.get("provider", "") if method == "provider.test" else "",
               "scope": "draft" if params.get("overrides") else "current"}
        self.runs[run_id] = run
        run["task"] = asyncio.create_task(self.execute(run, payload))
        # Results contain user content only in memory; keep a bounded recent set.
        completed = [key for key, value in self.runs.items() if value["status"] not in {"running", "cancelling"}]
        for key in completed[:-100]:
            self.runs.pop(key)
        return {"ok": True, "run_id": run_id}

    async def execute(self, run, payload):
        try:
            await asyncio.wait_for(self._execute_worker(run, payload), max(0.0, run["deadline"] - time.time()))
        except asyncio.TimeoutError:
            if run["cancel_requested"]:
                run.update(status="cancelled",
                           result={"ok": False, "error_type": "cancelled", "error": tr('任务已取消。')})
            else:
                run.update(status="failed", result={"ok": False, "error_type": "timeout",
                                                     "error": tr('任务运行超时，已终止。')})
        except (Exception, asyncio.CancelledError) as error:
            if run["cancel_requested"]:
                run.update(status="cancelled",
                           result={"ok": False, "error_type": "cancelled", "error": tr('任务已取消。')})
            else:
                run.update(status="failed",
                           result={"ok": False, "error_type": "runtime_error",
                                   "error": str(error) if isinstance(error, ValueError) else tr('任务进程中断或响应无效。')})
        finally:
            run["finished_at"] = time.time()
            process = run["process"]
            if process is not None and process.returncode is None:
                process.kill()
                await process.wait()
            with contextlib.suppress(Exception):
                ActivityStore(run["directory"]).finish(run["run_id"], 0 if run["status"] == "finished" else 5, run["status"],
                                                     error_type=(run["result"] or {}).get("error_type", ""))
            self.event("run", self.run_result(run["run_id"]))

    async def _execute_worker(self, run, payload):
        process = await asyncio.create_subprocess_exec(*engine_command("--desktop-worker"),
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
            env=child_environment(payload["config_dir"]),
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        run["process"] = process
        process.stdin.write((json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8"))
        await process.stdin.drain()
        if run["cancel_requested"]:
            process.stdin.write(b'{"cancel":true}\n')
            await process.stdin.drain()
        chunks, size = [], 0
        while chunk := await process.stdout.read(65536):
            size += len(chunk)
            if size > 32 * 1024 * 1024:
                process.kill()
                raise ValueError(tr('结果超过 32 MiB；请缩小请求或选择输出文件。'))
            chunks.append(chunk)
        output = b"".join(chunks)
        await process.wait()
        if not output or process.returncode:
            raise ValueError(tr('任务进程已中断。'))
        try:
            envelope = json.loads(output)
        except ValueError as error:
            raise ValueError(tr('任务进程中断或响应无效。')) from error
        if not isinstance(envelope, dict) or "status" not in envelope or "result" not in envelope:
            raise ValueError(tr('任务进程中断或响应无效。'))
        run.update(status=envelope["status"], result=envelope["result"])

    def run_result(self, run_id):
        if run_id not in self.runs:
            raise ValueError(tr('该任务不属于当前插件；外部进程只能观察。'))
        run = self.runs[run_id]
        return {"ok": True, "run_id": run_id, "status": run["status"], "result": run["result"]}

    async def cancel(self, run_id):
        self.run_result(run_id)
        run = self.runs[run_id]
        if run["status"] not in {"running", "cancelling"}:
            return self.run_result(run_id)
        run["cancel_requested"], run["status"] = True, "cancelling"
        process = run["process"]
        if process is not None and process.returncode is None:
            with contextlib.suppress(BrokenPipeError, ConnectionResetError):
                process.stdin.write(b'{"cancel":true}\n')
                await process.stdin.drain()
        asyncio.create_task(self.cancel_deadline(run))
        return {"ok": True, "run_id": run_id, "status": "cancelling"}

    async def cancel_deadline(self, run):
        try:
            await asyncio.wait_for(asyncio.shield(run["task"]), 3)
        except asyncio.TimeoutError:
            process = run["process"]
            if process is not None and process.returncode is None:
                process.kill()
                with contextlib.suppress(Exception):
                    await asyncio.wait_for(process.wait(), 2)

    async def close(self):
        self.stopping = True
        for run_id in list(self.runs):
            await self.cancel(run_id)
        await asyncio.gather(*(run["task"] for run in self.runs.values()), return_exceptions=True)

    async def handle(self, method, params):
        if method == "initialize":
            with use_language(self.language):
                self.language = resolve(params.get("lang", "zh"))
        with use_language(self.language):
            return render_messages(await self._handle(method, params), self.language)

    async def _handle(self, method, params):
        if method == "ping":
            return {"protocol_version": 1, "version": cli._get_version(), "generation": self.generation}
        if method == "initialize":
            if type(params.get("protocol_version")) is not int or params["protocol_version"] != PROTOCOL_VERSION:
                raise ValueError(tr('插件与引擎协议版本不兼容，请更新插件或引擎。'))
            self.directory = absolute_directory(params.get("config_dir") or str(config.config_file.parent))
            self.initialized = True
            self.include_config_secrets = params.get("include_config_secrets") is True
        if not self.initialized:
            raise ValueError(tr('请先完成协议版本握手。'))
        if method in {"initialize", "get_state"}:
            with config.snapshot(directory=self.directory):
                return await asyncio.to_thread(self.state)
        if method == "config.preview":
            with config.snapshot(directory=self.directory):
                values = dict(params.get("set", {}))
                values.update({key: "" for key in params.get("unset", [])})
                return ui_api.preview({"values": values})
        if method == "config.apply":
            with config.snapshot(directory=self.directory):
                if not isinstance(params.get("revision"), str):
                    raise ValueError(tr('保存必须带上当前配置 revision。'))
                return ui_api.apply_config(params)
        if method in {"run.start", "provider.test"}:
            with config.snapshot(directory=self.directory):
                return self.start(method, params)
        if method == "providers.reset":
            with config.snapshot(directory=self.directory):
                return ui_api.reset_health(params)
        if method == "run.result":
            return self.run_result(params.get("run_id"))
        if method == "run.cancel":
            return await self.cancel(params.get("run_id"))
        if method == "activity.list":
            return await asyncio.to_thread(self.activity, params)
        if method == "activity.details":
            directory = absolute_directory(params.get("config_dir", self.directory))
            run_id = str(params.get("run_id", ""))
            own_run = self.runs.get(run_id)
            try:
                details = ActivityStore(directory).details(run_id)
            except (OSError, sqlite3.Error):
                if own_run is None:
                    raise
                details = {"ok": False}
            if not details["ok"] and own_run is not None and own_run["directory"] == directory:
                return {"ok": True, "run": self.run_metadata(own_run), "events": [], "events_truncated": False,
                        "note": tr('这次任务的活动未持久记录，当前状态来自插件自有进程。')}
            return details
        if method == "activity.clear":
            ActivityStore(self.directory).clear()
            for run in self.runs.values():
                if run["directory"] == self.directory and run["status"] not in {"running", "cancelling"}:
                    run["history_cleared"] = True
            return {"ok": True}
        if method == "activity.enabled":
            if type(params.get("enabled")) is not bool:
                raise ValueError(tr('enabled 必须为布尔值。'))
            ActivityStore(self.directory).set_enabled(params["enabled"])
            return {"ok": True, "enabled": params["enabled"]}
        if method == "shutdown":
            await self.close()
            return {"ok": True}
        raise ValueError(tr('未知协议方法。'))


async def serve():
    def emit(data):
        print(json.dumps(data, ensure_ascii=False, separators=(",", ":")), flush=True)

    backend = Backend(emit)

    async def poll():
        while not backend.stopping:
            await asyncio.sleep(1)
            if backend.initialized:
                try:
                    backend.event("activity", await asyncio.to_thread(backend.activity))
                except Exception:
                    # One bad scan must not stop the desktop polling loop.
                    pass

    poller = asyncio.create_task(poll())
    try:
        while not backend.stopping:
            line = await asyncio.to_thread(sys.stdin.buffer.readline, MAX_LINE + 1)
            if not line:
                break
            identifier = None
            try:
                if len(line) > MAX_LINE:
                    raise ValueError(tr('请求超过允许长度。'))
                request = json.loads(line)
                if not isinstance(request, dict) or type(request.get("id")) is not int or request["id"] <= 0:
                    raise ValueError(tr('请求必须包含正整数 id。'))
                identifier = request["id"]
                params = request.get("params", {})
                if not isinstance(params, dict):
                    raise ValueError(tr('params 必须是对象。'))
                result = await backend.handle(request.get("method"), params)
                emit({"id": identifier, "generation": backend.generation, "result": result})
            except Exception as error:
                with use_language(backend.language):
                    message = sanitize_error_message(str(error)) if isinstance(error, ValueError) else tr("本地操作失败，请检查目录权限或重新启动插件。")
                emit({"id": identifier, "generation": backend.generation, "error": {"code": "parameter_error" if isinstance(error, ValueError) else "runtime_error", "message": message}})
                if len(line) > MAX_LINE:
                    break
    finally:
        poller.cancel()
        await backend.close()


def main():
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if stream is not None and hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    asyncio.run(serve())
    return 0
