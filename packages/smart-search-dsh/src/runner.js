import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { MAX_TIMEOUT_MS } from './config.js'

const SUPPORTED_COMMANDS = new Set([
  'search', 'fetch', 'route', 'deep', 'research',
  'map', 'exa-search', 'zhipu-search', 'context7-docs', 'doctor',
  'exa-similar', 'zhipu-mcp-search', 'zhipu-mcp-reader', 'zhipu-mcp-search-doc',
  'zhipu-mcp-repo-structure', 'zhipu-mcp-read-file', 'anysearch-domains',
  'anysearch-search', 'anysearch-extract', 'anysearch-batch', 'sciverse-catalog',
  'sciverse-search', 'sciverse-semantic', 'sciverse-read', 'sciverse-relations',
  'context7-library',
])

function errorResult(command, code, message, details = undefined) {
  return {
    ok: false,
    command,
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
  }
}

function processErrorDetails(error) {
  return error && typeof error === 'object' && typeof error.code === 'string' ? { errorCode: error.code } : {}
}

function formatSearchTimeout(timeoutMs) {
  const reservedForJsonOutput = Math.min(1_000, Math.max(100, Math.floor(timeoutMs / 10)))
  const budgetMs = Math.max(100, timeoutMs - reservedForJsonOutput)
  return String(budgetMs / 1_000)
}

function toolBudgetMs(command, extraArgs, config) {
  const index = extraArgs.lastIndexOf('--timeout')
  if (index >= 0) {
    const seconds = Number(extraArgs[index + 1])
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(2_147_483_647, Math.ceil(seconds * 1000) + 1000)
    }
  }
  return command === 'research' ? MAX_TIMEOUT_MS : config.timeoutMs
}

function isRegularFile(candidate) {
  try {
    return fs.statSync(candidate).isFile()
  } catch {
    return false
  }
}

function windowsPathEntries() {
  const rawPath = process.env.Path ?? process.env.PATH ?? ''
  return rawPath.split(path.delimiter).filter(Boolean)
}

function windowsExtensions() {
  const rawExtensions = process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD'
  return rawExtensions.split(';').filter(Boolean)
}

function resolveWindowsExecutable(executable) {
  if (process.platform !== 'win32') {
    return executable
  }

  const hasDirectory = path.isAbsolute(executable) || /[\\/]/.test(executable)
  const extension = path.extname(executable)
  const ps1Shim = /^\.(?:cmd|bat)$/i.test(extension)
  const candidates = extension
    ? [
        ...(ps1Shim ? [`${executable.slice(0, -extension.length)}.ps1`] : []),
        executable,
      ]
    : [`${executable}.ps1`, ...windowsExtensions().map((suffix) => `${executable}${suffix}`), executable]

  if (hasDirectory) {
    for (const candidate of candidates) {
      const absoluteCandidate = path.resolve(candidate)
      if (isRegularFile(absoluteCandidate)) {
        return absoluteCandidate
      }
    }
    return executable
  }

  for (const directory of windowsPathEntries()) {
    for (const candidate of candidates) {
      const absoluteCandidate = path.join(directory, candidate)
      if (isRegularFile(absoluteCandidate)) {
        return absoluteCandidate
      }
    }
  }
  return executable
}

export function createSpawnRequest(executable, args) {
  const resolvedExecutable = resolveWindowsExecutable(executable)
  const cwd = path.dirname(resolvedExecutable)
  if (process.platform === 'win32' && /\.ps1$/i.test(resolvedExecutable)) {
    return {
      file: 'pwsh.exe',
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', resolvedExecutable, ...args],
      windowsVerbatimArguments: false,
      cwd,
    }
  }
  if (process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(resolvedExecutable)) {
    return { unsupportedShell: true }
  }
  return { file: resolvedExecutable, args, windowsVerbatimArguments: false, cwd }
}

const TERMINATION_GRACE_MS = 500
const TERMINATION_HARD_LIMIT_MS = 2_500
const terminations = new WeakMap()

export function terminateChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return () => {}
  }
  const existing = terminations.get(child)
  if (existing) return existing
  let active = true
  const forceKill = () => {
    if (!active || child.exitCode !== null || child.signalCode !== null) return
    try {
      child.kill()
    } catch {
      // The process may exit between the state check and kill().
    }
  }

  if (process.platform === 'win32') {
    const fallbackTimer = setTimeout(forceKill, TERMINATION_GRACE_MS)
    try {
      const taskkill = path.join(process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows', 'System32', 'taskkill.exe')
      const killer = spawn(taskkill, ['/pid', String(child.pid), '/t', '/f'], {
        windowsHide: true,
        stdio: 'ignore',
      })
      killer.once('error', forceKill)
      killer.once('exit', (code) => {
        if (code !== 0) forceKill()
      })
      killer.unref()
    } catch {
      forceKill()
    }
    const stop = () => {
      active = false
      clearTimeout(fallbackTimer)
    }
    terminations.set(child, stop)
    return stop
  }

  const signalGroup = (signal) => {
    if (!active) return
    try {
      process.kill(-child.pid, signal)
    } catch {
      try {
        child.kill(signal)
      } catch {
        // The process group may already be gone.
      }
    }
  }
  signalGroup('SIGTERM')
  const escalation = setTimeout(() => signalGroup('SIGKILL'), TERMINATION_GRACE_MS)
  const stop = () => {
    active = false
    clearTimeout(escalation)
  }
  terminations.set(child, stop)
  return stop
}

function parseJsonResult(command, stdout) {
  const text = stdout.trim()
  if (!text) {
    return errorResult(command, 'SMART_SEARCH_INVALID_JSON', 'Smart Search wrote no JSON result.')
  }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return errorResult(command, 'SMART_SEARCH_INVALID_JSON', 'Smart Search wrote malformed JSON.')
  }
}

export async function runSmartSearchCli({ command, input = '', positionals = undefined, config, signal, extraArgs = [] }) {
  if (!SUPPORTED_COMMANDS.has(command)) {
    throw new TypeError(`smart-search-dsh: unsupported Smart Search command ${command}`)
  }

  const cliArgs = [...config.executableArgs, command]
  const positionalArgs = Array.isArray(positionals)
    ? positionals
    : input === '' || input === undefined ? [] : [input]
  if (positionalArgs.some((value) => typeof value !== 'string' || value.startsWith('-'))) {
    return errorResult(command, 'SMART_SEARCH_INVALID_INPUT', 'Smart Search positional values must not start with a hyphen.')
  }
  if (positionalArgs.length) {
    cliArgs.push(...positionalArgs)
  }
  if (command === 'search' && !extraArgs.includes('--timeout')) {
    cliArgs.push('--timeout', formatSearchTimeout(config.timeoutMs))
  }
  if (command === 'research') {
    cliArgs.push('--compact')
  }
  cliArgs.push(...extraArgs)
  cliArgs.push('--format', 'json')

  const request = createSpawnRequest(config.executable, cliArgs)
  if (request.unsupportedShell) {
    return errorResult(
      command,
      'SMART_SEARCH_UNSUPPORTED_INPUT',
      'CMD/BAT launchers are disabled. Configure a trusted executable or PowerShell 7 shim instead.',
    )
  }
  const budgetMs = toolBudgetMs(command, extraArgs, config)
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(errorResult(command, 'SMART_SEARCH_CANCELLED', 'The Smart Search tool call was cancelled.'))
      return
    }
    let child
    try {
      child = spawn(request.file, request.args, {
        shell: false,
        detached: process.platform !== 'win32',
        windowsHide: true,
        windowsVerbatimArguments: request.windowsVerbatimArguments,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, SMART_SEARCH_CONFIG_DIR: config.configDir },
      })
    } catch (error) {
      resolve(errorResult(command, 'SMART_SEARCH_EXECUTABLE_NOT_FOUND', 'Unable to start the Smart Search executable.', {
        ...processErrorDetails(error),
      }))
      return
    }

    let settled = false
    let termination = null
    let outputExceeded = false
    let stopTermination = () => {}
    let hardDeadline
    let stdoutBytes = 0
    let stderrBytes = 0
    const stdoutChunks = []

    const cleanup = () => {
      clearTimeout(timeout)
      clearTimeout(hardDeadline)
      stopTermination()
      if (signal) {
        signal.removeEventListener('abort', abortFromCaller)
      }
    }

    const terminationResult = () => {
      if (termination === 'timeout') {
        return errorResult(command, 'SMART_SEARCH_TIMEOUT', `Smart Search exceeded the ${budgetMs} ms tool budget.`, {
          timeoutMs: budgetMs,
          stdoutBytes,
          stderrBytes,
        })
      }
      if (termination === 'cancelled') {
        return errorResult(command, 'SMART_SEARCH_CANCELLED', 'The Smart Search tool call was cancelled.', {
          stdoutBytes,
          stderrBytes,
        })
      }
      return errorResult(command, 'SMART_SEARCH_OUTPUT_TOO_LARGE', `Smart Search exceeded the ${config.maxOutputBytes} byte output limit.`, {
        maxOutputBytes: config.maxOutputBytes,
        stdoutBytes,
        stderrBytes,
      })
    }

    const finish = (result) => {
      if (settled) {
        return
      }
      settled = true
      cleanup()
      resolve(result)
    }

    const terminate = () => {
      stopTermination()
      stopTermination = terminateChild(child)
      if (!hardDeadline) {
        hardDeadline = setTimeout(() => finish(terminationResult()), TERMINATION_HARD_LIMIT_MS)
      }
    }

    const abortFromCaller = () => {
      markTermination('cancelled')
    }

    const markTermination = (reason) => {
      if (termination) return
      termination = reason
      terminate()
    }

    const timeout = setTimeout(() => {
      markTermination('timeout')
    }, budgetMs)

    if (signal) {
      if (signal.aborted) {
        abortFromCaller()
      } else {
        signal.addEventListener('abort', abortFromCaller, { once: true })
      }
    }

    child.stdout.on('data', (chunk) => {
      if (settled) return
      const bytes = Buffer.byteLength(chunk)
      stdoutBytes += bytes
      if (stdoutBytes > config.maxOutputBytes) {
        outputExceeded = true
        markTermination('output-too-large')
        return
      }
      stdoutChunks.push(Buffer.from(chunk))
    })

    child.stderr.on('data', (chunk) => {
      if (!settled) stderrBytes += Buffer.byteLength(chunk)
    })

    child.once('error', (error) => {
      if (termination || outputExceeded) {
        finish(terminationResult())
        return
      }
      finish(errorResult(command, 'SMART_SEARCH_EXECUTABLE_NOT_FOUND', 'Unable to start the Smart Search executable.', {
        ...processErrorDetails(error),
      }))
    })

    child.once('close', (exitCode, exitSignal) => {
      if (termination || outputExceeded) {
        finish(terminationResult())
        return
      }

      const parsed = parseJsonResult(command, Buffer.concat(stdoutChunks).toString('utf8'))
      if (!parsed.ok) {
        finish({
          ...parsed,
          error: {
            ...parsed.error,
            details: { stdoutBytes, stderrBytes, exitCode, exitSignal },
          },
        })
        return
      }

      if (exitCode !== 0 || (parsed.value && typeof parsed.value === 'object' && parsed.value.ok === false)) {
        const result = {
          ok: false,
          command,
          error: {
            code: 'SMART_SEARCH_CLI_ERROR',
            message: exitCode === 0 ? 'Smart Search reported an unsuccessful JSON result.' : `Smart Search exited with code ${exitCode}.`,
            details: {
              ...(exitCode === null ? {} : { exitCode }),
              ...(exitSignal === null ? {} : { exitSignal }),
              stdoutBytes,
              stderrBytes,
              ...(parsed.value && typeof parsed.value === 'object' && typeof parsed.value.error_type === 'string'
                ? { smartSearchErrorType: parsed.value.error_type }
                : {}),
            },
          },
          result: parsed.value,
        }
        finish(result)
        return
      }

      finish({ ok: true, command, result: parsed.value })
    })
  })
}
