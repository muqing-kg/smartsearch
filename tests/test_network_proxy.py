from __future__ import annotations

import sys
from types import SimpleNamespace

from smart_search import network


class _Key:
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return None


def _windows_proxy(monkeypatch, values):
    def query(key, name):
        if name not in values:
            raise FileNotFoundError(name)
        return values[name], 1

    fake = SimpleNamespace(
        HKEY_CURRENT_USER=object(),
        OpenKey=lambda *args: _Key(),
        QueryValueEx=query,
    )
    monkeypatch.setitem(sys.modules, "winreg", fake)
    monkeypatch.setattr(network.sys, "platform", "win32")
    for name in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy", "NO_PROXY"):
        monkeypatch.delenv(name, raising=False)


def test_windows_system_proxy_is_detected(monkeypatch):
    _windows_proxy(monkeypatch, {"ProxyEnable": 1, "ProxyServer": "127.0.0.1:7890", "ProxyOverride": "localhost;*.local"})

    assert network.system_proxy_for("https://api.context7.com") == "http://127.0.0.1:7890"
    assert network.system_proxy_for("https://localhost.local") is None


def test_windows_proxy_supports_per_protocol_routes_and_no_proxy(monkeypatch):
    _windows_proxy(monkeypatch, {"ProxyEnable": 1, "ProxyServer": "http=127.0.0.1:7890;https=127.0.0.1:7891"})

    assert network.system_proxy_for("https://r.jina.ai") == "http://127.0.0.1:7891"
    monkeypatch.setenv("no_proxy", "r.jina.ai")
    assert network.system_proxy_for("https://r.jina.ai") is None


def test_windows_socks_only_system_proxy_is_detected(monkeypatch):
    _windows_proxy(monkeypatch, {"ProxyEnable": 1, "ProxyServer": "socks=127.0.0.1:1080"})

    assert network.system_proxy_for("https://r.jina.ai") == "socks5h://127.0.0.1:1080"


def test_environment_proxy_or_disabled_system_proxy_is_left_to_existing_client(monkeypatch):
    _windows_proxy(monkeypatch, {"ProxyEnable": 1, "ProxyServer": "127.0.0.1:7890"})
    monkeypatch.setenv("HTTPS_PROXY", "http://env-proxy:8080")

    assert network.system_proxy_for("https://r.jina.ai") is None
    monkeypatch.delenv("HTTPS_PROXY")
    _windows_proxy(monkeypatch, {"ProxyEnable": 0, "ProxyServer": "127.0.0.1:7890"})
    assert network.system_proxy_for("https://r.jina.ai") is None


def test_windows_proxy_override_matches_domain_suffix_and_ipv6(monkeypatch):
    _windows_proxy(monkeypatch, {"ProxyEnable": 1, "ProxyServer": "127.0.0.1:7890",
                                 "ProxyOverride": ".example.com;[::1]"})

    assert network.system_proxy_for("https://api.example.com") is None
    assert network.system_proxy_for("https://notexample.com") == "http://127.0.0.1:7890"
    assert network.system_proxy_for("http://[::1]:8000") is None
