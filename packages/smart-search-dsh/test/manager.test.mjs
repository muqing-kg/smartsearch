import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { BUNDLED_EXECUTABLE } from '../src/config.js'
import { DesktopManager, sanitizeApplyResult, sanitizeState, scrubPrivate } from '../src/manager.js'
import { createManagerHandler } from '../src/web.js'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const expectedRuntimeVersion = fs.readFileSync(path.join(packageRoot, '..', '..', 'pyproject.toml'), 'utf8')
  .match(/^version = "([^"]+)"/m)?.[1]
assert.ok(expectedRuntimeVersion, 'repository pyproject must declare the runtime version')

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'smart-search-manager-'))
}

async function listen(handler) {
  const server = http.createServer(handler)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}

async function closeServer(server) {
  await new Promise((resolve) => server.close(resolve))
}

test('sanitizes state to management fields without leaking the engine shell inventory', () => {
  const cleaned = sanitizeState({
    revision: 'r1',
    values: { TEXT: 'ok' },
    commands: [{ id: 'search' }],
    skills: ['smart-search-cli'],
    activity: ['private'],
    generation: 12,
  }, '0.1.34')
  assert.deepEqual(cleaned, {
    version: '0.1.34',
    revision: 'r1',
    values: { TEXT: 'ok' },
  })
})

test('scrubs runtime paths from activity entries and error details', () => {
  const cleaned = scrubPrivate({
    runs: [{ run_id: 'run-1', status: 'completed', config_dir: 'C:/private/profile' }],
    errors: [{ config_dir: 'C:/private/other', error: 'unreadable' }],
  })

  assert.deepEqual(cleaned, {
    runs: [{ run_id: 'run-1', status: 'completed' }],
    errors: [{ error: 'unreadable' }],
  })
})

test('redacts secret fragments, secret defaults and runtime paths before state reaches the browser', () => {
  const secret = 'sk-test-fragment-1234567890'
  const cleaned = sanitizeState({
    revision: 'r1',
    values: { EXA_API_KEY: secret.slice(0, 4) + '...' + secret.slice(-4), SMART_SEARCH_LOG_LEVEL: 'INFO' },
    saved_values: { EXA_API_KEY: secret, SAFE_VALUE: 'visible' },
    secret_presence: { EXA_API_KEY: true },
    resolved: { config_status: 'ok', resolved_log_dir: 'C:\\Users\\local_path_marker_7f3a\\logs' },
    provider_health: { store_path: 'C:\\Users\\local_path_marker_7f3a\\health.json', cooldown_providers: [] },
    metadata: {
      fields: [
        { key: 'EXA_API_KEY', kind: 'secret', default: secret },
        { key: 'SMART_SEARCH_LOG_LEVEL', kind: 'enum', default: 'INFO' },
      ],
    },
    config_path: 'C:\\Users\\local_path_marker_7f3a\\config.json',
  }, '0.1.34')
  const serialized = JSON.stringify(cleaned)
  assert.equal(cleaned.values.EXA_API_KEY, undefined)
  assert.equal(cleaned.saved_values.EXA_API_KEY, undefined)
  assert.equal(cleaned.values.SMART_SEARCH_LOG_LEVEL, 'INFO')
  assert.equal(cleaned.saved_values.SAFE_VALUE, 'visible')
  assert.equal(cleaned.secret_presence.EXA_API_KEY, true)
  assert.equal(cleaned.metadata.fields[0].default, '')
  assert.equal(cleaned.metadata.fields[1].default, 'INFO')
  assert.equal(Object.hasOwn(cleaned, 'config_path'), false)
  assert.equal(serialized.includes(secret.slice(0, 4) + '...'), false)
  assert.equal(serialized.includes(secret.slice(-4)), false)
  assert.equal(serialized.includes('local_path_marker_7f3a'), false)
})

test('config apply returns only an outcome and revision, never the engine status or config values', () => {
  const sentinel = 'secret-output-sentinel'
  const result = sanitizeApplyResult({
    ok: true,
    saved: { EXA_API_KEY: sentinel },
    config_file: 'C:\\private\\config.json',
    status: { revision: 'r2', values: { EXA_API_KEY: sentinel } },
  })
  assert.deepEqual(result, { ok: true, revision: 'r2' })
  assert.equal(JSON.stringify(result).includes(sentinel), false)
  assert.deepEqual(sanitizeApplyResult({ ok: false, error_type: 'config_invalid', error: 'bad', errors: [{ key: 'K', error: 'x' }], status: { values: { K: sentinel } } }), {
    ok: false, error_type: 'config_invalid', error: 'bad', errors: [{ key: 'K', error: 'x' }],
  })
})

test('an unresponsive bundled runtime is terminated on timeout instead of surviving as an orphan', async (t) => {
  const dir = tempDir()
  const fixture = path.join(dir, 'hanging-runtime.cjs')
  fs.writeFileSync(fixture, 'process.stdin.resume()\n')
  const manager = new DesktopManager({
    executable: process.execPath,
    executableArgs: [fixture],
    configDir: dir,
    requestTimeoutMs: 150,
  })
  t.after(async () => {
    await manager.close()
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })
  const pending = manager.request('get_state')
  while (!manager.child) await new Promise((resolve) => setTimeout(resolve, 10))
  const pid = manager.child.pid
  await assert.rejects(pending, (error) => error.code === 'ENGINE_TIMEOUT')
  assert.equal(manager.child, null)
  assert.equal(manager.ready, null)
  const deadline = Date.now() + 3_000
  let alive = true
  while (alive && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50))
    try {
      process.kill(pid, 0)
    } catch {
      alive = false
    }
  }
  assert.throws(() => process.kill(pid, 0))
})

test('close is bounded when a runtime answers initialization but ignores shutdown', async (t) => {
  const dir = tempDir()
  const fixture = path.join(dir, 'ignores-shutdown.cjs')
  fs.writeFileSync(fixture, [
    'let buffer = ""',
    'process.stdin.setEncoding("utf8")',
    'process.stdin.on("data", (chunk) => {',
    '  buffer += chunk',
    '  for (const line of buffer.split("\\n")) {',
    '    try {',
    '      const request = JSON.parse(line)',
    '      if (request.method === "initialize") process.stdout.write(JSON.stringify({ id: request.id, result: { version: "test" } }) + "\\n")',
    '    } catch {}',
    '  }',
    '  buffer = ""',
    '})',
    'setInterval(() => {}, 1000)',
  ].join('\n'))
  const manager = new DesktopManager({
    executable: process.execPath,
    executableArgs: [fixture],
    configDir: dir,
    requestTimeoutMs: 5_000,
    shutdownTimeoutMs: 100,
  })
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }))
  await manager.ensure()
  const pid = manager.child.pid
  const startedAt = Date.now()
  await manager.close()
  assert.ok(Date.now() - startedAt < 1_500, 'close must not inherit the 45-second RPC budget')
  assert.equal(manager.child, null)
  await new Promise((resolve) => setTimeout(resolve, 150))
  assert.throws(() => process.kill(pid, 0))
})

test('non-object protocol lines do not crash the host or block initialization', async (t) => {
  const dir = tempDir()
  const fixture = path.join(dir, 'non-object-output.cjs')
  fs.writeFileSync(fixture, [
    'let buffer = ""',
    'process.stdout.write("null\\n[]\\n123\\n\\"text\\"\\ntrue\\n{bad json\\n")',
    'process.stdin.setEncoding("utf8")',
    'process.stdin.on("data", (chunk) => {',
    '  buffer += chunk',
    '  for (const line of buffer.split("\\n")) {',
    '    try {',
    '      const request = JSON.parse(line)',
    '      if (request.method === "initialize") process.stdout.write(JSON.stringify({ id: request.id, result: { version: "test" } }) + "\\n")',
    '      if (request.method === "shutdown") process.exit(0)',
    '    } catch {}',
    '  }',
    '  buffer = ""',
    '})',
  ].join('\n'))
  const manager = new DesktopManager({
    executable: process.execPath,
    executableArgs: [fixture],
    configDir: dir,
    requestTimeoutMs: 5_000,
    shutdownTimeoutMs: 100,
  })
  t.after(async () => {
    await manager.close()
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })
  assert.deepEqual(await manager.ensure(), { version: 'test' })
})

test('bundled runtime manages metadata, preview, save, revision and health reset through same-origin HTTP', async (t) => {
  const configDir = tempDir()
  const manager = new DesktopManager({ executable: BUNDLED_EXECUTABLE, configDir })
  const { server, url } = await listen(createManagerHandler(manager))
  t.after(async () => {
    await manager.close()
    await closeServer(server)
    fs.rmSync(configDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })

  const initialResponse = await fetch(`${url}/api/smart-search/state`)
  assert.equal(initialResponse.status, 200)
  const initial = await initialResponse.json()
  assert.equal(initial.ok, true)
  const state = initial.state
  assert.equal(state.version, expectedRuntimeVersion)
  assert.ok(state.metadata.fields.length >= 100)
  assert.equal(state.metadata.fields.find((field) => field.key === 'OPENAI_COMPATIBLE_API_KEY').kind, 'secret')
  assert.equal(state.metadata.fields.some((field) => field.key.startsWith('XAI_')), false)
  assert.ok(state.provider_profiles['openai-compatible'])
  assert.equal(state.provider_profiles['xai-responses'], undefined)
  assert.equal(Object.hasOwn(state, 'commands'), false)
  assert.equal(Object.hasOwn(state, 'activity'), false)
  assert.equal(Object.hasOwn(state, 'config_dir'), false)

  const previewResponse = await fetch(`${url}/api/smart-search/config/preview`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ set: { SMART_SEARCH_LOG_LEVEL: 'DEBUG' }, unset: [] }),
  })
  assert.equal(previewResponse.status, 200)
  const preview = await previewResponse.json()
  assert.equal(preview.ok, true)
  assert.ok(preview.capability_status)

  const saveResponse = await fetch(`${url}/api/smart-search/config/apply`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      revision: state.revision,
      set: { SMART_SEARCH_LOG_LEVEL: 'DEBUG', EXA_API_KEY: 'sk-test-fragment-1234567890' },
      unset: [],
    }),
  })
  assert.equal(saveResponse.status, 200)
  const saved = await saveResponse.json()
  assert.equal(saved.ok, true, JSON.stringify(saved))
  assert.equal(typeof saved.revision, 'string')
  assert.notEqual(saved.revision, state.revision)
  assert.deepEqual(Object.keys(saved).sort(), ['ok', 'revision'])

  const refreshed = await (await fetch(`${url}/api/smart-search/state`)).json()
  const serializedState = JSON.stringify(refreshed.state)
  assert.equal(refreshed.state.values.EXA_API_KEY, undefined)
  assert.equal(refreshed.state.saved_values.EXA_API_KEY, undefined)
  assert.equal(refreshed.state.secret_presence.EXA_API_KEY, true)
  assert.equal(refreshed.state.metadata.fields.find((field) => field.key === 'EXA_API_KEY').default, '')
  assert.equal(serializedState.includes('1234567890'), false)
  assert.equal(serializedState.includes('sk-t'), false)

  const staleResponse = await fetch(`${url}/api/smart-search/config/apply`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision: state.revision, set: { SMART_SEARCH_LOG_LEVEL: 'INFO' }, unset: [] }),
  })
  const stale = await staleResponse.json()
  assert.equal(stale.ok, false, 'stale revision must be rejected without overwriting newer configuration')

  const resetResponse = await fetch(`${url}/api/smart-search/provider/reset`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ providers: null }),
  })
  assert.equal(resetResponse.status, 200)
  assert.equal((await resetResponse.json()).ok, true)

  const forbidden = await fetch(`${url}/api/smart-search/config/apply`, {
    method: 'POST',
    headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision: saved.revision, set: {}, unset: [] }),
  })
  assert.equal(forbidden.status, 403)

  const missingOrigin = await fetch(`${url}/api/smart-search/config/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision: saved.revision, set: {}, unset: [] }),
  })
  assert.equal(missingOrigin.status, 200)

  const wrongType = await fetch(`${url}/api/smart-search/config/apply`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'text/plain' },
    body: '{}',
  })
  assert.equal(wrongType.status, 415)

  const invalid = await fetch(`${url}/api/smart-search/provider/test`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'not a provider' }),
  })
  assert.equal(invalid.status, 400)

  const invalidOption = await fetch(`${url}/api/smart-search/provider/test`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'exa', overrides: { NOT_A_REAL_OPTION: 'x' } }),
  })
  assert.equal(invalidOption.status, 400)
  assert.equal((await invalidOption.json()).error_type, 'parameter_error')

  const jevStartResponse = await fetch(`${url}/api/smart-search/provider/test`, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'jev' }),
  })
  assert.equal(jevStartResponse.status, 200)
  const jevStart = await jevStartResponse.json()
  assert.equal(jevStart.ok, true)
  assert.match(jevStart.run_id, /^[A-Za-z0-9_.:-]+$/)
  let jevRun
  for (let attempt = 0; attempt < 100; attempt++) {
    jevRun = await (await fetch(`${url}/api/smart-search/run?id=${encodeURIComponent(jevStart.run_id)}`)).json()
    if (jevRun.status !== 'running' && jevRun.status !== 'cancelling') break
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.equal(jevRun.status, 'failed')
  assert.equal(jevRun.result.ok, false)
  assert.equal(jevRun.result.provider, 'jev')
  assert.equal(jevRun.result.status, 'not_configured')
  assert.equal(jevRun.result.probe, 'live')
})

test('client bundle registers its Chinese settings section and API surface', async () => {
  const source = fs.readFileSync(path.join(packageRoot, 'lib', 'client.js'), 'utf8')
  const vm = await import('node:vm')
  const React = {
    createElement() {}, useState() { return [null, () => {}] }, useEffect() {}, useRef() { return {} }, useMemo(fn) { return fn() },
  }
  let loaded
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load(entry) { loaded = entry.factory((name) => {
      if (name === 'react') return React
      throw new Error(`unexpected module ${name}`)
    }) } } },
    setTimeout, clearTimeout, console,
  })
  assert.equal(loaded.name, 'smart-search-dsh')
  assert.deepEqual(Array.from(loaded.inject), ['slots', 'locale'])
  let locale
  let slot
  loaded.apply({ effect(fn) { fn() }, locale: { register(name, values) { locale = { name, values } }, bind() { return () => '智能搜索' } }, slots: { inject(name, fn) { fn() }, register(meta, render) { slot = { meta, render } } } })
  assert.equal(locale.name, 'smart-search-dsh')
  assert.equal(locale.values.zh.nav, '智能搜索')
  assert.equal(slot.meta.name, 'settings.section')
  assert.equal(slot.meta.label(), '智能搜索')
  assert.ok(source.includes('/api/smart-search'))
  assert.equal(loaded.__test.errorText({ ok: false, errors: [{ key: 'EXA_API_KEY', error: '不能为空' }] }), 'EXA_API_KEY：不能为空')
  assert.equal(loaded.__test.errorText({ ok: false, error: '保存失败', errors: [{ key: 'A', error: '错误一' }, { key: 'B', error: '错误二' }] }), '保存失败（A：错误一；B：错误二）')
  assert.equal(loaded.__test.errorText({ ok: false, errors: { A: ['原因一', { message: '原因二' }] } }), 'A：原因一；A：原因二')
  assert.equal(loaded.__test.errorText({ ok: false }), '未知错误。')
  assert.equal(loaded.__test.previewPassed({ ok: true, minimum_profile_ok: true, missing: [] }), true)
  assert.equal(loaded.__test.previewPassed({ ok: true, minimum_profile_ok: false, missing: ['retrieval'] }), false)
  assert.equal(loaded.__test.previewPassed({ ok: true, missing: ['retrieval'] }), false)
  assert.equal(loaded.__test.previewPassed({ ok: false }), false)
  assert.equal(loaded.__test.previewFailureText({ ok: true, minimum_profile_ok: false, missing: ['retrieval'] }), '当前配置尚不满足最低可用条件。 仍缺少：检索渠道')
  assert.equal(loaded.__test.previewFailureText({ ok: true, minimum_profile_ok: false, error: '缺少检索能力', missing: [] }), '缺少检索能力')
  assert.ok(source.includes('profile.capabilities || profile.capability'))
  assert.ok(source.includes('role: "status", "aria-live": "polite"'))
  assert.ok(source.includes('id: "ss-tab-" + item.id'))
  assert.ok(source.includes('id: "ss-panel-" + tab, role: "tabpanel"'))
  const providerGroup = (name, value) => ({
    name,
    fields: [{ key: `${name}_ENABLED`, kind: 'bool', provider_toggle: true, default: value === undefined ? 'true' : String(value) }],
  })
  const groups = [
    providerGroup('disabled_saved', 'False'),
    providerGroup('enabled_default'),
    providerGroup('disabled_explicit', 'false'),
    providerGroup('enabled_draft'),
    providerGroup('disabled_draft'),
    providerGroup('enabled_reset'),
  ]
  const sorted = loaded.__test.sortProviderGroups(
    groups,
    { values: { disabled_saved_ENABLED: 'False', disabled_explicit_ENABLED: 'false', enabled_reset_ENABLED: 'False' } },
    { enabled_draft_ENABLED: 'true', disabled_draft_ENABLED: 'false' },
    { enabled_reset_ENABLED: true },
  )
  assert.deepEqual(Array.from(sorted, group => group.name), [
    'enabled_default', 'enabled_draft', 'enabled_reset',
    'disabled_saved', 'disabled_explicit', 'disabled_draft',
  ])
  const allEnabled = groups.map(group => providerGroup(group.name))
  const unchanged = loaded.__test.sortProviderGroups(allEnabled, { values: {} }, {}, {})
  assert.deepEqual(Array.from(unchanged, group => group.name), allEnabled.map(group => group.name))
  assert.ok(source.includes('/provider/cancel'))
  assert.ok(source.includes('generation !== testSeqRef.current'))
  assert.ok(source.includes('disabled: props.disabled || props.anyTesting || testing'))
  assert.ok(source.includes('jev: "JEV 决策模型"'))
  assert.ok(source.includes('if (tab === "routing")'))
  assert.ok(source.includes('testState: tests.jev'))
  assert.equal(source.includes('ss-footer'), false)
  assert.ok(source.includes('.ss-hero-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap;'))
  const heroActionsAt = source.indexOf('className: "ss-hero-actions"')
  const tabsAt = source.indexOf('className: "ss-tabs"')
  assert.ok(heroActionsAt > 0 && heroActionsAt < tabsAt)
  assert.ok(source.indexOf('onClick: discard', heroActionsAt) > heroActionsAt && source.indexOf('onClick: discard', heroActionsAt) < tabsAt)
  assert.ok(source.indexOf('onClick: previewConfig', heroActionsAt) > heroActionsAt && source.indexOf('onClick: previewConfig', heroActionsAt) < tabsAt)
  assert.ok(source.indexOf('onClick: saveConfig', heroActionsAt) > heroActionsAt && source.indexOf('onClick: saveConfig', heroActionsAt) < tabsAt)
})
