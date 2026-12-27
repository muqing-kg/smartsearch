from .i18n import tr
import json
import math
import os
import sys
import hashlib
import time
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path

from .state_files import file_lock
from .jev import JEV_DEFAULTS, JevSettings, validate_jev_value
from .intent_router import ALLOWED_INTENT_ROUTER_MODES, normalize_router_mode

_snapshot = ContextVar("smart_search_config_snapshot", default=None)

class Config:
    _instance = None
    _SETUP_COMMAND = (
        "Run `smart-search setup`, or configure OPENAI_COMPATIBLE_API_URL and "
        "OPENAI_COMPATIBLE_API_KEY, then run `smart-search doctor --format json`."
    )
    _DEFAULT_MODEL = ""
    _DEFAULT_OPENAI_COMPATIBLE_API_MODE = "chat-completions"
    _DEFAULT_VALIDATION_LEVEL = "balanced"
    _DEFAULT_FALLBACK_MODE = "auto"
    _DEFAULT_MINIMUM_PROFILE = "standard"
    _DEFAULT_INTENT_ROUTER_MODE = "jev"
    _DEFAULT_INTENT_ROUTER_TIMEOUT_SECONDS = "8"
    _DEFAULT_SEARCH_TIMEOUT_SECONDS = "300"
    _DEFAULT_PROVIDER_COOLDOWN_SECONDS = "900"
    _DEFAULT_PROVIDER_FAILURE_THRESHOLD = "2"
    _DEFAULT_INTENT_EMBEDDING_THRESHOLD = "0.74"
    _DEFAULT_INTENT_EMBEDDING_MARGIN = "0.05"
    _PROVIDER_TIMEOUT_DEFAULTS = {
        "TAVILY_TIMEOUT_SECONDS": "30", "ANYSEARCH_TIMEOUT_SECONDS": "30",
        "SCIVERSE_TIMEOUT_SECONDS": "30", "EXA_TIMEOUT_SECONDS": "30",
        "CONTEXT7_TIMEOUT_SECONDS": "30", "ZHIPU_TIMEOUT_SECONDS": "30",
        "ZHIPU_MCP_TIMEOUT_SECONDS": "30", "JINA_TIMEOUT_SECONDS": "30",
        "SPECSTREAM_TIMEOUT_SECONDS": "30", "TINYFISH_TIMEOUT_SECONDS": "150",
        "YUANBAO_TIMEOUT_SECONDS": "30", "DEEPSEEK_TIMEOUT_SECONDS": "60",
    }
    _ALLOWED_OPENAI_COMPATIBLE_REASONING_EFFORTS = {"none", "low", "medium", "high", "xhigh"}
    _ALLOWED_OPENAI_COMPATIBLE_API_MODES = {"chat-completions", "responses"}
    # Responses tools the OpenAI-compatible channel may attach to search(); empty sends none.
    _ALLOWED_OPENAI_COMPATIBLE_TOOLS = {"web_search", "web_search_preview", "x_search"}
    _WEB_SEARCH_TOOL_TYPES = {"web_search", "web_search_preview"}
    _BOOL_VALUES = {"true", "false", "1", "0", "yes", "no", "on", "off"}
    _TRUE_VALUES = {"true", "1", "yes", "on"}
    _ALLOWED_VALIDATION_LEVELS = {"fast", "balanced", "strict"}
    _ALLOWED_FALLBACK_MODES = {"auto", "off"}
    _ALLOWED_MINIMUM_PROFILES = {"standard", "off"}
    _ALLOWED_LOG_LEVELS = {"DEBUG", "INFO", "WARNING", "ERROR"}
    _ALLOWED_INTENT_ROUTER_MODES = ALLOWED_INTENT_ROUTER_MODES
    RETIRED_ROUTER_KEYS = {
        "INTENT_EMBEDDING_API_URL", "INTENT_EMBEDDING_API_KEY", "INTENT_EMBEDDING_MODEL",
        "INTENT_EMBEDDING_THRESHOLD", "INTENT_EMBEDDING_MARGIN",
        "INTENT_CLASSIFIER_API_URL", "INTENT_CLASSIFIER_API_KEY", "INTENT_CLASSIFIER_MODEL",
        "INTENT_ROUTER_TIMEOUT_SECONDS",
    }
    PROVIDER_ENABLED_KEYS: dict[str, str] = {
        "openai-compatible": "OPENAI_COMPATIBLE_ENABLED",
        "context7": "CONTEXT7_ENABLED",
        "exa": "EXA_ENABLED",
        "zhipu": "ZHIPU_ENABLED",
        "zhipu-mcp": "ZHIPU_MCP_ENABLED",
        "zhipu-mcp-reader": "ZHIPU_MCP_READER_ENABLED",
        "tavily": "TAVILY_ENABLED",
        "firecrawl": "FIRECRAWL_ENABLED",
        "tinyfish": "TINYFISH_ENABLED",
        "yuanbao": "YUANBAO_ENABLED",
        "deepseek": "DEEPSEEK_ENABLED",
        "specstream": "SPECSTREAM_ENABLED",
        "jina": "JINA_ENABLED",
        "anysearch": "ANYSEARCH_ENABLED",
        "sciverse": "SCIVERSE_ENABLED",
    }
    _CONFIG_KEYS = {
        "SMART_SEARCH_LANGUAGE",
        "OPENAI_COMPATIBLE_API_URL",
        "OPENAI_COMPATIBLE_API_KEY",
        "OPENAI_COMPATIBLE_MODEL",
        "OPENAI_COMPATIBLE_FALLBACK_MODELS",
        "OPENAI_COMPATIBLE_API_MODE",
        "OPENAI_COMPATIBLE_TOOLS",
        "OPENAI_COMPATIBLE_REASONING_EFFORT",
        "OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH",
        "OPENAI_COMPATIBLE_STREAM",
        "SMART_SEARCH_VALIDATION_LEVEL",
        "SMART_SEARCH_FALLBACK_MODE",
        "SMART_SEARCH_MINIMUM_PROFILE",
        "SMART_SEARCH_RESEARCH_PREFERRED_PROVIDERS",
        "SMART_SEARCH_RESEARCH_DISABLED_PROVIDERS",
        "SMART_SEARCH_INTENT_ROUTER",
        "SMART_SEARCH_TIMEOUT_SECONDS",
        "SMART_SEARCH_PROVIDER_COOLDOWN_SECONDS",
        "SMART_SEARCH_PROVIDER_FAILURE_THRESHOLD",
        "INTENT_EMBEDDING_API_URL",
        "INTENT_EMBEDDING_API_KEY",
        "INTENT_EMBEDDING_MODEL",
        "INTENT_EMBEDDING_THRESHOLD",
        "INTENT_EMBEDDING_MARGIN",
        "INTENT_CLASSIFIER_API_URL",
        "INTENT_CLASSIFIER_API_KEY",
        "INTENT_CLASSIFIER_MODEL",
        "INTENT_ROUTER_TIMEOUT_SECONDS",
        "EXA_API_KEY",
        "EXA_BASE_URL",
        "EXA_TIMEOUT_SECONDS",
        "CONTEXT7_API_KEY",
        "CONTEXT7_BASE_URL",
        "CONTEXT7_TIMEOUT_SECONDS",
        "ZHIPU_API_KEY",
        "ZHIPU_API_URL",
        "ZHIPU_SEARCH_ENGINE",
        "ZHIPU_TIMEOUT_SECONDS",
        "ZHIPU_MCP_API_KEY",
        "ZHIPU_MCP_SEARCH_API_URL",
        "ZHIPU_MCP_READER_API_URL",
        "ZHIPU_MCP_ZREAD_API_URL",
        "ZHIPU_MCP_TIMEOUT_SECONDS",
        "JINA_API_KEY",
        "JINA_READER_API_URL",
        "JINA_RESPOND_WITH",
        "JINA_TIMEOUT_SECONDS",
        "TAVILY_API_KEY",
        "TAVILY_API_URL",
        "TAVILY_ENABLED",
        "TAVILY_TIMEOUT_SECONDS",
        "FIRECRAWL_API_KEY",
        "FIRECRAWL_API_URL",
        "TINYFISH_API_KEY",
        "TINYFISH_SEARCH_API_URL",
        "TINYFISH_FETCH_API_URL",
        "TINYFISH_TIMEOUT_SECONDS",
        "YUANBAO_SECRET_ID",
        "YUANBAO_SECRET_KEY",
        "YUANBAO_API_URL",
        "YUANBAO_TIMEOUT_SECONDS",
        "DEEPSEEK_API_KEY",
        "DEEPSEEK_API_URL",
        "DEEPSEEK_TIMEOUT_SECONDS",
        "SPECSTREAM_API_KEY",
        "SPECSTREAM_SEARCH_API_URL",
        "SPECSTREAM_FETCH_API_URL",
        "SPECSTREAM_TIMEOUT_SECONDS",
        "ANYSEARCH_API_KEY",
        "ANYSEARCH_API_URL",
        "ANYSEARCH_TIMEOUT_SECONDS",
        "SCIVERSE_API_TOKEN",
        "SCIVERSE_API_URL",
        "SCIVERSE_TIMEOUT_SECONDS",
        "SMART_SEARCH_DEBUG",
        "SMART_SEARCH_LOG_LEVEL",
        "SMART_SEARCH_LOG_DIR",
        "SMART_SEARCH_RETRY_MAX_ATTEMPTS",
        "SMART_SEARCH_RETRY_MULTIPLIER",
        "SMART_SEARCH_RETRY_MAX_WAIT",
        "SMART_SEARCH_OUTPUT_CLEANUP",
        "SMART_SEARCH_LOG_TO_FILE",
        "SSL_VERIFY",
    }
    _CONFIG_KEYS.update(JEV_DEFAULTS)
    _CONFIG_KEYS.update(PROVIDER_ENABLED_KEYS.values())
    _LEGACY_CONFIG_KEYS: dict[str, str] = {
        "XAI_API_URL": "OPENAI_COMPATIBLE_API_URL",
        "XAI_API_KEY": "OPENAI_COMPATIBLE_API_KEY",
        "XAI_MODEL": "OPENAI_COMPATIBLE_MODEL",
        "XAI_TOOLS": "OPENAI_COMPATIBLE_TOOLS",
        "XAI_REASONING_EFFORT": "OPENAI_COMPATIBLE_REASONING_EFFORT",
        "XAI_STREAM": "OPENAI_COMPATIBLE_STREAM",
        "XAI_ENABLED": "OPENAI_COMPATIBLE_ENABLED",
    }
    # Keys validated on write. The four original entries validate unconditionally;
    # the rest skip an empty value, which every getter already reads as "unset".
    _PLAIN_FLOAT_KEYS = frozenset({
        "INTENT_ROUTER_TIMEOUT_SECONDS",
        "SMART_SEARCH_RETRY_MULTIPLIER",
        "EXA_TIMEOUT_SECONDS",
        "CONTEXT7_TIMEOUT_SECONDS",
        "ZHIPU_TIMEOUT_SECONDS",
        "ZHIPU_MCP_TIMEOUT_SECONDS",
        "JINA_TIMEOUT_SECONDS",
        "TAVILY_TIMEOUT_SECONDS",
        "ANYSEARCH_TIMEOUT_SECONDS",
        "SCIVERSE_TIMEOUT_SECONDS",
    })
    _PLAIN_INT_KEYS = frozenset({
        "SMART_SEARCH_RETRY_MAX_ATTEMPTS",
        "SMART_SEARCH_RETRY_MAX_WAIT",
    })
    _UNIT_INTERVAL_KEYS = frozenset({
        "INTENT_EMBEDDING_THRESHOLD",
        "INTENT_EMBEDDING_MARGIN",
    })

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._config_file = None
            cls._instance._config_dir_source = None
        return cls._instance

    @staticmethod
    def _default_config_dir() -> Path:
        if sys.platform.startswith("win"):
            local_appdata = os.getenv("LOCALAPPDATA")
            if local_appdata:
                return Path(local_appdata).expanduser() / "smart-search"
        return Path.home() / ".config" / "smart-search"

    @staticmethod
    def _legacy_windows_config_dir() -> Path:
        return Path.home() / ".config" / "smart-search"

    @staticmethod
    def _config_dir_override_value() -> str:
        return os.getenv("SMART_SEARCH_CONFIG_DIR") or ""

    @staticmethod
    def _same_config_dir(left: Path, right: Path) -> bool:
        left_text = os.path.abspath(os.path.expanduser(str(left)))
        right_text = os.path.abspath(os.path.expanduser(str(right)))
        if sys.platform.startswith("win"):
            left_text = left_text.replace("/", "\\").rstrip("\\").lower()
            right_text = right_text.replace("/", "\\").rstrip("\\").lower()
        else:
            left_text = left_text.rstrip("/")
            right_text = right_text.rstrip("/")
        return left_text == right_text

    @classmethod
    def _config_dir_override_matches_default(cls) -> bool:
        env_dir = cls._config_dir_override_value()
        if not env_dir:
            return False
        return cls._same_config_dir(Path(env_dir).expanduser(), cls._default_config_dir())

    @staticmethod
    def _resolve_config_dir() -> tuple[Path, str]:
        env_dir = os.getenv("SMART_SEARCH_CONFIG_DIR")
        if env_dir:
            return Path(env_dir).expanduser(), "environment"
        default_dir = Config._default_config_dir()
        if sys.platform.startswith("win"):
            legacy_dir = Config._legacy_windows_config_dir()
            if legacy_dir != default_dir and not (default_dir / "config.json").exists() and (legacy_dir / "config.json").exists():
                return legacy_dir, "legacy_windows_home"
        return default_dir, "default"

    @staticmethod
    def _safe_mkdir(p: Path) -> bool:
        try:
            p.mkdir(parents=True, exist_ok=True)
            return True
        except (PermissionError, OSError):
            return False

    @property
    def config_file(self) -> Path:
        snapshot = _snapshot.get()
        if snapshot is not None:
            return snapshot["path"]
        if self._config_file is None:
            config_dir, config_dir_source = self._resolve_config_dir()
            ok = self._safe_mkdir(config_dir)
            if config_dir_source == "default" and not ok:
                cwd_dir = Path.cwd() / ".smart-search"
                if self._safe_mkdir(cwd_dir):
                    config_dir = cwd_dir
                    config_dir_source = "cwd_fallback"
            self._config_file = config_dir / "config.json"
            self._config_dir_source = config_dir_source
        return self._config_file

    @property
    def config_dir_source(self) -> str:
        snapshot = _snapshot.get()
        if snapshot is not None:
            return snapshot["source"]
        if self._config_file is None:
            _ = self.config_file
        return self._config_dir_source or "override"

    @classmethod
    def _normalize_legacy_xai_config(cls, data: dict) -> dict:
        """Migrate legacy xAI values only where the canonical channel permits it."""
        normalized = dict(data)
        aliases = cls._LEGACY_CONFIG_KEYS
        if not any(old in normalized for old in aliases):
            return normalized
        if "OPENAI_COMPATIBLE_API_KEY" in normalized or (
            normalized.get("OPENAI_COMPATIBLE_ENABLED") not in (None, "")
            and str(normalized["OPENAI_COMPATIBLE_ENABLED"]).strip().lower() not in cls._TRUE_VALUES
        ):
            for old_key in aliases:
                normalized.pop(old_key, None)
            return normalized
        payload_keys = [key for key in aliases if key != "XAI_ENABLED"]
        if not any(normalized.get(key) not in (None, "") for key in payload_keys):
            for old_key in aliases:
                normalized.pop(old_key, None)
            return normalized
        legacy_url = normalized.get("XAI_API_URL") or "https://api.x.ai/v1"
        canonical_url = normalized.get("OPENAI_COMPATIBLE_API_URL")
        if (
            normalized.get("XAI_API_KEY") not in (None, "")
            and canonical_url not in (None, "")
            and str(canonical_url).strip().rstrip("/") != str(legacy_url).strip().rstrip("/")
        ):
            # Keep the old credential dormant rather than sending it to an endpoint
            # the user configured for a different channel.
            return normalized
        for old_key, new_key in aliases.items():
            old_value = normalized.get(old_key)
            if old_key == "XAI_ENABLED" or old_value in (None, ""):
                continue
            if normalized.get(new_key) in (None, ""):
                normalized[new_key] = old_value
        legacy_enabled = normalized.get("XAI_ENABLED")
        if legacy_enabled not in (None, "") and str(legacy_enabled).strip().lower() not in cls._TRUE_VALUES:
            if normalized.get("OPENAI_COMPATIBLE_ENABLED") in (None, ""):
                normalized["OPENAI_COMPATIBLE_ENABLED"] = "false"
        if normalized.get("OPENAI_COMPATIBLE_API_URL") in (None, ""):
            normalized["OPENAI_COMPATIBLE_API_URL"] = legacy_url
        if normalized.get("OPENAI_COMPATIBLE_MODEL") in (None, ""):
            normalized["OPENAI_COMPATIBLE_MODEL"] = normalized.get("XAI_MODEL") or "grok-4-fast"
        if normalized.get("OPENAI_COMPATIBLE_TOOLS") in (None, ""):
            normalized["OPENAI_COMPATIBLE_TOOLS"] = normalized.get("XAI_TOOLS") or "web_search,x_search"
        # The retired xAI provider only spoke the Responses API; preserve that
        # protocol when an old config file is read through the unified channel.
        if normalized.get("OPENAI_COMPATIBLE_API_MODE") in (None, ""):
            normalized["OPENAI_COMPATIBLE_API_MODE"] = "responses"
        for old_key in aliases:
            normalized.pop(old_key, None)
        return normalized

    @classmethod
    def _resolved_environment(cls, saved: dict[str, str]) -> tuple[dict[str, str], dict[str, str]]:
        legacy_env = {key: os.environ[key] for key in cls._LEGACY_CONFIG_KEYS if key in os.environ}
        canonical_env = {key: os.environ[key] for key in cls._CONFIG_KEYS if key in os.environ}
        resolved = cls._normalize_legacy_xai_config({**legacy_env, **saved, **canonical_env})
        without_legacy = cls._normalize_legacy_xai_config({**saved, **canonical_env})
        values = {key: str(value) for key, value in resolved.items()
                  if key in cls._CONFIG_KEYS and value is not None}
        sources = {
            key: "environment" if key in canonical_env or without_legacy.get(key) != value
            else "config_file" if key in saved else "default"
            for key, value in values.items()
        }
        return values, sources

    def _load_config_file(self, *, strict: bool = False) -> dict:
        try:
            with open(self.config_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
                if not isinstance(data, dict):
                    if strict:
                        raise ValueError(tr('配置文件不是 JSON 对象；请先修复，原文件未修改。'))
                    return {}
                return self._normalize_legacy_xai_config(data)
        except FileNotFoundError:
            return {}
        except (OSError, UnicodeError, json.JSONDecodeError):
            if strict:
                raise ValueError(tr('无法读取有效配置；请检查文件和权限，原文件未修改。')) from None
            return {}

    @staticmethod
    def _read_config_bytes(path: Path, attempts: int = 4) -> bytes:
        for attempt in range(attempts):
            try:
                return path.read_bytes()
            except FileNotFoundError:
                return b""
            except OSError:
                if attempt + 1 == attempts:
                    raise
                # Windows readers (antivirus, concurrent readers) briefly lock
                # config.json during atomic replacement; retry before failing.
                time.sleep(0.05 * (attempt + 1))
        return b""

    def revision(self) -> str:
        raw = self._read_config_bytes(self.config_file)
        return hashlib.sha256(raw).hexdigest()

    def snapshot_revision(self) -> str:
        snapshot = _snapshot.get()
        if snapshot is not None and snapshot.get("revision") is not None:
            return snapshot["revision"]
        return self.revision()

    def effective_values(self, masked: bool = True) -> dict[str, str]:
        snapshot = _snapshot.get()
        if snapshot is not None:
            values = dict(snapshot["values"])
        else:
            values, _ = self._resolved_environment(self.get_saved_config(masked=False))
        mode = values.get("SMART_SEARCH_INTENT_ROUTER", "").strip().lower()
        if mode in self._ALLOWED_INTENT_ROUTER_MODES:
            values["SMART_SEARCH_INTENT_ROUTER"] = normalize_router_mode(mode)
        return {key: self._mask_if_secret(key, value) for key, value in values.items()} if masked else values

    @contextmanager
    def snapshot(self, values: dict[str, str] | None = None, *, merge: bool = True, directory: str = "",
                 source_overrides: dict[str, str] | None = None):
        """Freeze one invocation without changing process-wide environment variables."""
        previous = _snapshot.get()
        if directory:
            path = Path(directory).expanduser()
            if not path.is_absolute():
                raise ValueError(tr('配置目录必须是绝对路径。'))
            path = path / "config.json"
            source = self.config_dir_source if self._config_file is not None and path == self._config_file else "override"
        else:
            path, source = self.config_file, self.config_dir_source
        if previous is not None and not directory:
            resolved, sources = dict(previous["values"]), dict(previous["sources"])
            revision = previous.get("revision")
            saved = dict(previous.get("saved", {}))
        else:
            # Values and optimistic revision must describe the very same bytes.
            # Read atomically replaced files once; read-only profiles need no lock file.
            try:
                raw = self._read_config_bytes(path)
            except OSError as exc:
                raise ValueError(tr('无法读取有效配置；请检查文件和权限，原文件未修改。')) from exc
            try:
                data = json.loads(raw or b"{}")
            except (ValueError, UnicodeError):
                data = {}
            saved = self.get_saved_config(masked=False, data=data if isinstance(data, dict) else {})
            revision = hashlib.sha256(raw).hexdigest()
            resolved, sources = self._resolved_environment(saved)
            sources = {key: sources.get(key, "default") for key in self._CONFIG_KEYS}
        if not merge:
            resolved = {}
        resolved.update({key: str(value) for key, value in (values or {}).items()})
        if source_overrides is not None:
            sources = {key: source_overrides.get(key, "default") for key in self._CONFIG_KEYS}
        token = _snapshot.set({"path": path, "source": source, "values": resolved, "sources": sources,
                               "revision": revision, "saved": saved})
        try:
            yield
        finally:
            _snapshot.reset(token)

    def secret_values(self) -> tuple[str, ...]:
        return tuple(value for key, value in self.effective_values(masked=False).items()
                     if value and any(part in key for part in ("KEY", "TOKEN", "SECRET")))

    def _save_config_file(self, config_data: dict) -> None:
        """Write config.json atomically.

        A truncating in-place write can leave an empty or half-written file if the
        process dies mid-save, and an empty config.json silently means "no API keys
        configured". Write a private temp file and rename it over the target instead,
        the same way ``provider_health._save`` already does.
        """
        path = self.config_file
        temp_path = path.with_name(f"{path.name}.{os.getpid()}.tmp")
        try:
            # A temp file left behind by a crash would make O_EXCL fail forever.
            try:
                os.unlink(temp_path)
            except FileNotFoundError:
                pass
            # O_EXCL refuses to follow a planted symlink; 0o600 means the file
            # holding API keys is never world-readable, not even momentarily.
            fd = os.open(temp_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            try:
                handle = os.fdopen(fd, "w", encoding="utf-8")
            except BaseException:
                os.close(fd)
                raise
            with handle as f:
                json.dump(config_data, f, ensure_ascii=False, indent=2)
            for attempt in range(5):
                try:
                    os.replace(temp_path, path)
                    break
                except PermissionError:
                    if attempt == 4:
                        raise
                    time.sleep(0.05 * (attempt + 1))
        except (IOError, PermissionError, OSError, TypeError, ValueError) as e:
            try:
                os.unlink(temp_path)
            except OSError:
                pass
            hint = tr(' (sandbox/CI 下可设 SMART_SEARCH_CONFIG_DIR 指向可写目录)') if isinstance(e, PermissionError) else ""
            raise ValueError(tr('无法保存配置文件: {0}{1}', str(e), hint))

    def _get_config_value(self, key: str, default: str | None = None) -> str | None:
        snapshot = _snapshot.get()
        if snapshot is not None:
            return snapshot["values"].get(key, default)
        data = self._load_config_file()
        resolved, _ = self._resolved_environment(self.get_saved_config(masked=False, data=data))
        return resolved.get(key, default)

    def get_saved_config(self, masked: bool = True, *, data: dict | None = None) -> dict:
        if data is None:
            snapshot = _snapshot.get()
            if snapshot is not None and "saved" in snapshot:
                normalized = dict(snapshot["saved"])
                return {key: self._mask_if_secret(key, value) for key, value in normalized.items()} if masked else normalized
            data = self._load_config_file()
        data = self._normalize_legacy_xai_config(data)
        normalized: dict[str, str] = {}
        for key, value in data.items():
            if key in self._CONFIG_KEYS and value is not None:
                normalized[key] = str(value)
        if not masked:
            return normalized
        return {key: self._mask_if_secret(key, value) for key, value in normalized.items()}

    def get_config_source(self, key: str) -> str:
        snapshot = _snapshot.get()
        if snapshot is not None:
            return snapshot["sources"].get(key, "default")
        data = self._load_config_file()
        _, sources = self._resolved_environment(self.get_saved_config(masked=False, data=data))
        return sources.get(key, "default")

    def get_config_sources(self) -> dict[str, str]:
        saved = self.get_saved_config(masked=False)
        _, sources = self._resolved_environment(saved)
        return {key: sources.get(key, "default") for key in sorted(self._CONFIG_KEYS)}

    def update_config_values(
        self,
        set_values: dict[str, str] | None = None,
        unset_keys: list[str] | None = None,
        *,
        expected_revision: str | None = None,
    ) -> dict:
        """Apply many config changes in one validated, atomic write.

        All-or-nothing: a single rejected key or value leaves the file untouched, so
        a typo in one field cannot strand half a provider profile on disk. One read
        and one atomic rename replace the per-key read-modify-write cycle, which the
        setup wizard used to repeat once for every value it saved.
        """
        normalized_set: dict[str, str] = {}
        normalized_unset: list[str] = []
        errors: list[dict] = []

        for raw_key, raw_value in (set_values or {}).items():
            key = str(raw_key).strip().upper()
            if key not in self._CONFIG_KEYS:
                errors.append({"key": key, "error": tr('Unsupported config key: {0}', key)})
                continue
            value = "" if raw_value is None else str(raw_value)
            value = self._normalize_config_write_value(key, value)
            try:
                self._validate_config_value(key, value)
                normalized_set[key] = value
            except ValueError as e:
                errors.append({"key": key, "error": str(e)})
                continue

        for raw_key in (unset_keys or []):
            key = str(raw_key).strip().upper()
            if key not in self._CONFIG_KEYS:
                errors.append({"key": key, "error": tr('Unsupported config key: {0}', key)})
                continue
            normalized_unset.append(key)

        if errors:
            return {"ok": False, "errors": errors, "saved": [], "unset": []}

        try:
            with file_lock(self.config_file):
                if expected_revision is not None and expected_revision != self.revision():
                    return {"ok": False, "errors": [{"key": "config", "error": tr('配置已被其他进程修改，请刷新后重试。')}],
                            "saved": [], "unset": [], "conflict": True}
                config_data = self._load_config_file(strict=True)
                # Environment variables shadow a save only when they actually
                # decide the effective value, including legacy aliases that
                # are not already present in the file.
                saved_strings = {k: str(v) for k, v in config_data.items() if isinstance(v, str)}
                _, env_sources = self._resolved_environment(saved_strings)
                shadowed = sorted(key for key in [*normalized_set, *normalized_unset]
                                  if env_sources.get(key) == "environment")
                if shadowed:
                    return {
                        "ok": False,
                        "errors": [
                            {"key": key, "error": tr('These keys are set by environment variables, which win over the config file: {0}', ", ".join(shadowed))}
                            for key in shadowed
                        ],
                        "saved": [],
                        "unset": [],
                    }
                for key, value in normalized_set.items():
                    config_data[key] = value
                    for old_key, new_key in self._LEGACY_CONFIG_KEYS.items():
                        if new_key == key:
                            config_data.pop(old_key, None)
                for key in normalized_unset:
                    config_data.pop(key, None)
                    for old_key, new_key in self._LEGACY_CONFIG_KEYS.items():
                        if new_key == key:
                            config_data.pop(old_key, None)
                touched = set(normalized_set) | set(normalized_unset)
                if {"OPENAI_COMPATIBLE_TOOLS", "OPENAI_COMPATIBLE_API_MODE"} & touched:
                    try:
                        self.check_openai_compatible_tools_mode(
                            str(config_data.get("OPENAI_COMPATIBLE_TOOLS") or ""),
                            str(config_data.get("OPENAI_COMPATIBLE_API_MODE") or ""),
                        )
                    except ValueError as e:
                        return {"ok": False, "errors": [{"key": "OPENAI_COMPATIBLE_TOOLS", "error": str(e)}],
                                "saved": [], "unset": []}
                if {"OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH", "OPENAI_COMPATIBLE_TOOLS", "OPENAI_COMPATIBLE_API_MODE"} & touched:
                    try:
                        self.check_openai_compatible_web_search_policy(
                            str(config_data.get("OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH") or ""),
                            str(config_data.get("OPENAI_COMPATIBLE_TOOLS") or ""),
                            str(config_data.get("OPENAI_COMPATIBLE_API_MODE") or ""),
                        )
                    except ValueError as e:
                        return {"ok": False, "errors": [{"key": "OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH", "error": str(e)}],
                                "saved": [], "unset": []}
                if {"OPENAI_COMPATIBLE_REASONING_EFFORT", "OPENAI_COMPATIBLE_API_MODE"} & touched:
                    try:
                        self.check_openai_compatible_reasoning_mode(
                            str(config_data.get("OPENAI_COMPATIBLE_REASONING_EFFORT") or ""),
                            str(config_data.get("OPENAI_COMPATIBLE_API_MODE") or ""),
                        )
                    except ValueError as e:
                        return {"ok": False, "errors": [{"key": "OPENAI_COMPATIBLE_REASONING_EFFORT", "error": str(e)}],
                                "saved": [], "unset": []}
                self._save_config_file(config_data)
        except OSError:
            raise ValueError(tr('无法锁定或保存配置文件，请检查权限或稍后重试。')) from None

        return {
            "ok": True,
            "errors": [],
            "saved": sorted(normalized_set),
            "unset": sorted(normalized_unset),
        }

    def set_config_value(self, key: str, value: str) -> None:
        result = self.update_config_values({key: value})
        if not result["ok"]:
            raise ValueError(result["errors"][0]["error"])

    def unset_config_value(self, key: str) -> None:
        result = self.update_config_values(unset_keys=[key])
        if not result["ok"]:
            raise ValueError(result["errors"][0]["error"])

    def config_path_info(self) -> dict:
        return {
            "ok": True,
            "config_file": str(self.config_file),
            "config_dir": str(self.config_file.parent),
            "config_dir_source": self.config_dir_source,
            "default_config_file": str(self._default_config_dir() / "config.json"),
            "legacy_windows_config_file": str(self._legacy_windows_config_dir() / "config.json") if sys.platform.startswith("win") else "",
            "legacy_windows_config_exists": (self._legacy_windows_config_dir() / "config.json").exists() if sys.platform.startswith("win") else False,
            "config_dir_override_value": self._config_dir_override_value(),
            "config_dir_override_matches_default": self._config_dir_override_matches_default(),
            "exists": self.config_file.exists(),
        }

    @property
    def debug_enabled(self) -> bool:
        return (self._get_config_value("SMART_SEARCH_DEBUG", "false") or "false").lower() in ("true", "1", "yes")

    @property
    def retry_max_attempts(self) -> int:
        return self._positive_int_info("SMART_SEARCH_RETRY_MAX_ATTEMPTS", "3")[0]

    @property
    def retry_multiplier(self) -> float:
        return self._positive_float_info("SMART_SEARCH_RETRY_MULTIPLIER", "1")[0]

    @property
    def retry_max_wait(self) -> int:
        return self._positive_int_info("SMART_SEARCH_RETRY_MAX_WAIT", "10")[0]

    @property
    def openai_compatible_api_url(self) -> str | None:
        return self._get_config_value("OPENAI_COMPATIBLE_API_URL")

    @property
    def openai_compatible_api_key(self) -> str | None:
        return self._get_config_value("OPENAI_COMPATIBLE_API_KEY")

    @property
    def openai_compatible_model(self) -> str:
        model = self._get_config_value("OPENAI_COMPATIBLE_MODEL") or self._base_model_value()
        return self.apply_model_suffix_for_url(model, self.openai_compatible_api_url or "")

    @property
    def openai_compatible_fallback_models(self) -> list[str]:
        raw = self._get_config_value("OPENAI_COMPATIBLE_FALLBACK_MODELS", "") or ""
        models: list[str] = []
        seen: set[str] = set()
        api_url = self.openai_compatible_api_url or ""
        primary = self.openai_compatible_model
        for item in raw.split(","):
            model = item.strip()
            if not model:
                continue
            model = self.apply_model_suffix_for_url(model, api_url)
            if model == primary or model in seen:
                continue
            seen.add(model)
            models.append(model)
        return models

    @property
    def openai_compatible_api_mode(self) -> str:
        return self._validated_enum(
            "OPENAI_COMPATIBLE_API_MODE",
            self._DEFAULT_OPENAI_COMPATIBLE_API_MODE,
            self._ALLOWED_OPENAI_COMPATIBLE_API_MODES,
        )

    @property
    def openai_compatible_stream(self) -> bool:
        return (self._get_config_value("OPENAI_COMPATIBLE_STREAM", "false") or "false").lower() in ("true", "1", "yes")

    @property
    def openai_compatible_tools_raw(self) -> str:
        return self._get_config_value("OPENAI_COMPATIBLE_TOOLS", "") or ""

    @property
    def openai_compatible_reasoning_effort(self) -> str:
        value = (self._get_config_value("OPENAI_COMPATIBLE_REASONING_EFFORT", "") or "").strip().lower()
        if not value:
            return ""
        value = self._validate_enum_value(
            "OPENAI_COMPATIBLE_REASONING_EFFORT",
            value,
            self._ALLOWED_OPENAI_COMPATIBLE_REASONING_EFFORTS,
        )
        self.check_openai_compatible_reasoning_mode(value, self._get_config_value("OPENAI_COMPATIBLE_API_MODE", "") or "")
        return value

    def check_openai_compatible_reasoning_mode(self, reasoning_effort: str, api_mode: str) -> None:
        """Reasoning effort is a Responses request option; reject it where it would be dropped."""
        reasoning = str(reasoning_effort or "").strip().lower()
        if reasoning and (api_mode or self._DEFAULT_OPENAI_COMPATIBLE_API_MODE).strip().lower() != "responses":
            raise ValueError(tr(
                'OPENAI_COMPATIBLE_REASONING_EFFORT only works with OPENAI_COMPATIBLE_API_MODE=responses. '
                'Set the API mode to responses, or clear OPENAI_COMPATIBLE_REASONING_EFFORT.'
            ))

    @property
    def openai_compatible_tools(self) -> list[str]:
        """Tools attached to Responses search(); raises when they could never be sent."""
        tools = self.parse_openai_compatible_tools(self.openai_compatible_tools_raw)
        self.check_openai_compatible_tools_mode(",".join(tools), self.openai_compatible_api_mode)
        return tools

    def check_openai_compatible_tools_mode(self, tools_raw: str, api_mode: str) -> None:
        """Tools ride on Responses requests only, so any other mode would silently drop them."""
        tools, _ = self._split_tool_list(tools_raw, self._ALLOWED_OPENAI_COMPATIBLE_TOOLS)
        if tools and (api_mode or self._DEFAULT_OPENAI_COMPATIBLE_API_MODE).strip().lower() != "responses":
            raise ValueError(tr(
                'OPENAI_COMPATIBLE_TOOLS only works with OPENAI_COMPATIBLE_API_MODE=responses. '
                'Set the API mode to responses, or clear OPENAI_COMPATIBLE_TOOLS.'
            ))

    @property
    def openai_compatible_require_web_search(self) -> bool:
        """Whether Responses search must prove a completed web_search call; raises when it never could."""
        raw = self._get_config_value("OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH", "") or ""
        self.check_openai_compatible_web_search_policy(
            raw, self.openai_compatible_tools_raw, self._get_config_value("OPENAI_COMPATIBLE_API_MODE", "") or "",
        )
        return raw.strip().lower() in self._TRUE_VALUES

    def check_openai_compatible_web_search_policy(self, require_raw: str, tools_raw: str, api_mode: str) -> None:
        """Requiring a web search is only provable when search() sends a web-search tool."""
        require = str(require_raw or "").strip().lower()
        if not require:
            return
        self._validate_enum_value("OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH", require, self._BOOL_VALUES)
        if require not in self._TRUE_VALUES:
            return
        tools, _ = self._split_tool_list(tools_raw, self._ALLOWED_OPENAI_COMPATIBLE_TOOLS)
        if not any(tool in self._WEB_SEARCH_TOOL_TYPES for tool in tools) or (api_mode or self._DEFAULT_OPENAI_COMPATIBLE_API_MODE).strip().lower() != "responses":
            raise ValueError(tr(
                'OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH=true needs OPENAI_COMPATIBLE_API_MODE=responses and '
                'OPENAI_COMPATIBLE_TOOLS containing web_search or web_search_preview. Set both, or turn '
                'OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH off.'
            ))

    @staticmethod
    def _split_tool_list(raw: str, allowed: set[str]) -> tuple[list[str], list[str]]:
        tools: list[str] = []
        invalid: list[str] = []
        for item in (raw or "").split(","):
            tool = item.strip().lower()
            if not tool:
                continue
            if tool not in allowed:
                invalid.append(tool)
            elif tool not in tools:
                tools.append(tool)
        return tools, invalid

    def parse_openai_compatible_tools(self, raw: str | None) -> list[str]:
        tools, invalid = self._split_tool_list(raw or "", self._ALLOWED_OPENAI_COMPATIBLE_TOOLS)
        if invalid:
            allowed = ", ".join(sorted(self._ALLOWED_OPENAI_COMPATIBLE_TOOLS))
            raise ValueError(tr('Invalid OPENAI_COMPATIBLE_TOOLS: {0}. Supported values: {1}', ", ".join(invalid), allowed))
        return tools

    def _validated_enum(self, key: str, default: str, allowed: set[str]) -> str:
        return self._validate_enum_value(key, self._get_config_value(key, default) or default, allowed)

    @staticmethod
    def _validate_enum_value(key: str, raw_value: object, allowed: set[str]) -> str:
        value = str(raw_value or "").strip().lower()
        if value not in allowed:
            allowed_text = ", ".join(sorted(allowed))
            raise ValueError(tr('Invalid {0}: {1}. Supported values: {2}', key, value, allowed_text))
        return value

    @classmethod
    def _normalize_config_write_value(cls, key: str, value: str) -> str:
        if key == "OPENAI_COMPATIBLE_REASONING_EFFORT":
            return value.strip().lower()
        if key == "SMART_SEARCH_LANGUAGE":
            from .i18n import normalize
            return normalize(value)
        if key == "SMART_SEARCH_LOG_LEVEL":
            return value.strip().upper()
        if key in cls._LOWER_ENUM_KEYS or key in cls.PROVIDER_ENABLED_KEYS.values():
            return value.strip().lower()
        return value

    _LOWER_ENUM_KEYS = {
        "SMART_SEARCH_VALIDATION_LEVEL",
        "SMART_SEARCH_FALLBACK_MODE",
        "SMART_SEARCH_MINIMUM_PROFILE",
        "SMART_SEARCH_INTENT_ROUTER",
        "OPENAI_COMPATIBLE_API_MODE",
        "OPENAI_COMPATIBLE_STREAM",
        "OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH",
        "SMART_SEARCH_JEV_SYNTHESIZE",
        "SMART_SEARCH_JEV_FILTER_RESULTS",
        "SMART_SEARCH_JEV_SYNTHESIS_API_MODE",
    }

    def _enum_info(self, key: str, default: str, allowed: set[str]) -> tuple[str, str]:
        value = (self._get_config_value(key, default) or default).strip().lower()
        if value not in allowed:
            allowed_text = ", ".join(sorted(allowed))
            return value, f"Invalid {key}: {value}. Supported values: {allowed_text}"
        return value, ""

    def _positive_float_value(self, key: str, default: str) -> float:
        value = self._get_config_value(key, default) or default
        return self._parse_positive_float_value(key, value)

    @staticmethod
    def _parse_positive_float_value(key: str, raw_value: object) -> float:
        try:
            value = float(raw_value)
        except (TypeError, ValueError):
            raise ValueError(tr('Invalid {0}: {1}. Expected a positive finite number.', key, raw_value))
        if not math.isfinite(value) or value <= 0:
            raise ValueError(tr('Invalid {0}: {1}. Expected a positive finite number.', key, raw_value))
        return value

    def _validate_config_value(self, key: str, value: str) -> None:
        """Reject a bad value at write time instead of at the next read.

        Without this, ``config set SMART_SEARCH_VALIDATION_LEVEL bogus`` succeeds and
        only blows up on the next search, far from the mistake.
        """
        if key == "SMART_SEARCH_LANGUAGE":
            from .i18n import normalize
            normalize(value)
            return
        if key in JEV_DEFAULTS:
            validate_jev_value(key, value)
            return
        if key in {"SMART_SEARCH_TIMEOUT_SECONDS", "TINYFISH_TIMEOUT_SECONDS", "YUANBAO_TIMEOUT_SECONDS", "DEEPSEEK_TIMEOUT_SECONDS",
                   "SPECSTREAM_TIMEOUT_SECONDS"}:
            self._parse_positive_float_value(key, value)
            return
        if key == "SMART_SEARCH_PROVIDER_COOLDOWN_SECONDS":
            self._parse_non_negative_float_value(key, value)
            return
        if key == "SMART_SEARCH_PROVIDER_FAILURE_THRESHOLD":
            self._parse_positive_int_value(key, value)
            return
        if key == "OPENAI_COMPATIBLE_API_MODE":
            self._validate_enum_value(key, value, self._ALLOWED_OPENAI_COMPATIBLE_API_MODES)
            return
        if key == "OPENAI_COMPATIBLE_TOOLS":
            self.parse_openai_compatible_tools(value)
            return
        if key == "OPENAI_COMPATIBLE_REASONING_EFFORT":
            if str(value).strip():
                self._validate_enum_value(key, value, self._ALLOWED_OPENAI_COMPATIBLE_REASONING_EFFORTS)
            return
        # Every getter below falls back to its default on an empty value, so an
        # empty string is how a key is cleared rather than a value to check.
        if not str(value).strip():
            return
        if key in self.PROVIDER_ENABLED_KEYS.values():
            self._validate_enum_value(key, value, {"true", "false", "1", "0", "yes", "no", "on", "off"})
            return
        enum_allowed = {
            "OPENAI_COMPATIBLE_STREAM": {"true", "false", "1", "0", "yes", "no"},
            "OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH": self._BOOL_VALUES,
            "SMART_SEARCH_VALIDATION_LEVEL": self._ALLOWED_VALIDATION_LEVELS,
            "SMART_SEARCH_FALLBACK_MODE": self._ALLOWED_FALLBACK_MODES,
            "SMART_SEARCH_MINIMUM_PROFILE": self._ALLOWED_MINIMUM_PROFILES,
            "SMART_SEARCH_INTENT_ROUTER": self._ALLOWED_INTENT_ROUTER_MODES,
        }.get(key)
        if key == "SMART_SEARCH_LOG_LEVEL":
            if str(value).strip().upper() not in self._ALLOWED_LOG_LEVELS:
                raise ValueError(tr('Invalid {0}: {1}. Supported values: {2}', key, value, ", ".join(sorted(self._ALLOWED_LOG_LEVELS))))
            return
        if enum_allowed is not None:
            self._validate_enum_value(key, value, enum_allowed)
        elif key in self._UNIT_INTERVAL_KEYS:
            parsed = self._parse_plain_float_value(key, value)
            if parsed < 0.0 or parsed > 1.0:
                raise ValueError(tr('Invalid {0}: {1}. Expected a number between 0 and 1.', key, value))
        elif key in self._PLAIN_FLOAT_KEYS:
            self._parse_positive_float_value(key, value)
        elif key in self._PLAIN_INT_KEYS:
            self._parse_positive_int_value(key, value)

    @staticmethod
    def _parse_plain_float_value(key: str, raw_value: object) -> float:
        try:
            value = float(str(raw_value).strip())
        except (TypeError, ValueError):
            raise ValueError(tr('Invalid {0}: {1}. Expected a number.', key, raw_value))
        if not math.isfinite(value):
            raise ValueError(tr('Invalid {0}: {1}. Expected a number.', key, raw_value))
        return value

    def _non_negative_float_value(self, key: str, default: str) -> float:
        value = self._get_config_value(key, default) or default
        return self._parse_non_negative_float_value(key, value)

    @staticmethod
    def _parse_non_negative_float_value(key: str, raw_value: object) -> float:
        try:
            value = float(raw_value)
        except (TypeError, ValueError):
            raise ValueError(tr('Invalid {0}: {1}. Expected a non-negative finite number.', key, raw_value))
        if not math.isfinite(value) or value < 0:
            raise ValueError(tr('Invalid {0}: {1}. Expected a non-negative finite number.', key, raw_value))
        return value

    def _non_negative_float_info(self, key: str, default: str) -> tuple[float, str]:
        try:
            return self._non_negative_float_value(key, default), ""
        except ValueError as e:
            return float(default), str(e)

    def _positive_int_value(self, key: str, default: str) -> int:
        value = self._get_config_value(key, default) or default
        return self._parse_positive_int_value(key, value)

    @staticmethod
    def _parse_positive_int_value(key: str, raw_value: object) -> int:
        try:
            value = int(str(raw_value).strip())
        except (TypeError, ValueError):
            raise ValueError(tr('Invalid {0}: {1}. Expected a positive integer.', key, raw_value))
        if value < 1:
            raise ValueError(tr('Invalid {0}: {1}. Expected a positive integer.', key, raw_value))
        return value

    def _positive_int_info(self, key: str, default: str) -> tuple[int, str]:
        try:
            return self._positive_int_value(key, default), ""
        except ValueError as e:
            return int(default), str(e)

    def _positive_float_info(self, key: str, default: str) -> tuple[float, str]:
        try:
            return self._positive_float_value(key, default), ""
        except ValueError as e:
            return float(default), str(e)

    @property
    def validation_level(self) -> str:
        return self._validated_enum(
            "SMART_SEARCH_VALIDATION_LEVEL",
            self._DEFAULT_VALIDATION_LEVEL,
            self._ALLOWED_VALIDATION_LEVELS,
        )

    @property
    def fallback_mode(self) -> str:
        return self._validated_enum(
            "SMART_SEARCH_FALLBACK_MODE",
            self._DEFAULT_FALLBACK_MODE,
            self._ALLOWED_FALLBACK_MODES,
        )

    @property
    def minimum_profile(self) -> str:
        return self._validated_enum(
            "SMART_SEARCH_MINIMUM_PROFILE",
            self._DEFAULT_MINIMUM_PROFILE,
            self._ALLOWED_MINIMUM_PROFILES,
        )

    @property
    def intent_router_mode(self) -> str:
        return normalize_router_mode(self._validated_enum(
            "SMART_SEARCH_INTENT_ROUTER",
            self._DEFAULT_INTENT_ROUTER_MODE,
            self._ALLOWED_INTENT_ROUTER_MODES,
        ))

    def jev_settings(self) -> JevSettings:
        return JevSettings.from_config(self)

    @property
    def search_timeout(self) -> float:
        return self._positive_float_value("SMART_SEARCH_TIMEOUT_SECONDS", self._DEFAULT_SEARCH_TIMEOUT_SECONDS)

    @property
    def search_timeout_or_default(self) -> float:
        """Search budget for callers that must not raise on an invalid saved value.

        `search` validates the budget up front and reports `parameter_error`.
        Provider-level read ceilings run outside that check, so they fall back to
        the default rather than turning a bad config value into a transport error.
        """
        value, _error = self._positive_float_info(
            "SMART_SEARCH_TIMEOUT_SECONDS",
            self._DEFAULT_SEARCH_TIMEOUT_SECONDS,
        )
        return value

    @property
    def provider_cooldown_seconds(self) -> float:
        """Seconds a repeatedly failing optional provider stays skipped. 0 disables cooldown."""
        return self._non_negative_float_value(
            "SMART_SEARCH_PROVIDER_COOLDOWN_SECONDS",
            self._DEFAULT_PROVIDER_COOLDOWN_SECONDS,
        )

    @property
    def provider_failure_threshold(self) -> int:
        """Consecutive soft failures before an optional provider is put on cooldown."""
        return self._positive_int_value(
            "SMART_SEARCH_PROVIDER_FAILURE_THRESHOLD",
            self._DEFAULT_PROVIDER_FAILURE_THRESHOLD,
        )

    def _csv_values(self, key: str) -> list[str]:
        raw = self._get_config_value(key, "") or ""
        values: list[str] = []
        seen: set[str] = set()
        for item in raw.split(","):
            value = item.strip().lower()
            if value and value not in seen:
                seen.add(value)
                values.append(value)
        return values

    @property
    def research_preferred_providers(self) -> list[str]:
        return self._csv_values("SMART_SEARCH_RESEARCH_PREFERRED_PROVIDERS")

    @property
    def research_disabled_providers(self) -> list[str]:
        return self._csv_values("SMART_SEARCH_RESEARCH_DISABLED_PROVIDERS")

    @property
    def tavily_enabled(self) -> bool:
        return self.provider_enabled("tavily")

    @classmethod
    def provider_enabled_key(cls, provider: str) -> str:
        if provider == "zhipu-mcp-zread":
            provider = "zhipu-mcp"
        return cls.PROVIDER_ENABLED_KEYS.get(provider, "")

    def provider_enabled(self, provider: str) -> bool:
        if provider == "main-search":
            return self.provider_enabled("openai-compatible")
        key = self.provider_enabled_key(provider)
        if not key:
            return True
        value = self._get_config_value(key, "true") or "true"
        return value.strip().lower() in {"true", "1", "yes", "on"}

    @property
    def tavily_api_url(self) -> str:
        return self._get_config_value("TAVILY_API_URL", "https://api.tavily.com") or "https://api.tavily.com"

    @property
    def tavily_api_key(self) -> str | None:
        return self._get_config_value("TAVILY_API_KEY")

    @property
    def tavily_timeout(self) -> float:
        return self._positive_float_info("TAVILY_TIMEOUT_SECONDS", "30")[0]

    @property
    def firecrawl_api_url(self) -> str:
        return self._get_config_value("FIRECRAWL_API_URL", "https://api.firecrawl.dev/v2") or "https://api.firecrawl.dev/v2"

    @property
    def firecrawl_api_key(self) -> str | None:
        return self._get_config_value("FIRECRAWL_API_KEY")

    @property
    def specstream_api_key(self) -> str | None:
        return self._get_config_value("SPECSTREAM_API_KEY")

    @property
    def specstream_search_api_url(self) -> str:
        return (
            self._get_config_value("SPECSTREAM_SEARCH_API_URL", "https://api.specstream.ai/v1/web-search")
            or "https://api.specstream.ai/v1/web-search"
        )

    @property
    def specstream_fetch_api_url(self) -> str:
        return (
            self._get_config_value("SPECSTREAM_FETCH_API_URL", "https://api.specstream.ai/v1/extract")
            or "https://api.specstream.ai/v1/extract"
        )

    @property
    def specstream_timeout(self) -> float:
        return self._positive_float_info("SPECSTREAM_TIMEOUT_SECONDS", "30")[0]

    @property
    def tinyfish_api_key(self) -> str | None:
        return self._get_config_value("TINYFISH_API_KEY")

    @property
    def tinyfish_search_api_url(self) -> str:
        return (
            self._get_config_value("TINYFISH_SEARCH_API_URL", "https://api.search.tinyfish.ai")
            or "https://api.search.tinyfish.ai"
        )

    @property
    def tinyfish_fetch_api_url(self) -> str:
        return (
            self._get_config_value("TINYFISH_FETCH_API_URL", "https://api.fetch.tinyfish.ai")
            or "https://api.fetch.tinyfish.ai"
        )

    @property
    def tinyfish_timeout(self) -> float:
        return self._positive_float_info("TINYFISH_TIMEOUT_SECONDS", "150")[0]

    @property
    def yuanbao_secret_id(self) -> str | None:
        return self._get_config_value("YUANBAO_SECRET_ID")

    @property
    def yuanbao_secret_key(self) -> str | None:
        return self._get_config_value("YUANBAO_SECRET_KEY")

    @property
    def yuanbao_api_url(self) -> str:
        return self._get_config_value("YUANBAO_API_URL", "https://wsa.tencentcloudapi.com") or "https://wsa.tencentcloudapi.com"

    @property
    def yuanbao_timeout(self) -> float:
        return self._positive_float_info("YUANBAO_TIMEOUT_SECONDS", "30")[0]

    @property
    def deepseek_api_key(self) -> str | None:
        return self._get_config_value("DEEPSEEK_API_KEY")

    @property
    def deepseek_api_url(self) -> str:
        return self._get_config_value("DEEPSEEK_API_URL", "https://api.deepseek.com") or "https://api.deepseek.com"

    @property
    def deepseek_timeout(self) -> float:
        return self._positive_float_info("DEEPSEEK_TIMEOUT_SECONDS", "60")[0]

    @property
    def anysearch_api_url(self) -> str:
        return self._get_config_value("ANYSEARCH_API_URL", "https://api.anysearch.com/mcp") or "https://api.anysearch.com/mcp"

    @property
    def anysearch_api_key(self) -> str | None:
        return self._get_config_value("ANYSEARCH_API_KEY")

    @property
    def anysearch_timeout(self) -> float:
        return self._positive_float_info("ANYSEARCH_TIMEOUT_SECONDS", "30")[0]

    @property
    def sciverse_api_url(self) -> str:
        return self._get_config_value("SCIVERSE_API_URL", "https://api.sciverse.space") or "https://api.sciverse.space"

    @property
    def sciverse_api_token(self) -> str | None:
        return self._get_config_value("SCIVERSE_API_TOKEN")

    @property
    def sciverse_timeout(self) -> float:
        return self._positive_float_info("SCIVERSE_TIMEOUT_SECONDS", "30")[0]

    @property
    def log_level(self) -> str:
        value = (self._get_config_value("SMART_SEARCH_LOG_LEVEL", "INFO") or "INFO").strip().upper()
        return value if value in self._ALLOWED_LOG_LEVELS else "INFO"

    @property
    def log_dir(self) -> Path:
        log_dir_str = self.log_dir_config_value
        log_dir = Path(log_dir_str)
        if log_dir.is_absolute():
            return log_dir

        return self.config_file.parent / log_dir

    @property
    def log_dir_config_value(self) -> str:
        return self._get_config_value("SMART_SEARCH_LOG_DIR", "logs") or "logs"

    @staticmethod
    def apply_model_suffix_for_url(model: str, api_url: str) -> str:
        if "openrouter" in api_url and ":online" not in model:
            return f"{model}:online"
        return model

    def _base_model_value(self) -> str:
        return self._DEFAULT_MODEL

    @staticmethod
    def _mask_api_key(key: str) -> str:
        if not key or len(key) <= 12:
            return "***"
        return f"{key[:4]}{'*' * (len(key) - 8)}{key[-4:]}"

    @classmethod
    def _mask_if_secret(cls, key: str, value: str) -> str:
        if "KEY" in key or "TOKEN" in key or "SECRET" in key:
            return cls._mask_api_key(value)
        return value

    @property
    def output_cleanup_enabled(self) -> bool:
        return (self._get_config_value("SMART_SEARCH_OUTPUT_CLEANUP", "true") or "true").lower() in ("true", "1", "yes")

    @property
    def log_to_file_enabled(self) -> bool:
        return (self._get_config_value("SMART_SEARCH_LOG_TO_FILE", "false") or "false").lower() in ("true", "1", "yes")

    @property
    def ssl_verify_enabled(self) -> bool:
        return (self._get_config_value("SSL_VERIFY", "true") or "true").lower() not in ("false", "0", "no")

    @property
    def exa_api_key(self) -> str | None:
        return self._get_config_value("EXA_API_KEY")

    @property
    def exa_base_url(self) -> str:
        return self._get_config_value("EXA_BASE_URL", "https://api.exa.ai") or "https://api.exa.ai"

    @property
    def exa_timeout(self) -> float:
        return self._positive_float_info("EXA_TIMEOUT_SECONDS", "30")[0]

    @property
    def context7_api_key(self) -> str | None:
        return self._get_config_value("CONTEXT7_API_KEY")

    @property
    def context7_base_url(self) -> str:
        return self._get_config_value("CONTEXT7_BASE_URL", "https://context7.com") or "https://context7.com"

    @property
    def context7_timeout(self) -> float:
        return self._positive_float_info("CONTEXT7_TIMEOUT_SECONDS", "30")[0]

    @property
    def zhipu_api_key(self) -> str | None:
        return self._get_config_value("ZHIPU_API_KEY")

    @property
    def zhipu_api_url(self) -> str:
        return self._get_config_value("ZHIPU_API_URL", "https://open.bigmodel.cn/api") or "https://open.bigmodel.cn/api"

    @property
    def zhipu_search_engine(self) -> str:
        return self._get_config_value("ZHIPU_SEARCH_ENGINE", "search_std") or "search_std"

    @property
    def zhipu_timeout(self) -> float:
        return self._positive_float_info("ZHIPU_TIMEOUT_SECONDS", "30")[0]

    @property
    def zhipu_mcp_api_key(self) -> str | None:
        return self._get_config_value("ZHIPU_MCP_API_KEY")

    @property
    def zhipu_mcp_search_api_url(self) -> str:
        return self._get_config_value(
            "ZHIPU_MCP_SEARCH_API_URL",
            "https://open.bigmodel.cn/api/mcp/web_search_prime/mcp",
        ) or "https://open.bigmodel.cn/api/mcp/web_search_prime/mcp"

    @property
    def zhipu_mcp_reader_api_url(self) -> str:
        return self._get_config_value(
            "ZHIPU_MCP_READER_API_URL",
            "https://open.bigmodel.cn/api/mcp/web_reader/mcp",
        ) or "https://open.bigmodel.cn/api/mcp/web_reader/mcp"

    @property
    def zhipu_mcp_zread_api_url(self) -> str:
        return self._get_config_value(
            "ZHIPU_MCP_ZREAD_API_URL",
            "https://open.bigmodel.cn/api/mcp/zread/mcp",
        ) or "https://open.bigmodel.cn/api/mcp/zread/mcp"

    @property
    def zhipu_mcp_timeout(self) -> float:
        return self._positive_float_info("ZHIPU_MCP_TIMEOUT_SECONDS", "30")[0]

    @property
    def jina_api_key(self) -> str | None:
        return self._get_config_value("JINA_API_KEY")

    @property
    def jina_reader_api_url(self) -> str:
        return self._get_config_value("JINA_READER_API_URL", "https://r.jina.ai") or "https://r.jina.ai"

    @property
    def jina_respond_with(self) -> str:
        return self._get_config_value("JINA_RESPOND_WITH", "") or ""

    @property
    def jina_timeout(self) -> float:
        return self._positive_float_info("JINA_TIMEOUT_SECONDS", "30")[0]

    def get_config_info(self) -> dict:
        config_parameter_errors: list[str] = []
        jev_info = {}
        for key, default in JEV_DEFAULTS.items():
            value = self._get_config_value(key, default)
            try:
                value = validate_jev_value(key, value)
            except ValueError as exc:
                config_parameter_errors.append(str(exc))
            jev_info[key] = self._mask_if_secret(key, str(value)) if "KEY" in key else value
        openai_configured = self.provider_enabled("openai-compatible") and bool(self.openai_compatible_api_url and self.openai_compatible_api_key)
        explicit_main_configured = openai_configured
        if explicit_main_configured:
            config_status = tr('ok: 配置完整')
        else:
            config_status = f"config_error: {self._SETUP_COMMAND}"

        validation_level, validation_error = self._enum_info(
            "SMART_SEARCH_VALIDATION_LEVEL",
            self._DEFAULT_VALIDATION_LEVEL,
            self._ALLOWED_VALIDATION_LEVELS,
        )
        fallback_mode, fallback_error = self._enum_info(
            "SMART_SEARCH_FALLBACK_MODE",
            self._DEFAULT_FALLBACK_MODE,
            self._ALLOWED_FALLBACK_MODES,
        )
        minimum_profile, minimum_error = self._enum_info(
            "SMART_SEARCH_MINIMUM_PROFILE",
            self._DEFAULT_MINIMUM_PROFILE,
            self._ALLOWED_MINIMUM_PROFILES,
        )
        intent_router_mode, intent_router_error = self._enum_info(
            "SMART_SEARCH_INTENT_ROUTER",
            self._DEFAULT_INTENT_ROUTER_MODE,
            self._ALLOWED_INTENT_ROUTER_MODES,
        )
        if not intent_router_error:
            intent_router_mode = normalize_router_mode(intent_router_mode)
        if intent_router_mode == "jev" and config_status.startswith("ok:"):
            config_status = "ok: Jev routing configured" if self._get_config_value("TYPESAFE_API_KEY") else "ok: local routing (Jev not configured)"
        openai_compatible_api_mode, openai_compatible_api_mode_error = self._enum_info(
            "OPENAI_COMPATIBLE_API_MODE",
            self._DEFAULT_OPENAI_COMPATIBLE_API_MODE,
            self._ALLOWED_OPENAI_COMPATIBLE_API_MODES,
        )
        openai_compatible_tools = self.openai_compatible_tools_raw
        openai_compatible_tools_error = ""
        try:
            openai_compatible_tools = ",".join(self.openai_compatible_tools)
        except ValueError as exc:
            openai_compatible_tools_error = str(exc)
            if not openai_compatible_api_mode_error:
                config_parameter_errors.append(str(exc))
        openai_compatible_reasoning_effort = self._get_config_value("OPENAI_COMPATIBLE_REASONING_EFFORT", "") or ""
        try:
            openai_compatible_reasoning_effort = self.openai_compatible_reasoning_effort
        except ValueError as exc:
            if not openai_compatible_api_mode_error:
                config_parameter_errors.append(str(exc))
        openai_compatible_require_web_search_raw = self._get_config_value("OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH", "") or ""
        openai_compatible_require_web_search = openai_compatible_require_web_search_raw.strip().lower() in self._TRUE_VALUES
        try:
            openai_compatible_require_web_search = self.openai_compatible_require_web_search
        except ValueError as exc:
            if not openai_compatible_api_mode_error and not openai_compatible_tools_error:
                config_parameter_errors.append(str(exc))
        primary_api_mode = tr('未配置')
        if openai_configured:
            primary_api_mode = openai_compatible_api_mode
        search_timeout, search_timeout_error = self._positive_float_info(
            "SMART_SEARCH_TIMEOUT_SECONDS",
            self._DEFAULT_SEARCH_TIMEOUT_SECONDS,
        )
        provider_cooldown_seconds, provider_cooldown_error = self._non_negative_float_info(
            "SMART_SEARCH_PROVIDER_COOLDOWN_SECONDS",
            self._DEFAULT_PROVIDER_COOLDOWN_SECONDS,
        )
        provider_failure_threshold, provider_failure_threshold_error = self._positive_int_info(
            "SMART_SEARCH_PROVIDER_FAILURE_THRESHOLD",
            self._DEFAULT_PROVIDER_FAILURE_THRESHOLD,
        )
        for timeout_key, timeout_default in self._PROVIDER_TIMEOUT_DEFAULTS.items():
            _, timeout_error = self._positive_float_info(timeout_key, timeout_default)
            if timeout_error:
                config_parameter_errors.append(timeout_error)
        config_parameter_errors.extend(
            error
            for error in (
                validation_error,
                fallback_error,
                minimum_error,
                intent_router_error,
                openai_compatible_api_mode_error,
                search_timeout_error,
                provider_cooldown_error,
                provider_failure_threshold_error,
            )
            if error
        )
        if config_parameter_errors and config_status.startswith("ok:"):
            config_status = f"config_error: {'; '.join(config_parameter_errors)}"

        return {
            **jev_info,
            **{key: self.provider_enabled(provider) for provider, key in self.PROVIDER_ENABLED_KEYS.items()},
            "OPENAI_COMPATIBLE_API_URL": self.openai_compatible_api_url or tr('未配置'),
            "OPENAI_COMPATIBLE_API_KEY": self._mask_api_key(self.openai_compatible_api_key) if self.openai_compatible_api_key else tr('未配置'),
            "OPENAI_COMPATIBLE_MODEL": self.openai_compatible_model,
            "OPENAI_COMPATIBLE_FALLBACK_MODELS": ",".join(self.openai_compatible_fallback_models),
            "OPENAI_COMPATIBLE_API_MODE": openai_compatible_api_mode,
            "OPENAI_COMPATIBLE_TOOLS": openai_compatible_tools,
            "OPENAI_COMPATIBLE_REASONING_EFFORT": openai_compatible_reasoning_effort,
            "OPENAI_COMPATIBLE_REQUIRE_WEB_SEARCH": openai_compatible_require_web_search,
            "OPENAI_COMPATIBLE_STREAM": self.openai_compatible_stream,
            "SMART_SEARCH_VALIDATION_LEVEL": validation_level,
            "SMART_SEARCH_FALLBACK_MODE": fallback_mode,
            "SMART_SEARCH_MINIMUM_PROFILE": minimum_profile,
            "SMART_SEARCH_RESEARCH_PREFERRED_PROVIDERS": ",".join(self.research_preferred_providers),
            "SMART_SEARCH_RESEARCH_DISABLED_PROVIDERS": ",".join(self.research_disabled_providers),
            "SMART_SEARCH_INTENT_ROUTER": intent_router_mode,
            "SMART_SEARCH_TIMEOUT_SECONDS": search_timeout,
            "SMART_SEARCH_PROVIDER_COOLDOWN_SECONDS": provider_cooldown_seconds,
            "SMART_SEARCH_PROVIDER_FAILURE_THRESHOLD": provider_failure_threshold,
            "SMART_SEARCH_DEBUG": self.debug_enabled,
            "SMART_SEARCH_LOG_LEVEL": self.log_level,
            "SMART_SEARCH_LOG_DIR": self.log_dir_config_value,
            "SMART_SEARCH_RETRY_MAX_ATTEMPTS": self.retry_max_attempts,
            "SMART_SEARCH_RETRY_MULTIPLIER": self.retry_multiplier,
            "SMART_SEARCH_RETRY_MAX_WAIT": self.retry_max_wait,
            "TAVILY_API_URL": self.tavily_api_url,
            "TAVILY_API_KEY": self._mask_api_key(self.tavily_api_key) if self.tavily_api_key else tr('未配置'),
            "TAVILY_TIMEOUT_SECONDS": self.tavily_timeout,
            "FIRECRAWL_API_URL": self.firecrawl_api_url,
            "FIRECRAWL_API_KEY": self._mask_api_key(self.firecrawl_api_key) if self.firecrawl_api_key else tr('未配置'),
            "TINYFISH_SEARCH_API_URL": self.tinyfish_search_api_url,
            "TINYFISH_FETCH_API_URL": self.tinyfish_fetch_api_url,
            "TINYFISH_API_KEY": self._mask_api_key(self.tinyfish_api_key) if self.tinyfish_api_key else tr('未配置'),
            "TINYFISH_TIMEOUT_SECONDS": self.tinyfish_timeout,
            "YUANBAO_API_URL": self.yuanbao_api_url,
            "YUANBAO_SECRET_ID": self._mask_api_key(self.yuanbao_secret_id) if self.yuanbao_secret_id else tr('未配置'),
            "YUANBAO_SECRET_KEY": self._mask_api_key(self.yuanbao_secret_key) if self.yuanbao_secret_key else tr('未配置'),
            "YUANBAO_TIMEOUT_SECONDS": self.yuanbao_timeout,
            "DEEPSEEK_API_URL": self.deepseek_api_url,
            "DEEPSEEK_API_KEY": self._mask_api_key(self.deepseek_api_key) if self.deepseek_api_key else tr('未配置'),
            "DEEPSEEK_TIMEOUT_SECONDS": self.deepseek_timeout,
            "SPECSTREAM_SEARCH_API_URL": self.specstream_search_api_url,
            "SPECSTREAM_FETCH_API_URL": self.specstream_fetch_api_url,
            "SPECSTREAM_API_KEY": self._mask_api_key(self.specstream_api_key) if self.specstream_api_key else tr('未配置'),
            "SPECSTREAM_TIMEOUT_SECONDS": self.specstream_timeout,
            "ANYSEARCH_API_URL": self.anysearch_api_url,
            "ANYSEARCH_API_KEY": self._mask_api_key(self.anysearch_api_key) if self.anysearch_api_key else tr('未配置'),
            "ANYSEARCH_TIMEOUT_SECONDS": self.anysearch_timeout,
            "SCIVERSE_API_URL": self.sciverse_api_url,
            "SCIVERSE_API_TOKEN": self._mask_api_key(self.sciverse_api_token) if self.sciverse_api_token else tr('未配置'),
            "SCIVERSE_TIMEOUT_SECONDS": self.sciverse_timeout,
            "SMART_SEARCH_OUTPUT_CLEANUP": self.output_cleanup_enabled,
            "SMART_SEARCH_LOG_TO_FILE": self.log_to_file_enabled,
            "SSL_VERIFY": self.ssl_verify_enabled,
            "EXA_API_KEY": self._mask_api_key(self.exa_api_key) if self.exa_api_key else tr('未配置'),
            "EXA_BASE_URL": self.exa_base_url,
            "EXA_TIMEOUT_SECONDS": self.exa_timeout,
            "CONTEXT7_API_KEY": self._mask_api_key(self.context7_api_key) if self.context7_api_key else tr('未配置'),
            "CONTEXT7_BASE_URL": self.context7_base_url,
            "CONTEXT7_TIMEOUT_SECONDS": self.context7_timeout,
            "ZHIPU_API_KEY": self._mask_api_key(self.zhipu_api_key) if self.zhipu_api_key else tr('未配置'),
            "ZHIPU_API_URL": self.zhipu_api_url,
            "ZHIPU_SEARCH_ENGINE": self.zhipu_search_engine,
            "ZHIPU_TIMEOUT_SECONDS": self.zhipu_timeout,
            "ZHIPU_MCP_API_KEY": self._mask_api_key(self.zhipu_mcp_api_key) if self.zhipu_mcp_api_key else tr('未配置'),
            "ZHIPU_MCP_SEARCH_API_URL": self.zhipu_mcp_search_api_url,
            "ZHIPU_MCP_READER_API_URL": self.zhipu_mcp_reader_api_url,
            "ZHIPU_MCP_ZREAD_API_URL": self.zhipu_mcp_zread_api_url,
            "ZHIPU_MCP_TIMEOUT_SECONDS": self.zhipu_mcp_timeout,
            "JINA_API_KEY": self._mask_api_key(self.jina_api_key) if self.jina_api_key else tr('未配置'),
            "JINA_READER_API_URL": self.jina_reader_api_url,
            "JINA_RESPOND_WITH": self.jina_respond_with,
            "JINA_TIMEOUT_SECONDS": self.jina_timeout,
            "primary_api_mode": primary_api_mode,
            "primary_api_mode_source": "config_file" if explicit_main_configured else "default",
            "config_file": str(self.config_file),
            "config_dir": str(self.config_file.parent),
            "config_dir_source": self.config_dir_source,
            "default_config_file": str(self._default_config_dir() / "config.json"),
            "legacy_windows_config_file": str(self._legacy_windows_config_dir() / "config.json") if sys.platform.startswith("win") else "",
            "legacy_windows_config_exists": (self._legacy_windows_config_dir() / "config.json").exists() if sys.platform.startswith("win") else False,
            "config_dir_override_value": self._config_dir_override_value(),
            "config_dir_override_matches_default": self._config_dir_override_matches_default(),
            "log_dir_config_value": self.log_dir_config_value,
            "resolved_log_dir": str(self.log_dir),
            "file_logging_enabled": self.debug_enabled or self.log_to_file_enabled,
            "config_sources": self.get_config_sources(),
            "config_parameter_errors": config_parameter_errors,
            "config_status": config_status
        }

config = Config()
