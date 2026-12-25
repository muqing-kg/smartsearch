window.__ModuleLoader__.load({
  id: "@muqing-kg/smart-search-dsh",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    var ReactModule = require("react");
    var React = ReactModule.default || ReactModule;
    var h = React.createElement;
    var useState = React.useState;
    var useEffect = React.useEffect;
    var useRef = React.useRef;
    var useMemo = React.useMemo;

    var NS = "smart-search-dsh";
    var API = "/api/smart-search";
    var SECTION_ORDER = ["status", "getting_started", "providers", "routing", "reliability", "diagnostics"];
    var CAPABILITY_NAMES = {
      main_search: "主搜索",
      web_search: "网页搜索",
      docs_search: "文档搜索",
      web_fetch: "网页读取",
      vertical_search: "垂直搜索",
      synthesis: "结果综合",
      site_map: "站点地图",
      retrieval: "检索渠道"
    };
    var PROVIDER_NAMES = {
      "openai-compatible": "OpenAI 兼容接口",
      jev: "JEV 决策模型",
      context7: "Context7",
      exa: "Exa",
      zhipu: "智谱搜索",
      "zhipu-mcp": "智谱 Coding Plan MCP",
      "zhipu-mcp-reader": "智谱 MCP 阅读",
      tavily: "Tavily",
      jina: "Jina Reader",
      firecrawl: "Firecrawl",
      tinyfish: "TinyFish",
      deepseek: "DeepSeek",
      yuanbao: "腾讯元宝搜索",
      specstream: "SpecStream",
      anysearch: "AnySearch",
      sciverse: "SciVerse",
      "main-search": "主搜索综合"
    };
    var SOURCE_NAMES = { environment: "环境变量", config_file: "已保存", default: "默认值" };
    var API_MODE_LABELS = { "chat-completions": "对话接口（Chat Completions）", responses: "响应接口（Responses）" };
    var CHOICE_LABELS = {
      SMART_SEARCH_JEV_SYNTHESIZE: { "false": "关闭（仅返回证据）", auto: "自动（按需汇总）", "true": "开启（始终汇总）" },
      SMART_SEARCH_INTENT_ROUTER: { jev: "Jev 自动选路", local: "本地选路" },
      SMART_SEARCH_VALIDATION_LEVEL: { fast: "快速", balanced: "均衡", strict: "严格" },
      SMART_SEARCH_FALLBACK_MODE: { auto: "自动切换（失败后换下一个渠道）", off: "关闭（失败后不自动切换）" },
      SMART_SEARCH_MINIMUM_PROFILE: { standard: "标准（至少一个可用检索渠道）", off: "关闭" },
      SMART_SEARCH_LANGUAGE: { auto: "跟随系统", zh: "简体中文", en: "英文" }
    };

    var CSS = `
.ss-root { height:100%; min-height:0; overflow:auto; padding:28px 32px 40px; color:inherit; font:14px/1.55 system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif; }
.ss-shell { width:min(100%,1120px); margin:0 auto; }
.ss-hero { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:16px 20px; margin-bottom:22px; }
.ss-title { margin:0 0 5px; font-size:24px; line-height:1.25; font-weight:680; letter-spacing:-.02em; }
.ss-subtitle { margin:0; opacity:.62; font-size:13px; }
.ss-hero-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:8px 10px; }
.ss-btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:34px; padding:6px 13px; border-radius:9px; border:1px solid color-mix(in srgb,currentColor 16%,transparent); background:color-mix(in srgb,currentColor 4%,transparent); color:inherit; font:inherit; font-size:13px; font-weight:560; cursor:pointer; transition:background .15s,border-color .15s,opacity .15s; }
.ss-btn:hover:not(:disabled) { background:color-mix(in srgb,currentColor 9%,transparent); border-color:color-mix(in srgb,currentColor 26%,transparent); }
.ss-btn:disabled { opacity:.45; cursor:not-allowed; }
.ss-btn-primary { color:#fff; background:#3976e8; border-color:#3976e8; }
.ss-btn-primary:hover:not(:disabled) { background:#2e68d4; border-color:#2e68d4; }
.ss-btn-danger { color:#c33b3b; border-color:color-mix(in srgb,#d64c4c 38%,transparent); background:color-mix(in srgb,#d64c4c 7%,transparent); }
.ss-btn-quiet { border-color:transparent; background:transparent; opacity:.75; }
.ss-btn-sm { min-height:28px; padding:3px 9px; font-size:12px; border-radius:7px; }
.ss-actions { display:flex; flex-wrap:wrap; gap:8px; }
.ss-linkbtn { padding:0; border:0; background:none; color:#3976e8; font:inherit; font-size:12px; cursor:pointer; text-decoration:none; }
.ss-linkbtn:hover { text-decoration:underline; }
.ss-tabs { display:flex; align-items:center; gap:3px; padding:4px; margin:0 0 22px; border:1px solid color-mix(in srgb,currentColor 10%,transparent); border-radius:12px; background:color-mix(in srgb,currentColor 3%,transparent); width:max-content; max-width:100%; overflow:auto; }
.ss-tab { border:0; background:transparent; color:inherit; opacity:.62; padding:8px 15px; border-radius:9px; font:inherit; font-size:13px; font-weight:560; white-space:nowrap; cursor:pointer; }
.ss-tab:hover { opacity:.9; }
.ss-tab-active { opacity:1; background:color-mix(in srgb,currentColor 10%,transparent); box-shadow:0 1px 3px rgba(0,0,0,.08); }
.ss-banner { display:flex; align-items:flex-start; gap:10px; padding:11px 14px; margin-bottom:16px; border-radius:11px; border:1px solid; font-size:13px; }
.ss-banner-ok { color:#237a4c; border-color:color-mix(in srgb,#2e9b61 34%,transparent); background:color-mix(in srgb,#2e9b61 9%,transparent); }
.ss-banner-error { color:#b43838; border-color:color-mix(in srgb,#d64c4c 34%,transparent); background:color-mix(in srgb,#d64c4c 9%,transparent); }
.ss-banner-info { border-color:color-mix(in srgb,#3976e8 28%,transparent); background:color-mix(in srgb,#3976e8 7%,transparent); }
.ss-banner strong { font-weight:650; }
.ss-banner-body { flex:1; min-width:0; overflow-wrap:anywhere; }
.ss-section-head { margin:0 0 16px; }
.ss-section-title { margin:0 0 4px; font-size:18px; font-weight:650; }
.ss-section-blurb { margin:0; opacity:.62; font-size:13px; }
.ss-stat-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-bottom:20px; }
.ss-stat { border:1px solid color-mix(in srgb,currentColor 11%,transparent); border-radius:13px; padding:15px 16px 14px; background:color-mix(in srgb,currentColor 3%,transparent); min-width:0; }
.ss-stat-label { font-size:12px; opacity:.57; margin-bottom:7px; }
.ss-stat-value { font-size:18px; font-weight:650; line-height:1.35; overflow-wrap:anywhere; }
.ss-stat-note { font-size:12px; opacity:.58; margin-top:6px; overflow-wrap:anywhere; }
.ss-card { border:1px solid color-mix(in srgb,currentColor 11%,transparent); border-radius:14px; margin-bottom:14px; background:color-mix(in srgb,currentColor 2.5%,transparent); overflow:hidden; }
.ss-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:15px 18px; border-bottom:1px solid color-mix(in srgb,currentColor 8%,transparent); }
.ss-card-head.no-border { border-bottom:0; }
.ss-card-title { margin:0; font-size:15px; font-weight:650; }
.ss-card-desc { margin:4px 0 0; font-size:12px; opacity:.6; }
.ss-card-body { padding:6px 18px 10px; }
.ss-badges { display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:6px; flex-shrink:0; }
.ss-badge { display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:600; white-space:nowrap; border:1px solid color-mix(in srgb,currentColor 13%,transparent); background:color-mix(in srgb,currentColor 4%,transparent); }
.ss-badge-ok { color:#237a4c; border-color:color-mix(in srgb,#2e9b61 30%,transparent); background:color-mix(in srgb,#2e9b61 10%,transparent); }
.ss-badge-err { color:#b43838; border-color:color-mix(in srgb,#d64c4c 30%,transparent); background:color-mix(in srgb,#d64c4c 10%,transparent); }
.ss-badge-warn { color:#a36a12; border-color:color-mix(in srgb,#c78924 34%,transparent); background:color-mix(in srgb,#c78924 10%,transparent); }
.ss-badge-info { color:#2b63c5; border-color:color-mix(in srgb,#3976e8 30%,transparent); background:color-mix(in srgb,#3976e8 9%,transparent); }
.ss-cap-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-bottom:20px; }
.ss-cap { border:1px solid color-mix(in srgb,currentColor 11%,transparent); border-radius:13px; padding:14px 16px; min-width:0; }
.ss-cap-top { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:8px; }
.ss-cap-name { font-weight:650; }
.ss-cap-list { font-size:12px; opacity:.68; overflow-wrap:anywhere; }
.ss-field { display:grid; grid-template-columns:minmax(170px,230px) minmax(0,1fr); gap:20px; padding:12px 0; border-bottom:1px solid color-mix(in srgb,currentColor 7%,transparent); }
.ss-field:last-child { border-bottom:0; }
.ss-field-label { padding-top:5px; font-size:13px; font-weight:590; overflow-wrap:anywhere; }
.ss-field-help { margin-top:3px; font-size:12px; font-weight:400; line-height:1.5; opacity:.58; }
.ss-field-control { min-width:0; }
.ss-input, .ss-select { width:100%; box-sizing:border-box; min-height:36px; padding:7px 10px; border-radius:8px; border:1px solid color-mix(in srgb,currentColor 17%,transparent); background:color-mix(in srgb,currentColor 4%,transparent); color:inherit; font:13px/1.4 ui-monospace,SFMono-Regular,Consolas,"Microsoft YaHei",monospace; outline:none; transition:border-color .15s,box-shadow .15s; }
.ss-input::placeholder { color:inherit; opacity:.38; }
.ss-input:focus, .ss-select:focus { border-color:#3976e8; box-shadow:0 0 0 3px color-mix(in srgb,#3976e8 16%,transparent); }
.ss-input:disabled, .ss-select:disabled { opacity:.55; cursor:not-allowed; }
.ss-input[type=number] { font-variant-numeric:tabular-nums; }
.ss-field-meta { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:6px; font-size:11px; opacity:.7; }
.ss-check { display:inline-flex; align-items:center; gap:7px; font-size:13px; cursor:pointer; user-select:none; }
.ss-check input { width:16px; height:16px; margin:0; accent-color:#3976e8; cursor:pointer; }
.ss-check input:disabled { cursor:not-allowed; }
.ss-toggle { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:999px; border:1px solid color-mix(in srgb,currentColor 15%,transparent); font-size:12px; cursor:pointer; user-select:none; background:color-mix(in srgb,currentColor 4%,transparent); white-space:nowrap; }
.ss-toggle input { width:15px; height:15px; margin:0; accent-color:#3976e8; }
.ss-advanced { border-top:1px solid color-mix(in srgb,currentColor 8%,transparent); }
.ss-advanced-btn { width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 0 8px; border:0; background:none; color:inherit; font:inherit; font-size:12px; opacity:.65; cursor:pointer; text-align:left; }
.ss-advanced-btn:hover { opacity:.95; }
.ss-advanced-body { padding-bottom:3px; }
.ss-card-foot { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 18px; border-top:1px solid color-mix(in srgb,currentColor 8%,transparent); background:color-mix(in srgb,currentColor 2%,transparent); }
.ss-test-result { font-size:12px; min-width:0; overflow-wrap:anywhere; }
.ss-test-ok { color:#237a4c; }
.ss-test-err { color:#b43838; }
.ss-test-warn { color:#a36a12; }
.ss-test-running { opacity:.68; }
.ss-empty { padding:32px 18px; text-align:center; opacity:.6; }
.ss-loading { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; min-height:320px; opacity:.68; }
.ss-spinner { width:22px; height:22px; border-radius:50%; border:2px solid color-mix(in srgb,currentColor 18%,transparent); border-top-color:#3976e8; animation:ss-spin .8s linear infinite; }
@keyframes ss-spin { to { transform:rotate(360deg); } }
.ss-inline-note { font-size:12px; opacity:.58; }
@media (max-width:900px) {
  .ss-root { padding:22px 20px 36px; }
  .ss-stat-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .ss-field { grid-template-columns:1fr; gap:7px; }
  .ss-field-label { padding-top:0; }
}
@media (max-width:600px) {
  .ss-root { padding:18px 14px 30px; }
  .ss-hero { flex-direction:column; }
  .ss-hero-actions { justify-content:flex-start; }
  .ss-stat-grid, .ss-cap-grid { grid-template-columns:1fr; }
  .ss-card-head { padding:13px 14px; }
  .ss-card-body { padding:4px 14px 8px; }
  .ss-card-foot { padding:10px 14px; flex-wrap:wrap; }
}
`;

    async function api(path, options) {
      var opts = options || {};
      var init = { method: opts.method || "GET", cache: "no-store", credentials: "same-origin", headers: {} };
      if (opts.body !== undefined) {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(opts.body);
      }
      if (opts.signal) init.signal = opts.signal;
      var response = await fetch(API + path, init);
      var data = null;
      try { data = await response.json(); } catch (_) { data = null; }
      if (!response.ok) {
        var error = new Error((data && data.error) || ("请求失败（" + response.status + "）"));
        error.status = response.status;
        error.data = data;
        throw error;
      }
      if (!data || typeof data !== "object") throw new Error("服务返回了无效内容。");
      return data;
    }

    function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    function labelOf(field) { return field.label_zh || field.label_en || field.key; }
    function helpOf(field) { return field.help_zh || field.help_zh_CN || ""; }
    function providerDescription(profile) {
      if (!profile || !profile.descriptions || typeof profile.descriptions !== "object") return "";
      return Object.values(profile.descriptions).map(function (item) {
        return item && (item.zh || item.zh_CN) || "";
      }).filter(function (item, index, items) { return item && items.indexOf(item) === index; }).join(" ");
    }
    function choiceLabel(field, choice) {
      var key = String(choice);
      var labels = field && CHOICE_LABELS[field.key];
      if (!labels && field && /(?:^|_)API_MODE(?:_OVERRIDE)?$/.test(String(field.key || ""))) labels = API_MODE_LABELS;
      return labels && Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : key;
    }
    function apiModeLabel(value) {
      var raw = String(value || "");
      return raw ? choiceLabel({ key: "OPENAI_COMPATIBLE_API_MODE" }, raw) : "";
    }
    function formatDuration(seconds) {
      var total = Math.max(0, Math.ceil(Number(seconds) || 0));
      if (!total) return "不到 1 秒";
      var hours = Math.floor(total / 3600);
      var minutes = Math.floor((total % 3600) / 60);
      var rest = total % 60;
      var parts = [];
      if (hours) parts.push(hours + " 小时");
      if (minutes) parts.push(minutes + " 分");
      if (rest || !parts.length) parts.push(rest + " 秒");
      return parts.join(" ");
    }
    function cooldownEntries(state) {
      var health = state && state.provider_health || {};
      var items = Array.isArray(health.providers) ? health.providers : [];
      var seen = {};
      var entries = [];
      function add(item) {
        if (!item) return;
        var raw = typeof item === "string" ? { provider: item } : item;
        var provider = raw.provider || raw.name;
        if (!provider || seen[provider]) return;
        seen[provider] = true;
        entries.push(Object.assign({}, raw, { provider: provider }));
      }
      items.forEach(function (item) {
        if (!item) return;
        var remaining = Number(item.cooldown_remaining_seconds);
        if (item.state === "cooldown" || (isFinite(remaining) && remaining > 0)) add(item);
      });
      if (Array.isArray(health.cooldown_providers)) health.cooldown_providers.forEach(add);
      return entries;
    }
    function defaultOf(field) { return field.default == null ? "" : String(field.default); }
    function boolValue(value) { return value === true || value === "true" || value === "1"; }
    function providerName(name) { return PROVIDER_NAMES[name] || String(name || "").replace(/[-_]/g, " "); }
    function capabilityName(name) { return CAPABILITY_NAMES[name] || name; }
    function splitCapabilities(value) {
      if (Array.isArray(value)) return value;
      return String(value || "").split(/[;,\s]+/).filter(Boolean);
    }
    function changedKeys(fields, drafts, resets) {
      return fields.filter(function (f) { return Object.prototype.hasOwnProperty.call(drafts, f.key) || resets[f.key] === true; });
    }
    function initialValue(field, state) {
      if (field.kind === "secret") return "";
      var value = state.values && Object.prototype.hasOwnProperty.call(state.values, field.key) ? state.values[field.key] : defaultOf(field);
      return value == null ? "" : String(value);
    }
    function displayedValue(field, state, drafts, resets) {
      if (Object.prototype.hasOwnProperty.call(drafts, field.key)) return drafts[field.key];
      if (resets[field.key] === true) return field.kind === "secret" ? "" : defaultOf(field);
      return initialValue(field, state);
    }
    function sortProviderGroups(groups, state, drafts, resets) {
      return groups.map(function (group, index) {
        var toggle = group.fields.find(function (field) { return field.provider_toggle === true && field.kind === "bool"; });
        return { group: group, index: index, enabled: !toggle || boolValue(displayedValue(toggle, state, drafts, resets)) };
      }).sort(function (a, b) {
        return Number(b.enabled) - Number(a.enabled) || a.index - b.index;
      }).map(function (entry) { return entry.group; });
    }
    function sourceOf(field, state) { return state.sources && state.sources[field.key] || "default"; }
    function isEnv(field, state) { return sourceOf(field, state) === "environment"; }
    function isSaved(field, state) {
      if (field.kind === "secret") return !!(state.secret_presence && state.secret_presence[field.key]);
      return !!(state.saved_values && Object.prototype.hasOwnProperty.call(state.saved_values, field.key));
    }
    function errorItems(value) {
      if (Array.isArray(value)) return value;
      if (value && typeof value === "object") {
        return Object.keys(value).reduce(function (items, key) {
          var entry = value[key];
          if (Array.isArray(entry)) entry.forEach(function (item) { items.push({ key: key, error: item }); });
          else items.push({ key: key, error: entry });
          return items;
        }, []);
      }
      return value === undefined || value === null || value === "" ? [] : [value];
    }
    function errorItemText(item) {
      if (item && typeof item === "object") {
        var key = item.key || item.field || "";
        var detail = item.error || item.message || item.detail || "配置值无效";
        if (detail && typeof detail === "object") detail = detail.message || detail.error || JSON.stringify(detail);
        return key ? key + "：" + String(detail) : String(detail);
      }
      return String(item);
    }
    function errorText(result) {
      if (!result) return "未知错误。";
      var errors = errorItems(result.errors).map(errorItemText).filter(Boolean).join("；");
      var text = result.error || result.message || "";
      if (!text) return errors || result.error_type || "未知错误。";
      if (errors && !String(text).includes(errors)) text += "（" + errors + "）";
      return String(text);
    }
    function previewPassed(result) {
      return !!(result && result.ok && result.minimum_profile_ok !== false && !(result.missing && result.missing.length));
    }
    function previewFailureText(result) {
      var detail = result && (result.error || result.message || errorItems(result.errors).length) ? errorText(result) : "";
      var missing = result && Array.isArray(result.missing) ? result.missing.map(capabilityName).filter(Boolean) : [];
      if (!detail) detail = missing.length ? "当前配置尚不满足最低可用条件。" : "配置检查未通过。";
      return detail + (missing.length ? " 仍缺少：" + missing.join("、") : "");
    }
    function configStatusLabel(status) {
      var raw = String(status || "");
      if (raw.indexOf("ok:") === 0) {
        var tail = raw.slice(3).trim();
        if (/^Jev routing configured/i.test(tail)) return "配置正常 · Jev 自动路由";
        if (/local routing/i.test(tail) && /Jev not configured/i.test(tail)) return "配置正常 · 本地路由";
        if (/^配置完整/.test(tail)) return "配置正常";
        return "配置正常";
      }
      if (!raw || raw === "missing") return "尚未配置";
      return "需要检查";
    }

    function FieldEditor(props) {
      var field = props.field, state = props.state, drafts = props.drafts, resets = props.resets;
      var update = props.onUpdate, reset = props.onReset;
      var disabled = props.disabled || isEnv(field, state);
      var value = displayedValue(field, state, drafts, resets);
      var env = isEnv(field, state);
      var changed = Object.prototype.hasOwnProperty.call(drafts, field.key) || resets[field.key] === true;
      var control;
      if (field.kind === "bool") {
        control = h("label", { className: "ss-check" },
          h("input", { type: "checkbox", checked: boolValue(value), disabled: disabled, onChange: function (e) { update(field, e.target.checked ? "true" : "false"); }, "aria-label": labelOf(field) }),
          h("span", null, boolValue(value) ? "已启用" : "未启用")
        );
      } else if (field.kind === "enum") {
        control = h("select", { className: "ss-select", value: value, disabled: disabled, onChange: function (e) { update(field, e.target.value); }, "aria-label": labelOf(field) },
          value === "" ? h("option", { value: "" }, "请选择") : null,
          (field.choices || []).map(function (choice) { return h("option", { key: String(choice), value: String(choice) }, choiceLabel(field, choice)); })
        );
      } else {
        var inputType = field.kind === "secret" ? "password" : field.kind === "int" || field.kind === "float" ? "number" : "text";
        var placeholder = "";
        if (field.kind === "secret") {
          if (env) placeholder = "由环境变量提供";
          else if (isSaved(field, state)) placeholder = "已保存，留空保持不变";
          else placeholder = field.placeholder || "填写后保存";
        } else {
          placeholder = field.placeholder || (field.kind === "csv" ? "用逗号分隔多个值" : "未设置");
        }
        control = h("input", {
          className: "ss-input",
          type: inputType,
          value: value,
          disabled: disabled,
          placeholder: placeholder,
          step: field.kind === "int" ? "1" : field.kind === "float" ? "any" : undefined,
          inputMode: field.kind === "int" ? "numeric" : field.kind === "float" ? "decimal" : field.kind === "url" ? "url" : undefined,
          autoComplete: field.kind === "secret" ? "new-password" : "off",
          spellCheck: false,
          onChange: function (e) { update(field, e.target.value); },
          onBlur: props.onBlur,
          "aria-label": labelOf(field)
        });
      }
      var source = sourceOf(field, state);
      var canReset = !env && (source === "config_file" || resets[field.key] === true);
      var canClearSecret = !env && field.kind === "secret" && isSaved(field, state);
      return h("div", { className: "ss-field" },
        h("div", { className: "ss-field-label" },
          h("div", null, labelOf(field), changed ? h("span", { className: "ss-badge ss-badge-info", style: { marginLeft: 7, verticalAlign: "1px" } }, "已修改") : null),
          helpOf(field) ? h("div", { className: "ss-field-help" }, helpOf(field)) : null
        ),
        h("div", { className: "ss-field-control" },
          control,
          h("div", { className: "ss-field-meta" },
            source !== "default" ? h("span", null, "来源：" + (SOURCE_NAMES[source] || source)) : null,
            env ? h("span", null, "此项由环境变量提供，不能在这里修改。") : null,
            !env && canReset && field.kind !== "secret" ? h("button", { type: "button", className: "ss-linkbtn", disabled: disabled, onClick: function () { reset(field); } }, resets[field.key] === true ? "保存后恢复默认" : "恢复默认") : null,
            canClearSecret ? h("button", { type: "button", className: "ss-linkbtn", disabled: disabled, onClick: function () { reset(field); } }, resets[field.key] === true ? "保存后将清除密钥" : "清除已保存密钥") : null,
            field.key_url ? h("a", { className: "ss-linkbtn", href: field.key_url, target: "_blank", rel: "noreferrer" }, field.kind === "secret" ? "获取密钥" : "相关页面") : null,
            field.docs_url ? h("a", { className: "ss-linkbtn", href: field.docs_url, target: "_blank", rel: "noreferrer" }, "使用说明") : null
          )
        )
      );
    }

    function FieldList(props) {
      var fields = props.fields;
      if (!fields.length) return null;
      var essential = fields.filter(function (f) { return f.tier !== "advanced"; });
      var advanced = fields.filter(function (f) { return f.tier === "advanced"; });
      var groupKey = props.groupKey;
      var open = !!props.expanded[groupKey];
      var changedAdvanced = props.changedAdvanced;
      return h("div", null,
        essential.map(function (field) { return h(FieldEditor, Object.assign({ key: field.key, field: field }, props)); }),
        advanced.length ? h("div", { className: "ss-advanced" },
          h("button", { type: "button", className: "ss-advanced-btn", onClick: function () { props.toggleExpanded(groupKey); }, "aria-expanded": open },
            h("span", null, (open ? "▾ " : "▸ ") + "高级设置", advanced.length ? "（" + advanced.length + " 项）" : "", changedAdvanced ? " · 已修改 " + changedAdvanced + " 项" : ""),
            h("span", null, open ? "收起" : "展开")
          ),
          open ? h("div", { className: "ss-advanced-body" }, advanced.map(function (field) { return h(FieldEditor, Object.assign({ key: field.key, field: field }, props)); })) : null
        ) : null
      );
    }

    function ProviderCard(props) {
      var name = props.name, fields = props.fields, state = props.state;
      var profile = state.provider_profiles && state.provider_profiles[name] || {};
      var toggle = fields.find(function (f) { return f.provider_toggle === true && f.kind === "bool"; });
      var rest = fields.filter(function (f) { return f !== toggle; });
      var caps = splitCapabilities(profile.capabilities || profile.capability);
      var description = props.description || providerDescription(profile);
      var testing = props.testState && props.testState.state === "running";
      var testable = !!(state.probe_kinds && Object.prototype.hasOwnProperty.call(state.probe_kinds, name));
      return h("div", { className: "ss-card" },
        h("div", { className: "ss-card-head" },
          h("div", null,
            h("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 } },
              h("h3", { className: "ss-card-title" }, providerName(name)),
              caps.map(function (cap) { return h("span", { key: cap, className: "ss-badge" }, capabilityName(cap)); })
            ),
            description ? h("p", { className: "ss-card-desc" }, description) : null
          ),
          h("div", { className: "ss-badges" },
            toggle ? h("label", { className: "ss-toggle", title: helpOf(toggle) },
              h("input", { type: "checkbox", checked: boolValue(displayedValue(toggle, state, props.drafts, props.resets)), disabled: props.disabled || isEnv(toggle, state), "aria-label": "启用 " + providerName(name), onChange: function (e) { props.onUpdate(toggle, e.target.checked ? "true" : "false"); } }),
              h("span", null, "启用")
            ) : null
          )
        ),
        h("div", { className: "ss-card-body" },
          h(FieldList, Object.assign({}, props, { fields: rest, groupKey: "provider:" + name }))
        ),
        testable ? h("div", { className: "ss-card-foot" },
          h("div", { className: "ss-test-result", role: "status", "aria-live": "polite" }, h(TestResult, { test: props.testState })),
          testing ? h("button", { type: "button", className: "ss-btn ss-btn-sm", disabled: props.disabled, onClick: function () { props.onCancelTest(name); } }, "取消测试") : null,
          h("button", { type: "button", className: "ss-btn ss-btn-sm", disabled: props.disabled || props.anyTesting || testing, onClick: function () { props.onTest(name); } }, testing ? "正在测试…" : "测试连接")
        ) : null
      );
    }

    function TestResult(props) {
      var test = props.test;
      if (!test) return h("span", { className: "ss-inline-note" }, "使用当前已保存的配置；有未保存修改时会先按草稿测试。");
      if (test.state === "running") return h("span", { className: "ss-test-running" }, "正在连接服务商，请稍候…");
      var outcome = test.outcome || {};
      var ok = test.state === "ok";
      var neutral = test.state === "cancelled" || outcome.probe === "presence" || outcome.status === "configured" || outcome.status === "unverified";
      var message = outcome.message || test.message || (ok ? "连接成功。" : "连接失败。");
      var timing = typeof outcome.response_time_ms === "number" ? " · " + Math.round(outcome.response_time_ms) + " ms" : "";
      if (neutral) return h("span", { className: "ss-test-warn" }, "! " + message);
      return h("span", { className: ok ? "ss-test-ok" : "ss-test-err" }, (ok ? "✓ " : "✕ ") + message + timing);
    }

    function Overview(props) {
      var state = props.state;
      var caps = state.capability_status || {};
      var min = state.minimum_profile || {};
      var cooldown = cooldownEntries(state);
      var resolved = state.resolved || {};
      var secretCount = Object.values(state.secret_presence || {}).filter(Boolean).length;
      var capKeys = ["main_search", "web_search", "docs_search", "web_fetch", "vertical_search"].filter(function (k) { return caps[k]; });
      return h(React.Fragment, null,
        h("div", { className: "ss-stat-grid" },
          h("div", { className: "ss-stat" },
            h("div", { className: "ss-stat-label" }, "随附引擎"),
            h("div", { className: "ss-stat-value" }, state.version ? "v" + state.version : "已连接"),
            h("div", { className: "ss-stat-note" }, "配置与数据保存在本机")
          ),
          h("div", { className: "ss-stat" },
            h("div", { className: "ss-stat-label" }, "配置状态"),
            h("div", { className: "ss-stat-value" }, configStatusLabel(resolved.config_status)),
            h("div", { className: "ss-stat-note" }, "主搜索模式：" + (apiModeLabel(resolved.primary_api_mode) || "未配置"))
          ),
          h("div", { className: "ss-stat" },
            h("div", { className: "ss-stat-label" }, "最低可用配置"),
            h("div", { className: "ss-stat-value", style: { color: min.ok ? "#237a4c" : undefined } }, min.ok ? "已满足" : "尚未满足"),
            h("div", { className: "ss-stat-note" }, min.ok ? "模型已经可以调用搜索工具" : (min.error || "至少配置一个已启用的检索渠道。"))
          ),
          h("div", { className: "ss-stat" },
            h("div", { className: "ss-stat-label" }, "已保存的密钥"),
            h("div", { className: "ss-stat-value" }, secretCount + " 项"),
            h("div", { className: "ss-stat-note" }, "密钥只保存在本机；页面不会回显明文")
          )
        ),
        Array.isArray(resolved.config_parameter_errors) && resolved.config_parameter_errors.length ? h("div", { className: "ss-banner ss-banner-error" },
          h("div", { className: "ss-banner-body" }, h("strong", null, "有几项配置需要检查："), " ", resolved.config_parameter_errors.join("；"))
        ) : null,
        h("div", { className: "ss-section-head", style: { marginTop: 24 } },
          h("h2", { className: "ss-section-title" }, "已接通的搜索能力"),
          h("p", { className: "ss-section-blurb" }, "每种能力至少有一个已启用并且凭据齐全的渠道，就算就绪。")
        ),
        capKeys.length ? h("div", { className: "ss-cap-grid" },
          capKeys.map(function (key) {
            var cap = caps[key] || {};
            var configured = Array.isArray(cap.configured) ? cap.configured : [];
            return h("div", { className: "ss-cap", key: key },
              h("div", { className: "ss-cap-top" },
                h("span", { className: "ss-cap-name" }, capabilityName(key)),
                h("span", { className: "ss-badge " + (cap.ok ? "ss-badge-ok" : "") }, cap.ok ? "已就绪" : "未配置")
              ),
              h("div", { className: "ss-cap-list" }, configured.length ? "当前渠道：" + configured.map(providerName).join("、") : "还没有可用的渠道")
            );
          })
        ) : h("div", { className: "ss-empty" }, "暂时没有能力状态。"),
        h("div", { className: "ss-card", style: { marginTop: 6 } },
          h("div", { className: "ss-card-head no-border" },
            h("div", null,
              h("h3", { className: "ss-card-title" }, "服务商健康状态"),
              h("p", { className: "ss-card-desc" }, "连续失败达到阈值后会暂时冷却，冷却结束后自动恢复。")
            ),
            h("span", { className: "ss-badge " + (cooldown.length ? "ss-badge-warn" : "ss-badge-ok") }, cooldown.length ? cooldown.length + " 个在冷却" : "全部正常")
          ),
          h("div", { className: "ss-card-body", style: { paddingTop: 0, paddingBottom: 14 } },
            cooldown.length ? cooldown.map(function (item) {
              var hasRemaining = typeof item.cooldown_remaining_seconds === "number" && isFinite(item.cooldown_remaining_seconds);
              return h("div", { className: "ss-cap-list", key: item.provider }, providerName(item.provider) + (hasRemaining ? " · 还有 " + formatDuration(item.cooldown_remaining_seconds) : " · 等待恢复"));
            }) : h("div", { className: "ss-cap-list" }, "没有服务商处于冷却状态。")
          )
        ),
        h("div", { className: "ss-actions", style: { marginTop: 16 } },
          h("button", { type: "button", className: "ss-btn ss-btn-primary", onClick: function () { props.go("getting_started"); } }, "开始配置"),
          h("button", { type: "button", className: "ss-btn", onClick: function () { props.go("providers"); } }, "管理数据源")
        )
      );
    }

    function SettingsPage() {
      var stateHook = useState(null), state = stateHook[0], setState = stateHook[1];
      var loadingHook = useState(true), loading = loadingHook[0], setLoading = loadingHook[1];
      var errorHook = useState(""), loadError = errorHook[0], setLoadError = errorHook[1];
      var tabHook = useState("status"), tab = tabHook[0], setTab = tabHook[1];
      var draftsHook = useState({}), drafts = draftsHook[0], setDrafts = draftsHook[1];
      var resetsHook = useState({}), resets = resetsHook[0], setResets = resetsHook[1];
      var expandedHook = useState({}), expanded = expandedHook[0], setExpanded = expandedHook[1];
      var savingHook = useState(false), saving = savingHook[0], setSaving = savingHook[1];
      var noticeHook = useState(null), notice = noticeHook[0], setNotice = noticeHook[1];
      var previewHook = useState(null), preview = previewHook[0], setPreview = previewHook[1];
      var testsHook = useState({}), tests = testsHook[0], setTests = testsHook[1];
      var mountedRef = useRef(true);
      var previewSeqRef = useRef(0);
      var testSeqRef = useRef(0);
      var activeTestRef = useRef(null);
      var stateSeqRef = useRef(0);
      var busyRef = useRef(false);

      function adopt(payload) {
        if (!payload || !payload.ok || !payload.state) throw new Error((payload && payload.error) || "无法读取配置。");
        setState(payload.state);
      }
      async function load(silent) {
        var generation = ++stateSeqRef.current;
        if (!silent) setLoading(true);
        try {
          var payload = await api("/state");
          if (!mountedRef.current || generation !== stateSeqRef.current) return;
          adopt(payload);
          setLoadError("");
        } catch (error) {
          if (mountedRef.current && generation === stateSeqRef.current) setLoadError(error.message || String(error));
        } finally {
          if (mountedRef.current && generation === stateSeqRef.current) setLoading(false);
        }
      }
      function cancelRun(runId) {
        if (!runId) return;
        api("/provider/cancel", { method: "POST", body: { runId: runId } }).catch(function () {});
      }
      function cancelActiveTest() {
        var active = activeTestRef.current;
        activeTestRef.current = null;
        if (active) cancelRun(active.runId);
      }
      function invalidateTests(silent) {
        testSeqRef.current += 1;
        var active = activeTestRef.current;
        activeTestRef.current = null;
        if (active) cancelRun(active.runId);
        setTests(active && !silent && active.provider ? { [active.provider]: { state: "cancelled", message: "本次测试已取消。" } } : {});
      }
      function invalidateDraftChecks() {
        previewSeqRef.current += 1;
        setPreview(null);
        invalidateTests();
      }
      useEffect(function () {
        mountedRef.current = true;
        load(false);
        return function () {
          mountedRef.current = false;
          previewSeqRef.current += 1;
          testSeqRef.current += 1;
          cancelActiveTest();
        };
      }, []);

      var meta = state && state.metadata || {};
      var allFields = Array.isArray(meta.fields) ? meta.fields : [];
      var sectionDefs = Array.isArray(meta.sections) ? meta.sections : [];
      var sectionMap = useMemo(function () {
        var map = {};
        sectionDefs.forEach(function (item) { map[item.id] = item; });
        return map;
      }, [meta]);
      var fieldsBySection = useMemo(function () {
        var grouped = {};
        allFields.forEach(function (field) { (grouped[field.section] || (grouped[field.section] = [])).push(field); });
        return grouped;
      }, [meta]);

      if (loading && !state) return h("div", { className: "ss-root" }, h("style", null, CSS), h("div", { className: "ss-loading" }, h("div", { className: "ss-spinner" }), h("div", null, "正在读取 Smart Search 配置…")));
      if (loadError && !state) return h("div", { className: "ss-root" }, h("style", null, CSS), h("div", { className: "ss-shell" },
        h("div", { className: "ss-banner ss-banner-error" }, h("div", { className: "ss-banner-body" }, h("strong", null, "读取配置失败。"), " " + loadError)),
        h("button", { type: "button", className: "ss-btn ss-btn-primary", onClick: function () { load(false); } }, "重试")
      ));

      var changedFields = changedKeys(allFields, drafts, resets);
      var dirty = changedFields.length > 0;
      var tabs = SECTION_ORDER.map(function (id) { return sectionMap[id] || { id: id, label_zh: id }; });
      var currentSection = sectionMap[tab] || {};

      function refresh() {
        if (busyRef.current || saving || loading) return;
        if (dirty && !window.confirm("刷新会丢弃尚未保存的修改，确定继续吗？")) return;
        previewSeqRef.current += 1;
        invalidateTests();
        setDrafts({}); setResets({}); setNotice(null); setPreview(null);
        load(true);
      }
      async function updateField(field, raw) {
        var env = isEnv(field, state);
        if (env || busyRef.current || saving || loading) return;
        setNotice(null);
        invalidateDraftChecks();
        setResets(function (previous) {
          if (!Object.prototype.hasOwnProperty.call(previous, field.key)) return previous;
          var next = Object.assign({}, previous);
          delete next[field.key];
          return next;
        });
        var baseline = field.kind === "secret" ? "" : initialValue(field, state);
        var nextDrafts = Object.assign({}, drafts);
        if (raw === baseline) delete nextDrafts[field.key];
        else nextDrafts[field.key] = raw;
        setDrafts(nextDrafts);
      }
      function resetField(field) {
        if (busyRef.current || saving || loading) return;
        setNotice(null);
        invalidateDraftChecks();
        var nextDrafts = Object.assign({}, drafts);
        delete nextDrafts[field.key];
        setDrafts(nextDrafts);
        setResets(function (previous) {
          var next = Object.assign({}, previous);
          if (field.kind === "secret" && !isSaved(field, state)) delete next[field.key];
          else next[field.key] = true;
          return next;
        });
      }
      function discard() {
        if (busyRef.current || saving || loading) return;
        invalidateDraftChecks();
        setDrafts({}); setResets({}); setNotice(null);
      }
      function toggleExpanded(key) {
        setExpanded(function (previous) {
          var next = Object.assign({}, previous);
          next[key] = !next[key];
          return next;
        });
      }
      function simulatedSet() {
        var set = Object.assign({}, drafts);
        Object.keys(resets).forEach(function (key) {
          if (resets[key] !== true || Object.prototype.hasOwnProperty.call(set, key)) return;
          var field = allFields.find(function (item) { return item.key === key; });
          if (!field) return;
          set[key] = field.kind === "secret" ? "" : defaultOf(field);
        });
        return set;
      }
      async function previewConfig() {
        if (busyRef.current || saving || loading) return;
        var generation = ++previewSeqRef.current;
        setPreview(null); setNotice(null);
        try {
          var result = await api("/config/preview", { method: "POST", body: { set: simulatedSet(), unset: [] } });
          if (!mountedRef.current || generation !== previewSeqRef.current) return;
          setPreview(result);
        } catch (error) {
          if (mountedRef.current && generation === previewSeqRef.current) setPreview({ ok: false, error: error.message || String(error) });
        }
      }
      async function saveConfig() {
        if (!dirty || busyRef.current || saving || loading) return;
        busyRef.current = true;
        var submittedDrafts = drafts;
        var submittedResets = resets;
        previewSeqRef.current += 1;
        invalidateTests();
        setSaving(true); setNotice(null); setPreview(null);
        var unset = Object.keys(resets).filter(function (key) { return resets[key] === true && !Object.prototype.hasOwnProperty.call(drafts, key); });
        try {
          var result = await api("/config/apply", { method: "POST", body: { revision: state.revision, set: drafts, unset: unset } });
          if (!mountedRef.current) return;
          if (!result.ok) {
            setNotice({ type: "error", text: "保存没有完成：" + errorText(result) + (result.error_type === "config_conflict" || /revision|conflict/i.test(String(result.error_type || result.error || "")) ? " 配置可能已在别处更新；当前草稿仍保留，刷新会丢弃草稿，请先核对差异再重新保存。" : "") });
            return;
          }
          setDrafts(function (current) { return current === submittedDrafts ? {} : current; });
          setResets(function (current) { return current === submittedResets ? {} : current; });
          setNotice({ type: "ok", text: "配置已保存。搜索工具下次调用时会使用新配置。" });
          var generation = ++stateSeqRef.current;
          try {
            var payload = await api("/state");
            if (!mountedRef.current || generation !== stateSeqRef.current) return;
            if (payload && payload.ok && payload.state) {
              setState(payload.state);
              setLoadError("");
            } else {
              setLoadError("配置已保存，但页面状态刷新失败；请稍后点刷新。");
            }
          } catch (refreshError) {
            if (mountedRef.current && generation === stateSeqRef.current) {
              setLoadError("配置已保存，但页面状态刷新失败：" + (refreshError.message || String(refreshError)));
            }
          }
        } catch (error) {
          if (mountedRef.current) setNotice({ type: "error", text: "保存失败：" + (error.message || String(error)) });
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setSaving(false);
        }
      }
      async function pollTest(runId, provider, generation) {
        for (var attempt = 0; attempt < 600; attempt++) {
          await delay(700);
          if (!mountedRef.current || generation !== testSeqRef.current) return;
          var run;
          try { run = await api("/run?id=" + encodeURIComponent(runId)); } catch (error) {
            if (!mountedRef.current || generation !== testSeqRef.current) return;
            var active = activeTestRef.current;
            if (active && active.generation === generation) {
              activeTestRef.current = null;
              cancelRun(active.runId || runId);
            }
            updateTest(provider, { state: "error", message: error.message || String(error) }, generation);
            return;
          }
          if (!mountedRef.current || generation !== testSeqRef.current) return;
          if (run.status === "running" || run.status === "cancelling") continue;
          var outcome = run.result || {};
          var ok = run.status === "finished" && outcome.ok === true;
          if (activeTestRef.current && activeTestRef.current.generation === generation) activeTestRef.current = null;
          if (run.status === "cancelled" || run.status === "canceled") {
            updateTest(provider, { state: "cancelled", outcome: outcome, message: "本次测试已取消。" }, generation);
            return;
          }
          var detail = outcome.message || outcome.error || run.error && (run.error.message || run.error.error) || "";
          updateTest(provider, { state: ok ? "ok" : "error", outcome: outcome, message: detail }, generation);
          return;
        }
        if (!mountedRef.current || generation !== testSeqRef.current) return;
        var active = activeTestRef.current;
        if (active && active.generation === generation) {
          activeTestRef.current = null;
          cancelRun(active.runId);
        }
        updateTest(provider, { state: "error", message: "测试等待超时，已请求取消；请稍后重新测试。" }, generation);
      }
      function updateTest(provider, value, generation) {
        if (!mountedRef.current || (generation !== undefined && generation !== testSeqRef.current)) return;
        setTests(function (previous) { return Object.assign({}, previous, { [provider]: value }); });
      }
      function cancelTest(provider) {
        var active = activeTestRef.current;
        if (!active || (provider && active.provider && active.provider !== provider)) return;
        testSeqRef.current += 1;
        activeTestRef.current = null;
        if (active.runId) cancelRun(active.runId);
        updateTest(active.provider || provider, { state: "cancelled", message: "本次测试已取消。" }, undefined);
      }
      async function testProvider(provider) {
        if (activeTestRef.current || busyRef.current || saving || loading) return;
        if (dirty && !window.confirm("将用当前未保存的 " + changedFields.length + " 项修改测试 " + providerName(provider) + "。测试可能产生真实请求和费用，确定继续吗？")) return;
        var generation = ++testSeqRef.current;
        activeTestRef.current = { generation: generation, runId: null, provider: provider };
        updateTest(provider, { state: "running" }, generation);
        setNotice(null);
        try {
          var body = { provider: provider };
          var overrides = simulatedSet();
          if (Object.keys(overrides).length) body.overrides = overrides;
          var started = await api("/provider/test", { method: "POST", body: body });
          if (!mountedRef.current || generation !== testSeqRef.current) {
            if (started && started.run_id) cancelRun(started.run_id);
            return;
          }
          if (!started.ok || !started.run_id) throw new Error(errorText(started));
          activeTestRef.current = { generation: generation, runId: started.run_id, provider: provider };
          await pollTest(started.run_id, provider, generation);
        } catch (error) {
          if (generation !== testSeqRef.current) return;
          var active = activeTestRef.current;
          if (active && active.generation === generation) activeTestRef.current = null;
          updateTest(provider, { state: "error", message: error.message || String(error) }, generation);
        }
      }
      async function resetHealth(providers) {
        if (busyRef.current || saving || loading || activeTestRef.current) return;
        var targeted = Array.isArray(providers) && providers.length > 0;
        var names = targeted ? providers.map(providerName) : [];
        if (!window.confirm(targeted ? "确定解除 " + names.join("、") + " 的冷却状态吗？" : "确定清空所有服务商的失败记录和冷却状态吗？")) return;
        busyRef.current = true;
        setNotice(null);
        setSaving(true);
        try {
          try {
            var result = await api("/provider/reset", { method: "POST", body: { providers: targeted ? providers : null } });
            if (!mountedRef.current) return;
            if (!result.ok) throw new Error(errorText(result));
            setNotice({ type: "ok", text: targeted ? "已解除 " + names.join("、") + " 的冷却状态。" : "已清空服务商冷却记录。" });
          } catch (error) {
            if (mountedRef.current) setNotice({ type: "error", text: "清除失败：" + (error.message || String(error)) });
            return;
          }
          var generation = ++stateSeqRef.current;
          try {
            var payload = await api("/state");
            if (!mountedRef.current || generation !== stateSeqRef.current) return;
            if (payload && payload.ok && payload.state) {
              setState(payload.state);
              setLoadError("");
            } else {
              setLoadError("冷却记录已清空，但页面状态刷新失败；请稍后点刷新。");
            }
          } catch (refreshError) {
            if (mountedRef.current && generation === stateSeqRef.current) {
              setLoadError("冷却记录已清空，但页面状态刷新失败：" + (refreshError.message || String(refreshError)));
            }
          }
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setSaving(false);
        }
      }

      function renderFieldGroup(groupFields, groupKey, heading, description, badges) {
        var listChanged = changedKeys(groupFields.filter(function (f) { return f.tier === "advanced" && f.provider_toggle !== true; }), drafts, resets).length;
        var props = { state: state, drafts: drafts, resets: resets, disabled: saving, onUpdate: updateField, onReset: resetField, expanded: expanded, toggleExpanded: toggleExpanded, changedAdvanced: listChanged };
        return h("div", { className: "ss-card", key: groupKey },
          heading ? h("div", { className: "ss-card-head" },
            h("div", null,
              h("h3", { className: "ss-card-title" }, heading),
              description ? h("p", { className: "ss-card-desc" }, description) : null
            ),
            badges ? h("div", { className: "ss-badges" }, badges) : null
          ) : null,
          h("div", { className: "ss-card-body" }, h(FieldList, Object.assign({}, props, { fields: groupFields, groupKey: groupKey })))
        );
      }

      function renderProviderSection(fields) {
        var groups = [];
        var byProvider = new Map();
        fields.forEach(function (field) {
          var name = field.provider || "other";
          if (!byProvider.has(name)) { var group = { name: name, fields: [] }; byProvider.set(name, group); groups.push(group); }
          byProvider.get(name).fields.push(field);
        });
        var anyTesting = Object.values(tests).some(function (t) { return t && t.state === "running"; });
        if (!groups.length) return h("div", { className: "ss-empty" }, "当前没有需要配置的服务商。");
        return sortProviderGroups(groups, state, drafts, resets).map(function (group) {
          return h(ProviderCard, {
            key: group.name, name: group.name, fields: group.fields, state: state, drafts: drafts, resets: resets,
            disabled: saving,
            onUpdate: updateField, onReset: resetField, expanded: expanded, toggleExpanded: toggleExpanded,
            testState: tests[group.name], anyTesting: anyTesting, onTest: testProvider, onCancelTest: cancelTest,
          });
        });
      }

      function renderSectionBody() {
        var anyTesting = Object.values(tests).some(function (t) { return t && t.state === "running"; });
        if (tab === "status") return h(Overview, { state: state, go: function (next) { setTab(next); } });
        var fields = fieldsBySection[tab] || [];
        if (tab === "getting_started" || tab === "providers") return renderProviderSection(fields);
        if (tab === "diagnostics") {
          var cooldown = cooldownEntries(state);
          return h(React.Fragment, null,
            h("div", { className: "ss-card" },
              h("div", { className: "ss-card-head" },
                h("div", null, h("h3", { className: "ss-card-title" }, "服务商冷却状态"), h("p", { className: "ss-card-desc" }, cooldown.length ? cooldown.map(function (item) { return providerName(item.provider); }).join("、") : "当前没有服务商处于冷却状态。")),
                h("button", { type: "button", className: "ss-btn ss-btn-sm", disabled: saving || loading || anyTesting, onClick: function () { resetHealth(null); } }, "清空冷却记录")
              ),
              cooldown.length ? h("div", { className: "ss-card-body" },
                cooldown.map(function (entry) {
                  var hasRemaining = typeof entry.cooldown_remaining_seconds === "number" && isFinite(entry.cooldown_remaining_seconds);
                  var failures = Number(entry.consecutive_failures);
                  return h("div", { className: "ss-field", key: entry.provider },
                    h("div", { className: "ss-field-label" }, providerName(entry.provider)),
                    h("div", { className: "ss-field-control" },
                      hasRemaining ? h("div", null, "还有 " + formatDuration(entry.cooldown_remaining_seconds)) : null,
                      entry.error ? h("div", { className: "ss-cap-list" }, "最近错误：" + entry.error) : null,
                      failures > 0 ? h("div", { className: "ss-cap-list" }, "连续失败 " + failures + " 次") : null,
                      h("div", { className: "ss-field-meta" },
                        h("button", { type: "button", className: "ss-btn ss-btn-sm", disabled: saving || loading || anyTesting, onClick: function () { resetHealth([entry.provider]); } }, "解除冷却")
                      )
                    )
                  );
                })
              ) : null
            ),
            renderFieldGroup(fields, "section:diagnostics", "诊断设置", "需要排查连接、日志或输出时再调整。")
          );
        }
        if (tab === "routing") {
          var decisionKeys = ["TYPESAFE_API_KEY", "TYPESAFE_API_URL", "TYPESAFE_MODEL", "SMART_SEARCH_JEV_TIMEOUT_SECONDS"];
          var decisionFields = fields.filter(function (f) { return decisionKeys.includes(f.key); });
          fields = fields.filter(function (f) { return !decisionKeys.includes(f.key); });
          var essentialFields = fields.filter(function (f) { return f.tier !== "advanced"; });
          var advancedFields = fields.filter(function (f) { return f.tier === "advanced"; });
          return h(React.Fragment, null,
            decisionFields.length ? h(ProviderCard, {
              name: "jev", fields: decisionFields, state: state, drafts: drafts, resets: resets,
              disabled: saving, description: "判断是否需要联网搜索，以及选择哪个搜索渠道。未保存的修改会先按草稿测试。",
              onUpdate: updateField, onReset: resetField, expanded: expanded, toggleExpanded: toggleExpanded,
              testState: tests.jev, anyTesting: anyTesting, onTest: testProvider, onCancelTest: cancelTest,
            }) : null,
            essentialFields.length ? renderFieldGroup(essentialFields, "section:routing:essential", "路由方式", "") : null,
            advancedFields.length ? renderFieldGroup(advancedFields, "section:routing:advanced", "深入搜索与综合模型", "") : null
          );
        }
        var essentialFields = fields.filter(function (f) { return f.tier !== "advanced"; });
        var advancedFields = fields.filter(function (f) { return f.tier === "advanced"; });
        return h(React.Fragment, null,
          essentialFields.length ? renderFieldGroup(essentialFields, "section:" + tab + ":essential", "常用设置", "") : null,
          advancedFields.length ? renderFieldGroup(advancedFields, "section:" + tab + ":advanced", "高级参数", "") : null
        );
      }

      var noticeBanner = notice ? h("div", { className: "ss-banner ss-banner-" + (notice.type === "ok" ? "ok" : "error"), role: "status" }, h("div", { className: "ss-banner-body" }, notice.text)) : null;
      var previewIsReady = previewPassed(preview);
      var previewBanner = preview ? h("div", { className: "ss-banner " + (previewIsReady ? "ss-badge-info ss-banner-info" : "ss-banner-error"), role: "status" },
        h("div", { className: "ss-banner-body" },
          previewIsReady ? h(React.Fragment, null,
            h("strong", null, "最低可用配置检查通过。"),
            " 仅检查当前草稿的必填项与最低可用条件，不验证服务商连通性或调用效果；保存时仍会校验。",
            preview.capability_status ? " 已就绪能力：" + Object.keys(preview.capability_status).filter(function (k) { return preview.capability_status[k] && preview.capability_status[k].ok; }).map(capabilityName).join("、") : ""
          ) : h(React.Fragment, null, h("strong", null, "检查未通过。"), " " + previewFailureText(preview))
        )
      ) : null;

      function onTabKeyDown(event, index) {
        var nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;
        event.preventDefault();
        var nextId = SECTION_ORDER[nextIndex];
        setTab(nextId);
        var parent = event.currentTarget && event.currentTarget.parentNode;
        var element = parent && parent.querySelector && parent.querySelector('[data-ss-tab="' + nextId + '"]');
        if (element && element.focus) element.focus();
      }

      return h("div", { className: "ss-root" },
        h("style", null, CSS),
        h("div", { className: "ss-shell" },
          h("div", { className: "ss-hero" },
            h("div", null,
              h("h1", { className: "ss-title" }, "Smart Search 智能搜索"),
              h("p", { className: "ss-subtitle" }, "模型可以调用检索工具；这里是检索渠道、路由和兜底策略的管理页。")
            ),
            h("div", { className: "ss-hero-actions" },
              dirty ? h("span", { className: "ss-badge ss-badge-warn" }, changedFields.length + " 项未保存") : null,
              tab !== "status" && dirty ? h("button", { type: "button", className: "ss-btn ss-btn-quiet", disabled: saving, onClick: discard }, "放弃修改") : null,
              tab !== "status" ? h("button", { type: "button", className: "ss-btn", disabled: saving || loading, onClick: previewConfig }, "检查配置") : null,
              tab !== "status" ? h("button", { type: "button", className: "ss-btn ss-btn-primary", disabled: !dirty || saving || loading, onClick: saveConfig }, saving ? "保存中…" : "保存配置") : null,
              h("button", { type: "button", className: "ss-btn ss-btn-sm", disabled: saving, onClick: refresh }, loading ? "刷新中…" : "刷新")
            )
          ),
          loading && state ? h("div", { className: "ss-banner ss-banner-info" }, "正在更新状态…") : null,
          loadError ? h("div", { className: "ss-banner ss-banner-error" }, h("div", { className: "ss-banner-body" }, h("strong", null, "刷新失败。"), " " + loadError)) : null,
          noticeBanner,
          previewBanner,
          h("div", { className: "ss-tabs", role: "tablist", "aria-label": "智能搜索配置" },
            tabs.map(function (item, index) {
              return h("button", { key: item.id, id: "ss-tab-" + item.id, type: "button", role: "tab", "aria-selected": tab === item.id, "aria-controls": "ss-panel-" + item.id, tabIndex: tab === item.id ? 0 : -1, "data-ss-tab": item.id, className: "ss-tab" + (tab === item.id ? " ss-tab-active" : ""), onClick: function () { setTab(item.id); }, onKeyDown: function (event) { onTabKeyDown(event, index); } }, item.label_zh || item.label_en || item.id);
            })
          ),
          h("div", { id: "ss-panel-" + tab, role: "tabpanel", "aria-labelledby": "ss-tab-" + tab },
            h("div", { className: "ss-section-head" },
              h("h2", { className: "ss-section-title" }, currentSection.label_zh || currentSection.label_en || ""),
              currentSection.blurb_zh ? h("p", { className: "ss-section-blurb" }, currentSection.blurb_zh) : null
            ),
            tab === "status" ? h(Overview, { state: state, go: function (next) { setTab(next); } }) : renderSectionBody()
          )
        )
      );
    }

    function apply(ctx) {
      ctx.effect(function () { return ctx.locale.register(NS, { zh: { nav: "智能搜索" }, en: { nav: "Smart Search" } }); }, "smart-search-dsh: locale");
      var t = ctx.locale.bind(NS);
      ctx.effect(function () {
        return ctx.slots.inject("settings.section", function () {
          return ctx.slots.register({
            name: "settings.section",
            id: NS,
            order: 48,
            label: function () { return t("nav"); },
            locale: NS,
            inject: function () { return {}; }
          }, function () { return h(SettingsPage, null); });
        });
      }, "smart-search-dsh: settings section");
    }

    exports.name = "smart-search-dsh";
    exports.inject = ["slots", "locale"];
    exports.apply = apply;
    exports.__test = {
      errorText: errorText, previewPassed: previewPassed, previewFailureText: previewFailureText, sortProviderGroups: sortProviderGroups,
      choiceLabel: choiceLabel, helpOf: helpOf, providerDescription: providerDescription, configStatusLabel: configStatusLabel,
      apiModeLabel: apiModeLabel, cooldownEntries: cooldownEntries, formatDuration: formatDuration
    };
    return module.exports;
  }
});
