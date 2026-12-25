import importlib.util

from smart_search.config import Config
from smart_search.i18n import catalog
from smart_search.providers.openai_compatible import OpenAICompatibleSearchProvider


def test_legacy_only_config_preserves_official_defaults_and_tools():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_KEY": "legacy-key",
        "XAI_MODEL": "relay/model",
        "XAI_TOOLS": "web_search",
    })
    assert normalized == {
        "OPENAI_COMPATIBLE_API_URL": "https://api.x.ai/v1",
        "OPENAI_COMPATIBLE_API_KEY": "legacy-key",
        "OPENAI_COMPATIBLE_MODEL": "relay/model",
        "OPENAI_COMPATIBLE_API_MODE": "responses",
        "OPENAI_COMPATIBLE_TOOLS": "web_search",
    }


def test_legacy_key_only_config_keeps_official_url_default_model_and_tools():
    normalized = Config._normalize_legacy_xai_config({"XAI_API_KEY": "legacy-key"})
    assert normalized == {
        "OPENAI_COMPATIBLE_API_URL": "https://api.x.ai/v1",
        "OPENAI_COMPATIBLE_API_KEY": "legacy-key",
        "OPENAI_COMPATIBLE_MODEL": "grok-4-fast",
        "OPENAI_COMPATIBLE_API_MODE": "responses",
        "OPENAI_COMPATIBLE_TOOLS": "web_search,x_search",
    }


def test_explicit_legacy_connection_values_are_preserved():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_URL": "https://relay.example/v1",
        "XAI_API_KEY": "legacy-key",
        "XAI_MODEL": "relay-model",
        "XAI_TOOLS": "web_search_preview",
        "XAI_REASONING_EFFORT": "high",
        "XAI_STREAM": "true",
    })
    assert normalized == {
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
        "OPENAI_COMPATIBLE_API_KEY": "legacy-key",
        "OPENAI_COMPATIBLE_MODEL": "relay-model",
        "OPENAI_COMPATIBLE_API_MODE": "responses",
        "OPENAI_COMPATIBLE_TOOLS": "web_search_preview",
        "OPENAI_COMPATIBLE_REASONING_EFFORT": "high",
        "OPENAI_COMPATIBLE_STREAM": "true",
    }


def test_legacy_disabled_provider_keeps_its_credentials_but_stays_disabled():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_ENABLED": "false",
        "XAI_API_KEY": "legacy-key",
    })
    assert normalized["OPENAI_COMPATIBLE_ENABLED"] == "false"
    assert normalized["OPENAI_COMPATIBLE_API_KEY"] == "legacy-key"


def test_conflicting_canonical_endpoint_keeps_legacy_credentials_dormant():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_URL": "https://ignored.example/v1",
        "XAI_API_KEY": "ignored-key",
        "XAI_MODEL": "ignored-model",
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
    })
    assert normalized == {
        "XAI_API_URL": "https://ignored.example/v1",
        "XAI_API_KEY": "ignored-key",
        "XAI_MODEL": "ignored-model",
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
    }


def test_matching_canonical_endpoint_accepts_legacy_credential_with_defaults():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_KEY": "legacy-key",
        "OPENAI_COMPATIBLE_API_URL": "https://api.x.ai/v1/",
    })
    assert normalized["OPENAI_COMPATIBLE_API_URL"] == "https://api.x.ai/v1/"
    assert normalized["OPENAI_COMPATIBLE_API_KEY"] == "legacy-key"
    assert normalized["OPENAI_COMPATIBLE_API_MODE"] == "responses"
    assert normalized["OPENAI_COMPATIBLE_MODEL"] == "grok-4-fast"


def test_mixed_channel_preserves_canonical_values_and_fills_only_missing_fields():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_URL": "https://relay.example/v1",
        "XAI_API_KEY": "legacy-key",
        "XAI_MODEL": "legacy-model",
        "XAI_TOOLS": "web_search",
        "OPENAI_COMPATIBLE_MODEL": "canonical-model",
        "OPENAI_COMPATIBLE_STREAM": "true",
    })
    assert normalized == {
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
        "OPENAI_COMPATIBLE_API_KEY": "legacy-key",
        "OPENAI_COMPATIBLE_MODEL": "canonical-model",
        "OPENAI_COMPATIBLE_STREAM": "true",
        "OPENAI_COMPATIBLE_TOOLS": "web_search",
        "OPENAI_COMPATIBLE_API_MODE": "responses",
    }


def test_saving_unrelated_setting_keeps_blocked_legacy_credential_on_disk(monkeypatch, tmp_path):
    config = Config()
    monkeypatch.setattr(config, "_config_file", tmp_path / "config.json")
    for key in (*config._LEGACY_CONFIG_KEYS, "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_API_URL"):
        monkeypatch.delenv(key, raising=False)
    config._save_config_file({
        "XAI_API_KEY": "dormant-key",
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
    })
    assert config.openai_compatible_api_key is None
    assert config.update_config_values({"SMART_SEARCH_DEBUG": "true"})["ok"] is True
    saved = config.get_saved_config(masked=False)
    assert "OPENAI_COMPATIBLE_API_KEY" not in saved
    import json
    assert json.loads((tmp_path / "config.json").read_text(encoding="utf-8"))["XAI_API_KEY"] == "dormant-key"


def test_legacy_environment_key_configures_compatible_channel(monkeypatch, tmp_path):
    config = Config()
    monkeypatch.setattr(config, "_config_file", tmp_path / "config.json")
    for key in ("OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_API_URL", "XAI_API_URL", "XAI_MODEL",
                "XAI_TOOLS", "OPENAI_COMPATIBLE_MODEL", "OPENAI_COMPATIBLE_ENABLED"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("XAI_API_KEY", "legacy-env-key")
    assert config.openai_compatible_api_key == "legacy-env-key"
    assert config.openai_compatible_api_url == "https://api.x.ai/v1"
    assert config.openai_compatible_api_mode == "responses"
    assert config.effective_values(masked=False)["OPENAI_COMPATIBLE_API_KEY"] == "legacy-env-key"
    assert config.get_config_source("OPENAI_COMPATIBLE_API_KEY") == "environment"


def test_canonical_environment_and_saved_values_take_priority(monkeypatch, tmp_path):
    config = Config()
    monkeypatch.setattr(config, "_config_file", tmp_path / "config.json")
    for key in (*config._LEGACY_CONFIG_KEYS, "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_API_URL"):
        monkeypatch.delenv(key, raising=False)
    config._save_config_file({"OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1"})
    monkeypatch.setenv("XAI_API_KEY", "legacy-env-key")
    assert config.openai_compatible_api_key is None
    monkeypatch.setenv("OPENAI_COMPATIBLE_API_KEY", "canonical-env-key")
    assert config.openai_compatible_api_key == "canonical-env-key"
    monkeypatch.delenv("OPENAI_COMPATIBLE_API_KEY")
    config._save_config_file({
        "OPENAI_COMPATIBLE_API_URL": "https://relay.example/v1",
        "OPENAI_COMPATIBLE_API_KEY": "canonical-file-key",
    })
    assert config.openai_compatible_api_key == "canonical-file-key"


def test_canonical_key_does_not_borrow_legacy_upstream_connection():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_URL": "https://ignored.example/v1",
        "XAI_API_KEY": "ignored-key",
        "OPENAI_COMPATIBLE_API_KEY": "relay-key",
    })
    assert normalized == {"OPENAI_COMPATIBLE_API_KEY": "relay-key"}


def test_explicit_canonical_mode_wins_during_legacy_migration():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_API_KEY": "ignored-key",
        "OPENAI_COMPATIBLE_API_KEY": "relay-key",
        "OPENAI_COMPATIBLE_API_MODE": "chat-completions",
    })
    assert normalized == {
        "OPENAI_COMPATIBLE_API_KEY": "relay-key",
        "OPENAI_COMPATIBLE_API_MODE": "chat-completions",
    }


def test_legacy_disabled_flag_does_not_disable_the_compatible_channel():
    normalized = Config._normalize_legacy_xai_config({"XAI_ENABLED": "false"})
    assert normalized == {}


def test_canonical_disabled_flag_blocks_legacy_migration():
    normalized = Config._normalize_legacy_xai_config({
        "XAI_ENABLED": "true",
        "XAI_API_KEY": "ignored-key",
        "OPENAI_COMPATIBLE_ENABLED": "false",
    })
    assert normalized == {"OPENAI_COMPATIBLE_ENABLED": "false"}


def test_compatible_provider_does_not_assume_an_upstream_model():
    provider = OpenAICompatibleSearchProvider("https://relay.example/v1", "key")
    assert provider.model == ""


def test_standalone_official_provider_is_not_packaged_or_translated():
    assert importlib.util.find_spec("smart_search.providers.xai_responses") is None
    assert not any(
        "api.x.ai" in key.lower() or "grok-4" in key.lower() or "xai_api" in key.lower()
        for key in catalog()
    )
