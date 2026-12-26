import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { normalizeConfig, resolveConfigDir } from '../src/config.js'
import { runSmartSearchCli, terminateChild } from '../src/runner.js'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mockSmartSearch = path.join(packageRoot, 'scripts', 'mock-smart-search.mjs')
const mockSmartSearchCmd = path.join(packageRoot, 'test', 'mock-cmd-only.cmd')
const mockSmartSearchPowerShell = path.join(packageRoot, 'test', 'mock-smart-search.ps1')

function mockConfig(overrides = {}) {
  return normalizeConfig({
    executable: process.execPath,
    executableArgs: [mockSmartSearch],
    timeoutMs: 3_000,
    maxOutputBytes: 65_536,
    ...overrides,
  })
}

test('runs the public Smart Search JSON command with a bounded search timeout', async () => {
  const result = await runSmartSearchCli({
    command: 'search',
    input: 'focused query',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'search')
  assert.deepEqual(result.result, {
    ok: true,
    command: 'search',
    input: 'focused query',
    args: ['--timeout', '2.7', '--format', 'json'],
  })
})

test('uses the fetch public CLI shape without exposing a configurable shell', async () => {
  const result = await runSmartSearchCli({
    command: 'fetch',
    input: 'https://example.com/',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.result.args, ['--format', 'json'])
})

test('runs the route command without calling providers', async () => {
  const result = await runSmartSearchCli({
    command: 'route',
    input: 'React useEffect docs',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'route')
  assert.equal(result.result.input, 'React useEffect docs')
  assert.deepEqual(result.result.args, ['--format', 'json'])
})

test('runs the deep command with --budget extra args', async () => {
  const result = await runSmartSearchCli({
    command: 'deep',
    input: 'bitcoin market',
    config: mockConfig(),
    extraArgs: ['--budget', 'standard'],
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'deep')
  assert.deepEqual(result.result.args, ['--budget', 'standard', '--format', 'json'])
})

test('runs the research command with --budget extra args', async () => {
  const result = await runSmartSearchCli({
    command: 'research',
    input: 'AI news',
    config: mockConfig(),
    extraArgs: ['--budget', 'deep'],
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'research')
  assert.deepEqual(result.result.args, ['--timeout', '2.7', '--compact', '--budget', 'deep', '--format', 'json'])
})

test('keeps an explicit research timeout instead of adding the configured budget', async () => {
  const result = await runSmartSearchCli({
    command: 'research',
    input: 'AI news',
    config: mockConfig(),
    extraArgs: ['--timeout', '120', '--budget', 'quick'],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.result.args, ['--compact', '--timeout', '120', '--budget', 'quick', '--format', 'json'])
})

test('runs the map command with a valid URL', async () => {
  const result = await runSmartSearchCli({
    command: 'map',
    input: 'https://example.com/docs',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'map')
  assert.equal(result.result.input, 'https://example.com/docs')
})

test('runs the doctor command without positional input', async () => {
  const result = await runSmartSearchCli({
    command: 'doctor',
    input: '',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'doctor')
  assert.equal(result.result.input, '')
  assert.deepEqual(result.result.args, ['--format', 'json'])
})

test('runs the exa-search command', async () => {
  const result = await runSmartSearchCli({
    command: 'exa-search',
    input: 'OpenAI Responses API',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'exa-search')
})

test('runs the zhipu-search command', async () => {
  const result = await runSmartSearchCli({
    command: 'zhipu-search',
    input: '中国AI政策',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'zhipu-search')
  assert.equal(result.result.input, '中国AI政策')
})

test('runs the context7-docs command', async () => {
  const result = await runSmartSearchCli({
    command: 'context7-docs',
    input: '/facebook/react',
    extraArgs: ['React hooks'],
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.command, 'context7-docs')
})

test('runs a Windows PowerShell npm shim without treating model input as shell syntax', async (context) => {
  if (process.platform !== 'win32') {
    context.skip('Windows-only PowerShell shim coverage')
    return
  }

  const query = 'literal & | < > ( ) ^ %PATH% !value!'
  const result = await runSmartSearchCli({
    command: 'search',
    input: query,
    config: normalizeConfig({
      executable: mockSmartSearchPowerShell,
      executableArgs: [],
      timeoutMs: 3_000,
      maxOutputBytes: 65_536,
    }),
  })

  assert.equal(result.ok, true)
  assert.equal(result.result.input, query)
})

test('rejects command-processor metacharacters when only a cmd shim is available', async (context) => {
  if (process.platform !== 'win32') {
    context.skip('Windows-only cmd shim coverage')
    return
  }

  const result = await runSmartSearchCli({
    command: 'search',
    input: 'unsafe & query',
    config: normalizeConfig({
      executable: mockSmartSearchCmd,
      executableArgs: [],
      timeoutMs: 3_000,
      maxOutputBytes: 65_536,
    }),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_UNSUPPORTED_INPUT')
})

test('rejects ordinary input through a cmd-only shim', async (context) => {
  if (process.platform !== 'win32') {
    context.skip('Windows-only cmd shim coverage')
    return
  }

  const result = await runSmartSearchCli({
    command: 'search',
    input: 'safe cmd query',
    config: normalizeConfig({
      executable: mockSmartSearchCmd,
      executableArgs: [],
      timeoutMs: 3_000,
      maxOutputBytes: 65_536,
    }),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_UNSUPPORTED_INPUT')
})

test('preserves a public JSON CLI failure in a structured error envelope', async () => {
  const result = await runSmartSearchCli({
    command: 'search',
    input: '__cli_error__',
    config: mockConfig(),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_CLI_ERROR')
  assert.equal(result.error.details.exitCode, 2)
  assert.equal(result.error.details.smartSearchErrorType, 'config_error')
  assert.deepEqual(result.result, { ok: false, error_type: 'config_error', error: 'mock CLI failure' })
})

test('reports malformed JSON without forwarding raw process output', async () => {
  const result = await runSmartSearchCli({
    command: 'fetch',
    input: '__invalid_json__',
    config: mockConfig(),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_INVALID_JSON')
  assert.equal(Object.hasOwn(result.error.details, 'stderr'), false)
})

test('counts but never forwards child stderr into the structured result', async () => {
  const result = await runSmartSearchCli({
    command: 'fetch',
    input: '__stderr__',
    config: mockConfig(),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_INVALID_JSON')
  assert.ok(result.error.details.stderrBytes > 0)
  assert.equal(Object.hasOwn(result.error.details, 'stderr'), false)
  assert.doesNotMatch(JSON.stringify(result), /untrusted-stderr-payload/)
})

test('terminates a mock command that exceeds the bundle output cap', async () => {
  const result = await runSmartSearchCli({
    command: 'search',
    input: '__large_output__',
    config: mockConfig({ maxOutputBytes: 4_096 }),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_OUTPUT_TOO_LARGE')
  assert.equal(result.error.details.maxOutputBytes, 4_096)
})

test('reuses one termination attempt when a running child triggers more than one limit', () => {
  const fakeChild = {
    pid: 2_147_483_647,
    exitCode: null,
    signalCode: null,
    kill() {},
  }
  const stop = terminateChild(fakeChild)
  try {
    assert.equal(terminateChild(fakeChild), stop)
  } finally {
    stop()
  }
})

test('terminates a mock command at the configured tool budget', async () => {
  const result = await runSmartSearchCli({
    command: 'search',
    input: '__slow__',
    config: mockConfig({ timeoutMs: 1_000 }),
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_TIMEOUT')
  assert.equal(result.error.details.timeoutMs, 1_000)
})

test('honors a tool timeout longer than the configured bundle budget', async () => {
  const result = await runSmartSearchCli({
    command: 'search',
    input: '__delayed__',
    config: mockConfig({ timeoutMs: 1_000 }),
    extraArgs: ['--timeout', '2'],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.result.args, ['--timeout', '2', '--format', 'json'])
})

test('still terminates and settles when the system taskkill lookup is unavailable', async (context) => {
  if (process.platform !== 'win32') {
    context.skip('Windows-only missing-taskkill coverage')
    return
  }
  const savedPath = process.env.Path
  const savedPathUpper = process.env.PATH
  process.env.Path = ''
  process.env.PATH = ''
  const startedAt = Date.now()
  try {
    const result = await runSmartSearchCli({
      command: 'search',
      input: '__slow__',
      config: mockConfig({ timeoutMs: 1_000 }),
    })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'SMART_SEARCH_TIMEOUT')
    assert.ok(Date.now() - startedAt < 2_200, 'termination must not wait for the hard deadline')
  } finally {
    if (savedPath === undefined) delete process.env.Path
    else process.env.Path = savedPath
    if (savedPathUpper === undefined) delete process.env.PATH
    else process.env.PATH = savedPathUpper
  }
})

test('terminates a running command when the DSH execution signal is cancelled', async () => {
  const controller = new AbortController()
  const cancellation = setTimeout(() => controller.abort(), 100)
  try {
    const result = await runSmartSearchCli({
      command: 'search',
      input: '__slow__',
      config: mockConfig(),
      signal: controller.signal,
    })

    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'SMART_SEARCH_CANCELLED')
  } finally {
    clearTimeout(cancellation)
  }
})

test('does not start a command when the execution signal is already cancelled', async () => {
  const controller = new AbortController()
  controller.abort()
  const result = await runSmartSearchCli({
    command: 'search',
    input: 'must not run',
    config: mockConfig({ executable: path.join(packageRoot, 'missing-executable') }),
    signal: controller.signal,
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'SMART_SEARCH_CANCELLED')
})

test('does not pass positional input for doctor command when input is empty', async () => {
  const result = await runSmartSearchCli({
    command: 'doctor',
    input: '',
    config: mockConfig(),
  })

  assert.equal(result.ok, true)
  assert.equal(result.result.input, '')
  assert.deepEqual(result.result.args, ['--format', 'json'])
})

test('resolves an explicit config directory before the environment and home defaults', () => {
  const base = path.join(os.tmpdir(), 'smart-search-resolution')
  assert.equal(resolveConfigDir(path.join(base, 'explicit'), { DSH_SMART_SEARCH_HOME: path.join(base, 'env') }), path.join(base, 'explicit'))
  assert.equal(resolveConfigDir('', { DSH_SMART_SEARCH_HOME: path.join(base, 'env') }), path.join(base, 'env'))
  assert.equal(resolveConfigDir(undefined, {}), path.join(os.homedir(), '.dsh', 'smart-search'))
  assert.throws(() => resolveConfigDir('bad\0path'), /NUL/)
})

test('passes the resolved config directory to the child process', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-search-config-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const fixture = path.join(dir, 'echo-config.mjs')
  fs.writeFileSync(fixture, 'process.stdout.write(JSON.stringify({ ok: true, dir: process.env.SMART_SEARCH_CONFIG_DIR }))')
  const result = await runSmartSearchCli({
    command: 'doctor',
    input: '',
    config: mockConfig({ executableArgs: [fixture], configDir: dir }),
  })

  assert.equal(result.ok, true)
  assert.equal(result.result.dir, path.resolve(dir))
})
