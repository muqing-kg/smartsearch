import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const clientFile = path.join(here, '../lib/client.js')
const clientCode = fs.readFileSync(clientFile, 'utf8')

function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function depsEqual(left, right) {
  return Array.isArray(left) && Array.isArray(right) && left.length === right.length
    && left.every((value, index) => Object.is(value, right[index]))
}

// The plugin's only runtime dependency is the host React. This small renderer
// runs its real hook bodies and event handlers without installing another copy.
function createReact() {
  let current = null
  const Fragment = Symbol('Fragment')
  const React = {
    Fragment,
    createElement(type, props, ...children) {
      const next = Object.assign({}, props || {})
      if (children.length === 1) next.children = children[0]
      else if (children.length > 1) next.children = children
      return { type, props: next }
    },
    useState(initial) {
      const instance = current
      const index = instance.index++
      if (!(index in instance.hooks)) {
        instance.hooks[index] = { value: typeof initial === 'function' ? initial() : initial }
      }
      const slot = instance.hooks[index]
      const update = (value) => {
        const next = typeof value === 'function' ? value(slot.value) : value
        if (!Object.is(next, slot.value)) {
          slot.value = next
          instance.dirty = true
        }
      }
      return [slot.value, update]
    },
    useRef(initial) {
      const instance = current
      const index = instance.index++
      if (!(index in instance.hooks)) instance.hooks[index] = { current: initial }
      return instance.hooks[index]
    },
    useMemo(compute, deps) {
      const instance = current
      const index = instance.index++
      let slot = instance.hooks[index]
      if (!slot || !depsEqual(slot.deps, deps)) {
        slot = instance.hooks[index] = { value: compute(), deps }
      }
      return slot.value
    },
    useEffect(effect, deps) {
      const instance = current
      const index = instance.index++
      let slot = instance.hooks[index]
      if (!slot) {
        slot = instance.hooks[index] = { deps: undefined, cleanup: null }
        instance.newEffects.push({ slot, effect, deps })
      } else if (!depsEqual(slot.deps, deps)) {
        instance.newEffects.push({ slot, effect, deps })
      }
    },
  }
  function withHooks(instance, run) {
    const previous = current
    current = instance
    instance.index = 0
    try { return run() } finally { current = previous }
  }
  return { React, withHooks }
}

function buildTree(node, React) {
  if (node === null || node === undefined || typeof node === 'boolean') return []
  if (Array.isArray(node)) return node.flatMap((item) => buildTree(item, React))
  if (typeof node === 'string' || typeof node === 'number') return [String(node)]
  const props = node.props || {}
  if (node.type === React.Fragment) return buildTree(props.children, React)
  if (typeof node.type === 'function') return buildTree(node.type(props), React)
  return [{ type: node.type, props, children: buildTree(props.children, React) }]
}

function textOf(node) {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  return (node.children || []).map(textOf).join('')
}

function walk(node, visit) {
  if (!node || typeof node === 'string') return
  if (Array.isArray(node)) {
    node.forEach((item) => walk(item, visit))
    return
  }
  visit(node)
  assert.ok(Array.isArray(node.children), `built ${String(node.type)} children must be an array, got ${typeof node.children}`)
  ;(node.children || []).forEach((item) => walk(item, visit))
}

function mountClient(sandbox, confirmResult = true) {
  const confirms = []
  const fake = createReact()
  let definition = null
  const windowObject = {
    __ModuleLoader__: { load(value) { definition = value } },
    confirm(message) {
      confirms.push(String(message))
      return typeof confirmResult === 'function' ? confirmResult(String(message)) : confirmResult
    },
  }
  vm.runInNewContext(clientCode, {
    window: windowObject,
    fetch: sandbox.fetch,
    setTimeout(callback) { queueMicrotask(callback); return 1 },
    clearTimeout() {},
  }, { filename: clientFile })
  assert.equal(definition && definition.id, '@muqing-kg/smart-search-dsh')
  const exports = definition.factory((name) => {
    assert.equal(name, 'react')
    return fake.React
  })
  let registered = null
  exports.apply({
    effect(effect) { return effect() },
    locale: { register() { return () => {} }, bind() { return (key) => key } },
    slots: {
      inject(_name, callback) { return callback() },
      register(_descriptor, render) {
        registered = render
        return () => {}
      },
    },
  })
  assert.equal(typeof registered, 'function')
  const component = registered().type
  assert.equal(typeof component, 'function')
  const instance = { hooks: [], index: 0, dirty: false, newEffects: [] }
  function renderRoot() {
    instance.newEffects = []
    const raw = fake.withHooks(instance, () => component())
    harness.tree = buildTree(raw, fake.React)
  }
  function runEffects() {
    const effects = instance.newEffects
    instance.newEffects = []
    for (const entry of effects) {
      if (entry.slot.cleanup) entry.slot.cleanup()
      const cleanup = entry.effect()
      entry.slot.cleanup = typeof cleanup === 'function' ? cleanup : null
      entry.slot.deps = entry.deps
    }
  }
  const harness = {
    exports,
    tree: [],
    confirms,
    instance,
    flush() {
      for (let round = 0; round < 30; round++) {
        if (instance.newEffects.length) runEffects()
        if (!instance.dirty) break
        instance.dirty = false
        renderRoot()
      }
    },
    mount() {
      renderRoot()
      runEffects()
      harness.flush()
      return harness
    },
    unmount() {
      for (const slot of instance.hooks) {
        if (slot && typeof slot.cleanup === 'function') slot.cleanup()
      }
    },
    nodes() {
      const found = []
      walk(harness.tree, (node) => found.push(node))
      return found
    },
    text() { return textOf(harness.tree).replace(/\s+/g, ' ').trim() },
    rawText() { return textOf(harness.tree) },
    buttons(label) {
      return harness.nodes().filter((node) => node.type === 'button' && textOf(node).trim() === label)
    },
    button(label) {
      const matches = harness.buttons(label)
      assert.equal(matches.length, 1, `expected one button named ${label}; have ${harness.buttons().map((node) => textOf(node).trim()).join(' | ')}`)
      return matches[0]
    },
    click(label) {
      const node = harness.button(label)
      assert.ok(!node.props.disabled, `button ${label} should be enabled`)
      node.props.onClick({ preventDefault() {}, currentTarget: node })
      harness.flush()
    },
    control(label) {
      const matches = harness.nodes().filter((node) => (node.type === 'input' || node.type === 'select') && node.props['aria-label'] === label)
      assert.equal(matches.length, 1, `expected one control labelled ${label}`)
      return matches[0]
    },
    change(label, value) {
      const node = harness.control(label)
      assert.ok(!node.props.disabled, `control ${label} should be enabled`)
      node.props.onChange({ target: { value, checked: value === 'true' || value === true } })
      harness.flush()
    },
  }
  return harness
}

async function settle(harness, rounds = 5) {
  for (let round = 0; round < rounds; round++) {
    await new Promise((resolve) => setImmediate(resolve))
    harness.flush()
  }
}

function fieldsFixture() {
  return [
    {
      key: 'TAVILY_ENABLED', section: 'providers', tier: 'essential', kind: 'bool', provider: 'tavily',
      label_zh: '启用服务商', label_en: 'Enable provider', help_zh: '禁用后保留配置，不再发起请求。', default: 'true',
    },
    {
      key: 'TAVILY_API_KEY', section: 'providers', tier: 'essential', kind: 'secret', provider: 'tavily',
      label_zh: 'Tavily API Key', label_en: 'Tavily API key', help_zh: '搜索和抓取都能做。', placeholder: 'tvly-...',
    },
    {
      key: 'OPENAI_COMPATIBLE_API_MODE', section: 'getting_started', tier: 'essential', kind: 'enum',
      provider: 'openai-compatible', label_zh: '接口模式', help_zh: '按服务商接口选择。', default: 'chat-completions',
      choices: ['chat-completions', 'responses'],
    },
    {
      key: 'SMART_SEARCH_JEV_SYNTHESIZE', section: 'routing', tier: 'essential', kind: 'enum',
      label_zh: '深入搜索结果汇总', help_zh: '仅影响深入搜索。', default: 'auto', choices: ['false', 'auto', 'true'],
    },
    {
      key: 'SMART_SEARCH_INTENT_ROUTER', section: 'routing', tier: 'essential', kind: 'enum',
      label_zh: '路由模式', help_zh: '选择自动或本地路由。', default: 'local', choices: ['jev', 'local'],
    },
  ]
}

function fixtureState() {
  return {
    version: '1.2.3',
    revision: 'rev-1',
    values: {
      TAVILY_ENABLED: 'true',
      OPENAI_COMPATIBLE_API_MODE: 'responses',
      SMART_SEARCH_JEV_SYNTHESIZE: 'auto',
      SMART_SEARCH_INTENT_ROUTER: 'jev',
    },
    saved_values: {
      TAVILY_ENABLED: 'true',
      OPENAI_COMPATIBLE_API_MODE: 'responses',
      SMART_SEARCH_JEV_SYNTHESIZE: 'auto',
      SMART_SEARCH_INTENT_ROUTER: 'jev',
    },
    secret_presence: { TAVILY_API_KEY: false },
    sources: {
      TAVILY_ENABLED: 'config_file',
      OPENAI_COMPATIBLE_API_MODE: 'config_file',
      SMART_SEARCH_JEV_SYNTHESIZE: 'config_file',
      SMART_SEARCH_INTENT_ROUTER: 'config_file',
    },
    resolved: {
      config_status: 'ok: Jev routing configured',
      primary_api_mode: 'responses',
      config_parameter_errors: [],
    },
    capability_status: {
      main_search: { ok: true, configured: ['openai-compatible'] },
      web_search: { ok: true, configured: ['tavily'] },
      docs_search: { ok: false, configured: [] },
      web_fetch: { ok: true, configured: ['tavily'] },
      vertical_search: { ok: false, configured: [] },
    },
    minimum_profile: { ok: true, error: '' },
    provider_health: {
      enabled: true,
      cooldown_seconds: 60,
      failure_threshold: 3,
      providers: [{
        provider: 'tavily', state: 'closed', consecutive_failures: 0, error_type: '', error: '',
        cooldown_remaining_seconds: 0, hard_failure: false, configured: true,
      }],
      cooldown_providers: [],
    },
    provider_profiles: {
      tavily: {
        capabilities: ['web_search', 'web_fetch'],
        descriptions: {
          search: { zh: '通过 Tavily 搜索网页。', en: 'English provider paragraph must not render.' },
          fetch: { zh: '通过 Tavily 抓取网页正文。', en: 'English fetch paragraph must not render.' },
        },
      },
      'openai-compatible': {
        capabilities: ['main_search'],
        descriptions: {
          search: { zh: '通过配置的 OpenAI 兼容接口检索并回答问题。', en: 'English compatible paragraph must not render.' },
        },
      },
    },
    probe_kinds: { tavily: 'live' },
    metadata: {
      fields: fieldsFixture(),
      sections: [
        { id: 'status', label_zh: '状态总览', blurb_zh: '' },
        { id: 'getting_started', label_zh: '基础配置', blurb_zh: '配置主搜索。' },
        { id: 'providers', label_zh: '服务商', blurb_zh: '配置检索渠道。' },
        { id: 'routing', label_zh: '搜索路由', blurb_zh: '配置路由方式。' },
        { id: 'reliability', label_zh: '可靠性', blurb_zh: '' },
        { id: 'diagnostics', label_zh: '诊断', blurb_zh: '' },
      ],
    },
  }
}

function requestOf(url, init = {}) {
  return {
    path: String(url).replace('/api/smart-search', ''),
    method: init.method || 'GET',
    body: init.body ? JSON.parse(init.body) : undefined,
  }
}

function loadHelpers() {
  const harness = mountClient({ fetch: async () => { throw new Error('not mounted') } })
  return harness.exports.__test
}

test('known enum settings render Chinese option labels instead of wire values', () => {
  const helpers = loadHelpers()
  assert.equal(typeof helpers.choiceLabel, 'function')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_JEV_SYNTHESIZE' }, 'false'), '关闭（仅返回证据）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_JEV_SYNTHESIZE' }, 'auto'), '自动（按需汇总）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_JEV_SYNTHESIZE' }, 'true'), '开启（始终汇总）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_INTENT_ROUTER' }, 'jev'), 'Jev 自动选路')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_INTENT_ROUTER' }, 'local'), '本地选路')
  assert.equal(helpers.choiceLabel({ key: 'OPENAI_COMPATIBLE_API_MODE' }, 'responses'), '响应接口（Responses）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_JEV_SYNTHESIS_API_MODE' }, 'chat-completions'), '对话接口（Chat Completions）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_VALIDATION_LEVEL' }, 'balanced'), '均衡')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_VALIDATION_LEVEL' }, 'strict'), '严格')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_FALLBACK_MODE' }, 'auto'), '自动切换（失败后换下一个渠道）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_MINIMUM_PROFILE' }, 'standard'), '标准（至少一个可用检索渠道）')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_LANGUAGE' }, 'auto'), '跟随系统')
  assert.equal(helpers.choiceLabel({ key: 'SMART_SEARCH_LANGUAGE' }, 'en'), '英文')
})

test('mounted enum controls use the localized labels for routing and migrated compatible settings', async () => {
  const state = fixtureState()
  const harness = mountClient({ fetch: async () => jsonResponse({ ok: true, state }) }).mount()
  await settle(harness)
  harness.click('基础配置')
  const mode = harness.control('接口模式')
  assert.equal(mode.props.value, 'responses')
  assert.deepEqual(mode.children.filter((node) => node.type === 'option').map((node) => textOf(node)),
    ['对话接口（Chat Completions）', '响应接口（Responses）'])
  harness.click('搜索路由')
  const synth = harness.control('深入搜索结果汇总')
  assert.deepEqual(synth.children.filter((node) => node.type === 'option').map((node) => textOf(node)),
    ['关闭（仅返回证据）', '自动（按需汇总）', '开启（始终汇总）'])
  const router = harness.control('路由模式')
  assert.deepEqual(router.children.filter((node) => node.type === 'option').map((node) => textOf(node)),
    ['Jev 自动选路', '本地选路'])
})

test('Chinese help never falls back to an English paragraph', () => {
  const helpers = loadHelpers()
  assert.equal(typeof helpers.helpOf, 'function')
  assert.equal(helpers.helpOf({ help_zh: '中文说明', help_en: 'English help' }), '中文说明')
  assert.equal(helpers.helpOf({ help_en: 'A whole English help paragraph.' }), '')
  assert.equal(typeof helpers.providerDescription, 'function')
  assert.equal(helpers.providerDescription({ descriptions: { search: { en: 'A whole English provider paragraph.' } } }), '')
  assert.equal(helpers.providerDescription({ descriptions: {
    search: { zh: '中文搜索说明', en: 'English search' },
    fetch: { zh: '中文抓取说明', en: 'English fetch' },
  } }), '中文搜索说明 中文抓取说明')
})

test('mounted provider card omits English-only help and provider descriptions', async () => {
  const state = fixtureState()
  state.metadata.fields[1].help_en = 'A whole English field help paragraph.'
  delete state.metadata.fields[1].help_zh
  state.provider_profiles.tavily.descriptions = {
    search: { en: 'A whole English provider paragraph.' },
  }
  const harness = mountClient({ fetch: async () => jsonResponse({ ok: true, state }) }).mount()
  await settle(harness)
  harness.click('服务商')
  const rendered = harness.text()
  assert.ok(!rendered.includes('A whole English field help paragraph.'))
  assert.ok(!rendered.includes('A whole English provider paragraph.'))
})

test('overview and diagnostics explain cooling duration, reason and provide targeted recovery', async () => {
  let state = fixtureState()
  state.provider_health.providers = [{
    provider: 'tavily', state: 'cooldown', consecutive_failures: 3, error_type: 'rate_limited',
    error: 'HTTP 429 请求过于频繁', cooldown_remaining_seconds: 125.2, hard_failure: false, configured: true,
  }]
  state.provider_health.cooldown_providers = ['tavily']
  const calls = []
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    calls.push(call)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/provider/reset') {
      assert.deepEqual(call.body, { providers: ['tavily'] })
      state = fixtureState()
      return jsonResponse({ ok: true, cleared: ['tavily'], known_providers: ['tavily'] })
    }
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  assert.ok(harness.text().includes('1 个在冷却'))
  assert.ok(harness.text().includes('还有 2 分 6 秒'), 'overview should show the remaining cooldown')
  harness.click('诊断')
  let rendered = harness.text()
  assert.ok(rendered.includes('HTTP 429 请求过于频繁'))
  assert.ok(rendered.includes('连续失败 3 次'))
  harness.click('解除冷却')
  await settle(harness)
  rendered = harness.text()
  assert.ok(rendered.includes('已解除 Tavily 的冷却状态。'))
  assert.ok(!rendered.includes('连续失败 3 次'))
  assert.ok(calls.some((call) => call.path === '/provider/reset' && call.body.providers.length === 1))
})

test('a running connection test has a visible cancel control and can be retried', async () => {
  const state = fixtureState()
  const calls = []
  const firstRun = deferred()
  let started = 0
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    calls.push(call)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/provider/test') {
      started += 1
      return jsonResponse({ ok: true, run_id: `run-${started}` })
    }
    if (call.path === '/run?id=run-1') return firstRun.promise
    if (call.path === '/run?id=run-2') {
      return jsonResponse({ ok: true, run_id: 'run-2', status: 'finished', result: {
        ok: true, provider: 'tavily', status: 'ok', message: 'Tavily API 可用', response_time_ms: 42, probe: 'live',
      } })
    }
    if (call.path === '/provider/cancel') return jsonResponse({ ok: true, run_id: call.body.runId, status: 'cancelling' })
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.click('测试连接')
  await settle(harness, 8)
  assert.ok(harness.text().includes('正在连接服务商，请稍候…'))
  const cancel = harness.button('取消测试')
  assert.ok(!cancel.props.disabled)
  harness.click('取消测试')
  await settle(harness, 8)
  assert.ok(calls.some((call) => call.path === '/provider/cancel' && call.body.runId === 'run-1'))
  assert.ok(harness.text().includes('本次测试已取消'), 'cancellation should be visible')
  firstRun.resolve(jsonResponse({ ok: true, run_id: 'run-1', status: 'finished', result: {
    ok: true, message: '旧测试结果不应出现', response_time_ms: 50,
  } }))
  await settle(harness, 8)
  assert.ok(!harness.text().includes('旧测试结果不应出现'))
  assert.equal(harness.buttons('测试连接').length, 1)
  assert.ok(!harness.button('测试连接').props.disabled)
  harness.click('测试连接')
  await settle(harness, 8)
  assert.ok(harness.text().includes('Tavily API 可用'))
  assert.ok(harness.text().includes('42 ms'))
})

test('a failed run shows its error detail when the result has no message field', async () => {
  const state = fixtureState()
  let started = 0
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/provider/test') {
      started += 1
      return jsonResponse({ ok: true, run_id: `run-${started}` })
    }
    if (call.path === '/run?id=run-1') {
      return jsonResponse({ ok: true, run_id: 'run-1', status: 'failed', result: {
        ok: false, error_type: 'runtime_error', error: '任务进程中断或响应无效。',
      } })
    }
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.click('测试连接')
  await settle(harness, 8)
  assert.ok(harness.text().includes('任务进程中断或响应无效。'))
  assert.ok(harness.nodes().some((node) => String(node.props.className || '').includes('ss-test-err')
    && textOf(node).includes('任务进程中断或响应无效。')))
})

test('a presence-only probe is shown as unverified rather than a connection failure', async () => {
  const state = fixtureState()
  state.probe_kinds.tavily = 'presence'
  let started = 0
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/provider/test') {
      started += 1
      return jsonResponse({ ok: true, run_id: `run-${started}` })
    }
    if (call.path === '/run?id=run-1') {
      return jsonResponse({ ok: true, run_id: 'run-1', status: 'finished', result: {
        ok: false, provider: 'tavily', status: 'configured', probe: 'presence',
        message: '密钥已配置（未发起真实请求验证）', error: '密钥已配置（未发起真实请求验证）', response_time_ms: 0.4,
      } })
    }
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.click('测试连接')
  await settle(harness, 8)
  const warning = harness.nodes().find((node) => String(node.props.className || '').includes('ss-test-warn')
    && textOf(node).includes('未发起真实请求验证'))
  assert.ok(warning, 'presence-only result should be neutral warning')
  assert.ok(textOf(warning).startsWith('! '))
  assert.ok(!textOf(warning).includes('✕'))
  assert.ok(!harness.nodes().some((node) => String(node.props.className || '').includes('ss-test-err')))
  assert.ok(!textOf(warning).includes(' ms'))
})

test('saving cancels an in-flight paid test, reports cancellation and ignores its late completion', async () => {
  let state = fixtureState()
  const calls = []
  const runResult = deferred()
  const applyResult = deferred()
  let pollStarted = false
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    calls.push(call)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/provider/test') return jsonResponse({ ok: true, run_id: 'run-1' })
    if (call.path === '/run?id=run-1') {
      pollStarted = true
      return runResult.promise
    }
    if (call.path === '/provider/cancel') return jsonResponse({ ok: true, run_id: call.body.runId, status: 'cancelling' })
    if (call.path === '/config/apply') return applyResult.promise
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.change('Tavily API Key', 'sk-draft-value')
  harness.click('测试连接')
  await settle(harness, 8)
  assert.ok(pollStarted)
  assert.ok(harness.text().includes('正在测试…'))
  harness.click('保存配置')
  await settle(harness, 3)
  assert.ok(calls.some((call) => call.path === '/provider/cancel' && call.body.runId === 'run-1'))
  assert.ok(harness.text().includes('本次测试已取消'))
  runResult.resolve(jsonResponse({ ok: true, run_id: 'run-1', status: 'finished', result: {
    ok: true, status: 'ok', message: '迟到测试不应显示', response_time_ms: 10,
  } }))
  await settle(harness, 6)
  assert.ok(!harness.text().includes('迟到测试不应显示'))
  assert.ok(!harness.text().includes('正在测试…'))
  state = fixtureState()
  state.revision = 'rev-2'
  state.secret_presence.TAVILY_API_KEY = true
  applyResult.resolve(jsonResponse({ ok: true, revision: 'rev-2' }))
  await settle(harness, 8)
  const apply = calls.find((call) => call.path === '/config/apply')
  assert.equal(apply.body.revision, 'rev-1')
  assert.equal(apply.body.set.TAVILY_API_KEY, 'sk-draft-value')
  const rendered = harness.text()
  assert.ok(rendered.includes('配置已保存'))
  assert.ok(!rendered.includes('项未保存'))
})

test('preview responses from an older draft are ignored and passing copy names only the check performed', async () => {
  const state = fixtureState()
  const previews = []
  const calls = []
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    calls.push(call)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/config/preview') {
      const gate = deferred()
      previews.push(gate)
      return gate.promise
    }
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.change('Tavily API Key', 'sk-first')
  harness.click('检查配置')
  assert.equal(previews.length, 1)
  assert.equal(calls.filter((call) => call.path === '/config/preview')[0].body.set.TAVILY_API_KEY, 'sk-first')
  harness.change('Tavily API Key', 'sk-second')
  previews[0].resolve(jsonResponse({ ok: true, minimum_profile_ok: true, missing: [], capability_status: state.capability_status }))
  await settle(harness, 6)
  assert.ok(!harness.text().includes('检查通过'), 'stale preview must not be shown after draft changed')
  harness.click('检查配置')
  assert.equal(previews.length, 2)
  assert.equal(calls.filter((call) => call.path === '/config/preview')[1].body.set.TAVILY_API_KEY, 'sk-second')
  previews[1].resolve(jsonResponse({ ok: true, minimum_profile_ok: true, missing: [], capability_status: state.capability_status }))
  await settle(harness, 6)
  const rendered = harness.text()
  assert.ok(rendered.includes('最低可用配置检查通过'))
  assert.ok(rendered.includes('不验证'))
  assert.ok(!rendered.includes('保存后配置可用'))
})

test('reset controls are disabled during save and cannot queue a reset behind the submitted draft', async () => {
  let state = fixtureState()
  const calls = []
  const applyResult = deferred()
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    calls.push(call)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/config/apply') return applyResult.promise
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('基础配置')
  harness.change('接口模式', 'chat-completions')
  const reset = harness.button('恢复默认')
  assert.ok(!reset.props.disabled)
  harness.click('保存配置')
  const savingReset = harness.button('恢复默认')
  assert.equal(savingReset.props.disabled, true, 'reset button must be disabled while save is in flight')
  assert.equal(harness.control('接口模式').props.disabled, true)
  // Even a synthetic activation that ignores the disabled attribute must be a no-op.
  savingReset.props.onClick({ preventDefault() {}, currentTarget: savingReset })
  harness.flush()
  state = fixtureState()
  state.revision = 'rev-2'
  state.values.OPENAI_COMPATIBLE_API_MODE = 'chat-completions'
  state.saved_values.OPENAI_COMPATIBLE_API_MODE = 'chat-completions'
  applyResult.resolve(jsonResponse({ ok: true, revision: 'rev-2' }))
  await settle(harness, 8)
  assert.equal(calls.find((call) => call.path === '/config/apply').body.set.OPENAI_COMPATIBLE_API_MODE, 'chat-completions')
  const rendered = harness.text()
  assert.ok(rendered.includes('配置已保存'))
  assert.ok(!rendered.includes('项未保存'), 'no reset should remain queued after save')
  assert.equal(harness.buttons('保存后恢复默认').length, 0)
  assert.equal(harness.button('保存配置').props.disabled, true)
})

test('a save conflict keeps drafts and does not tell the user to discard them by refreshing', async () => {
  const state = fixtureState()
  const fetchImpl = async (url, init) => {
    const call = requestOf(url, init)
    if (call.path === '/state') return jsonResponse({ ok: true, state })
    if (call.path === '/config/apply') {
      return jsonResponse({ ok: false, error_type: 'config_conflict', error: '配置已被其他窗口修改。' })
    }
    throw new Error(`unexpected ${call.method} ${call.path}`)
  }
  const harness = mountClient({ fetch: fetchImpl }).mount()
  await settle(harness)
  harness.click('服务商')
  harness.change('Tavily API Key', 'sk-keep-me')
  harness.click('保存配置')
  await settle(harness, 8)
  const rendered = harness.text()
  assert.ok(rendered.includes('当前草稿仍保留'))
  assert.ok(!rendered.includes('请先刷新页面再重新修改'))
  assert.ok(rendered.includes('刷新会丢弃草稿'))
  assert.ok(rendered.includes('项未保存'))
})
