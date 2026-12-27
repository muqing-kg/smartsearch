"""Resolve the desktop's system proxy for providers that httpx does not auto-detect."""

from __future__ import annotations

import os
import sys
from fnmatch import fnmatchcase
from urllib.parse import urlsplit


def _matches_host(host: str, pattern: str) -> bool:
    host = host.strip().lower().strip("[]")
    pattern = pattern.strip().lower()
    if not pattern:
        return False
    if pattern == "<local>":
        return "." not in host
    if "://" in pattern:
        pattern = urlsplit(pattern).hostname or ""
    elif pattern.startswith("["):
        pattern = urlsplit("http://" + pattern).hostname or ""
    elif pattern.count(":") > 1:
        return host == pattern.strip("[]")
    else:
        pattern = pattern.split(":", 1)[0]
    subdomain_pattern = pattern.startswith(".")
    pattern = pattern.lstrip(".")
    if subdomain_pattern:
        return host == pattern or host.endswith("." + pattern)
    return bool(pattern) and fnmatchcase(host, pattern)


def _bypasses_proxy(host: str, override: str = "") -> bool:
    env_no_proxy = os.environ.get("no_proxy") or os.environ.get("NO_PROXY", "")
    patterns = [item.strip() for item in env_no_proxy.split(",") if item.strip()]
    patterns += [item.strip() for item in override.split(";") if item.strip()]
    return any(_matches_host(host, pattern) for pattern in patterns)


def _select_proxy(server: str, scheme: str) -> str | None:
    routes: dict[str, str] = {}
    for entry in server.split(";"):
        if "=" in entry:
            kind, address = entry.split("=", 1)
            routes[kind.strip().lower()] = address.strip()
        elif entry.strip():
            routes[""] = entry.strip()
    kind = scheme.lower()
    selected = kind if routes.get(kind) else ("http" if routes.get("http") else "")
    if not selected:
        selected = next((name for name in routes if name.startswith("socks") and routes[name]), "")
    address = routes.get(selected, "")
    if not address:
        selected = ""
        address = routes.get("", "")
    if not address:
        return None
    if "://" in address:
        return address
    if selected == "socks":
        return "socks5h://" + address
    return ("socks5://" if selected.startswith("socks") else "http://") + address


def system_proxy_for(target_url: str) -> str | None:
    """Return a loopback-capable system proxy when no environment proxy overrides it."""
    if sys.platform != "win32":
        return None
    # Environment proxy settings take precedence and are already handled by httpx.
    if any(os.environ.get(name) for name in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy")):
        return None
    parsed = urlsplit(target_url)
    host = (parsed.hostname or "").lower()
    if not host:
        return None
    try:
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Internet Settings") as key:
            enabled, _ = winreg.QueryValueEx(key, "ProxyEnable")
            if not int(enabled):
                return None
            server, _ = winreg.QueryValueEx(key, "ProxyServer")
            try:
                override, _ = winreg.QueryValueEx(key, "ProxyOverride")
            except OSError:
                override = ""
    except (OSError, ValueError, TypeError):
        return None
    if not isinstance(server, str) or not server.strip() or _bypasses_proxy(host, override if isinstance(override, str) else ""):
        return None
    return _select_proxy(server, parsed.scheme or "https")
