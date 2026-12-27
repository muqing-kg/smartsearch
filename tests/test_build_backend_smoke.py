import importlib.util
import json
import subprocess
from pathlib import Path

import pytest


ROOT = Path(__file__).resolve().parents[1]


def _load_build_backend():
    path = ROOT / "desktop" / "scripts" / "build_backend.py"
    spec = importlib.util.spec_from_file_location("build_backend_smoke", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _responses():
    return [
        {"id": 1, "result": {"protocol_version": 1, "version": "1.2.3"}},
        {"id": 2, "result": {"ok": True}},
    ]


def test_smoke_backend_sends_protocol_requests(monkeypatch, tmp_path):
    module = _load_build_backend()
    stdout = "\n".join(json.dumps(item) for item in _responses())
    calls = []

    def fake_run(argv, **kwargs):
        calls.append((argv, kwargs))
        return subprocess.CompletedProcess(argv, 0, stdout=stdout, stderr="")

    monkeypatch.setattr(module.subprocess, "run", fake_run)
    backend = tmp_path / "backend.exe"
    module.smoke_backend(backend, tmp_path, "1.2.3")

    argv, kwargs = calls[-1]
    assert argv == [str(backend), "--desktop-backend"]
    assert kwargs["timeout"] == 45
    assert kwargs["encoding"] == "utf-8"
    requests = [json.loads(line) for line in kwargs["input"].splitlines()]
    assert [item["id"] for item in requests] == [1, 2]
    assert requests[0]["method"] == "initialize"
    assert requests[0]["params"]["protocol_version"] == 1
    config_dir = Path(requests[0]["params"]["config_dir"])
    assert config_dir.is_absolute() and config_dir.is_dir()
    assert requests[1] == {"id": 2, "method": "shutdown", "params": {}}


@pytest.mark.parametrize("responses,version", [
    ([{"id": 1, "result": {"protocol_version": 1, "version": "1.2.3"}}], "1.2.3"),
    ([{"id": 1, "result": {"protocol_version": 1, "version": "9.9.9"}}, {"id": 2, "result": {"ok": True}}], "1.2.3"),
    ([{"id": 1, "error": {"message": "bad"}}, {"id": 2, "result": {"ok": True}}], "1.2.3"),
    ([{"id": 1, "result": {"protocol_version": 1, "version": "1.2.3"}}, {"id": 2, "result": {"ok": False}}], "1.2.3"),
    ([{"id": 1, "result": None}, {"id": 2, "result": {"ok": True}}], "1.2.3"),
    ([{"id": 1, "result": {"protocol_version": 1, "version": "1.2.3"}}, {"id": 2, "result": "done"}], "1.2.3"),
    ([{"id": 1, "result": {"protocol_version": 2, "version": "1.2.3"}}, {"id": 2, "result": {"ok": True}}], "1.2.3"),
    ([{"id": 2, "result": {"ok": True}}, {"id": 1, "result": {"protocol_version": 1, "version": "1.2.3"}}], "1.2.3"),
])
def test_smoke_backend_rejects_invalid_protocol(monkeypatch, tmp_path, responses, version):
    module = _load_build_backend()
    stdout = "\n".join(json.dumps(item) for item in responses)
    completed = subprocess.CompletedProcess(["backend"], 0, stdout=stdout, stderr="")
    monkeypatch.setattr(module.subprocess, "run", lambda *args, **kwargs: completed)
    with pytest.raises(RuntimeError):
        module.smoke_backend(tmp_path / "backend.exe", tmp_path, version)


@pytest.mark.parametrize("returncode,error", [
    (1, None),
    (0, subprocess.TimeoutExpired([], 45)),
])
def test_smoke_backend_rejects_failed_or_timed_out_process(monkeypatch, tmp_path, returncode, error):
    module = _load_build_backend()
    if error is not None:
        monkeypatch.setattr(module.subprocess, "run", lambda *args, **kwargs: (_ for _ in ()).throw(error))
    else:
        completed = subprocess.CompletedProcess(["backend"], returncode, stdout="", stderr="failed")
        monkeypatch.setattr(module.subprocess, "run", lambda *args, **kwargs: completed)
    with pytest.raises(RuntimeError):
        module.smoke_backend(tmp_path / "backend.exe", tmp_path, "1.2.3")
