import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createSpawnRequest, terminateChild } from './runner.js'

const STATE_FIELDS = [
  'revision', 'values', 'saved_values', 'secret_presence', 'sources', 'resolved',
  'capability_status', 'capability_chains', 'minimum_profile', 'provider_health',
  'provider_profiles', 'probe_kinds', 'metadata',
]

const PRIVATE_FIELDS = new Set([
  'config_path', 'config_dir', 'config_file', 'default_config_file', 'legacy_windows_config_file',
  'resolved_log_dir', 'store_path',
])

const MAX_PROTOCOL_LINE_CHARS = 34 * 1024 * 1024

export function scrubPrivate(value) {
  if (Array.isArray(value)) return value.map(scrubPrivate)
  if (!value || typeof value !== 'object') return value
  const result = {}
  for (const [key, item] of Object.entries(value)) {
    if (PRIVATE_FIELDS.has(key)) continue
    result[key] = scrubPrivate(item)
  }
  return result
}

function scrubConfigMap(value, secretKeys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !secretKeys.has(key)))
}

export function sanitizeState(state, version) {
  const fields = Array.isArray(state.metadata?.fields) ? state.metadata.fields : []
  const secretKeys = new Set(fields.filter((field) => field?.kind === 'secret').map((field) => field.key))
  const result = { version: state.version ?? version ?? '' }
  for (const field of STATE_FIELDS) {
    if (state[field] === undefined) continue
    let value
    if (field === 'values' || field === 'saved_values') value = scrubConfigMap(state[field], secretKeys)
    else value = scrubPrivate(state[field])
    if (field === 'metadata' && Array.isArray(value.fields)) {
      value = {
        ...value,
        fields: value.fields.map((item) => item?.kind === 'secret' ? { ...item, default: '' } : item),
      }
    }
    result[field] = value
  }
  return result
}

export function sanitizeApplyResult(result) {
  const safe = { ok: result?.ok === true }
  if (safe.ok) {
    if (typeof result?.status?.revision === 'string') safe.revision = result.status.revision
    return safe
  }
  for (const key of ['error_type', 'error', 'errors']) {
    if (result?.[key] !== undefined) safe[key] = result[key]
  }
  return safe
}

function rpcError(message, code, errorCode) {
  const error = new Error(message)
  if (code) error.code = code
  if (errorCode) error.errorCode = errorCode
  return error
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true)
  return new Promise((resolve) => {
    const onExit = () => {
      clearTimeout(timer)
      resolve(true)
    }
    const timer = setTimeout(() => {
      child.off('exit', onExit)
      resolve(false)
    }, timeoutMs)
    child.once('exit', onExit)
  })
}

export class DesktopManager {
  constructor({ executable, executableArgs = [], configDir, requestTimeoutMs = 45_000, shutdownTimeoutMs = 2_000 }) {
    if (!executable) throw new TypeError('Smart Search desktop manager requires a bundled executable.')
    this.executable = executable
    this.executableArgs = executableArgs
    this.configDir = path.resolve(configDir)
    this.requestTimeoutMs = requestTimeoutMs
    this.shutdownTimeoutMs = shutdownTimeoutMs
    this.child = null
    this.ready = null
    this.starting = null
    this.nextId = 0
    this.pending = new Map()
    this.info = null
    this.closing = false
  }

  async ensure() {
    if (this.closing) throw rpcError('Smart Search manager is closing.', 'MANAGER_CLOSED')
    if (this.ready && this.child && this.child.exitCode === null) return this.ready
    if (this.starting) return this.starting
    this.starting = this.#start().catch((error) => {
      const child = this.child
      if (child) {
        this.#reset(error, child)
        this.#terminate(child)
      }
      throw error
    }).finally(() => {
      this.starting = null
    })
    return this.starting
  }

  async #start() {
    fs.mkdirSync(this.configDir, { recursive: true })
    const request = createSpawnRequest(this.executable, [...this.executableArgs, '--desktop-backend'])
    if (request.unsupportedShell) {
      throw rpcError(
        'CMD/BAT launchers are disabled. Configure a trusted executable or PowerShell 7 shim instead.',
        'SMART_SEARCH_UNSUPPORTED_INPUT',
      )
    }
    const child = spawn(request.file, request.args, {
      cwd: request.cwd,
      windowsHide: true,
      shell: false,
      windowsVerbatimArguments: request.windowsVerbatimArguments,
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    this.child = child
    let buffer = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      buffer += chunk
      let newline
      while ((newline = buffer.indexOf('\n')) >= 0) {
        if (newline > MAX_PROTOCOL_LINE_CHARS) {
          this.#reset(rpcError('Smart Search runtime response exceeded the protocol limit.', 'ENGINE_OUTPUT_TOO_LARGE'), child)
          this.#terminate(child)
          return
        }
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue
        let message
        try {
          message = JSON.parse(line)
        } catch {
          continue
        }
        if (!message || typeof message !== 'object' || Array.isArray(message)) continue
        if (!Number.isInteger(message.id) || !this.pending.has(message.id)) continue
        const entry = this.pending.get(message.id)
        if (entry.child !== child) continue
        this.pending.delete(message.id)
        clearTimeout(entry.timer)
        if (message.error) {
          const detail = message.error
          entry.reject(rpcError(
            typeof detail.message === 'string' ? detail.message : 'Smart Search engine rejected the request.',
            typeof detail.code === 'string' ? detail.code : 'ENGINE_ERROR',
            typeof detail.code === 'string' ? detail.code : undefined,
          ))
        } else {
          entry.resolve(message.result)
        }
      }
      if (buffer.length > MAX_PROTOCOL_LINE_CHARS) {
        this.#reset(rpcError('Smart Search runtime response exceeded the protocol limit.', 'ENGINE_OUTPUT_TOO_LARGE'), child)
        this.#terminate(child)
      }
    })
    child.stdin.on('error', () => {})
    child.once('error', (error) => this.#reset(
      rpcError('Unable to start bundled Smart Search runtime.', 'ENGINE_START_FAILED', error.code),
      child,
    ))
    child.once('exit', (code) => this.#reset(
      rpcError(`Smart Search runtime exited (${code ?? 'unknown'}).`, 'ENGINE_EXITED'),
      child,
    ))
    const info = await this.#write('initialize', {
      protocol_version: 1,
      lang: 'zh',
      config_dir: this.configDir,
    }, child)
    if (this.child !== child || child.exitCode !== null) {
      throw rpcError('Smart Search runtime stopped during initialization.', 'ENGINE_EXITED')
    }
    this.info = info
    this.ready = info
    return info
  }

  #terminate(child) {
    terminateChild(child)
  }

  #reset(error, expectedChild) {
    if (expectedChild && this.child !== expectedChild) return
    const current = this.child
    for (const entry of this.pending.values()) {
      if (current && entry.child !== current) continue
      clearTimeout(entry.timer)
      entry.reject(error)
    }
    this.pending.clear()
    this.child = null
    this.ready = null
    this.info = null
  }

  #write(method, params, child = this.child, timeoutMs = this.requestTimeoutMs) {
    if (!child || child !== this.child || child.exitCode !== null || child.signalCode !== null || !child.stdin.writable) {
      return Promise.reject(rpcError('Smart Search runtime is not available.', 'ENGINE_EXITED'))
    }
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return
        const error = rpcError(`Smart Search engine did not answer ${method} in time.`, 'ENGINE_TIMEOUT')
        this.#reset(error, child)
        this.#terminate(child)
        reject(error)
      }, timeoutMs)
      this.pending.set(id, { resolve, reject, timer, child })
      child.stdin.write(JSON.stringify({ id, method, params }) + '\n', (error) => {
        if (!error || !this.pending.has(id)) return
        clearTimeout(timer)
        this.pending.delete(id)
        reject(rpcError('Unable to send a request to the Smart Search runtime.', 'ENGINE_STDIN', error.code))
      })
    })
  }

  async request(method, params = {}) {
    await this.ensure()
    return this.#write(method, params)
  }

  async close() {
    this.closing = true
    const child = this.child
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      this.#reset(rpcError('Smart Search runtime is closed.', 'ENGINE_CLOSED'), child ?? undefined)
      return
    }
    try {
      await this.#write('shutdown', {}, child, this.shutdownTimeoutMs)
    } catch {
      // The shutdown response may be absent when the runtime closes its pipe first.
    }
    const exited = await waitForExit(child, Math.min(1_000, this.shutdownTimeoutMs))
    if (!exited) {
      const stopTermination = terminateChild(child)
      try {
        await waitForExit(child, 2_500)
      } finally {
        stopTermination()
      }
    }
    this.#reset(rpcError('Smart Search runtime is closed.', 'ENGINE_CLOSED'), child)
  }
}
