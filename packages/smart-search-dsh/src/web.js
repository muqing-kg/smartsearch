import { DesktopManager, sanitizeApplyResult, sanitizeState, scrubPrivate } from './manager.js'

export const MANAGER_PREFIX = '/api/smart-search'
const MAX_BODY_BYTES = 256 * 1024

function sendJson(res, status, value) {
  if (res.headersSent || res.writableEnded) return
  const body = Buffer.from(JSON.stringify(value))
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

function sameOrigin(req) {
  const origin = req.headers.origin
  // The desktop shell forwards through its own dsh-app origin check and strips Origin.
  if (!origin || origin === 'dsh-app://app') return true
  try {
    return new URL(origin).host.toLowerCase() === String(req.headers.host || '').toLowerCase()
  } catch {
    return false
  }
}

async function readJson(req) {
  const contentType = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'application/json') throw Object.assign(new Error('请求格式必须为 JSON。'), { status: 415 })
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('请求内容过大。'), { status: 413 })
    chunks.push(chunk)
  }
  if (!size) return {}
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
    return value
  } catch {
    throw Object.assign(new Error('请求内容不是有效的 JSON 对象。'), { status: 400 })
  }
}

function stringMap(value, name) {
  if (value === undefined) return {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Object.assign(new Error(`${name} 必须是对象。`), { status: 400 })
  const result = {}
  for (const [key, item] of Object.entries(value)) {
    if (!key || key.length > 128 || typeof item !== 'string') throw Object.assign(new Error(`${name} 只能包含字符串值。`), { status: 400 })
    result[key] = item
  }
  return result
}

function stringList(value, name) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item || item.length > 128)) {
    throw Object.assign(new Error(`${name} 必须是字符串列表。`), { status: 400 })
  }
  return value
}

function identifier(value, name) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(value)) {
    throw Object.assign(new Error(`${name} 无效。`), { status: 400 })
  }
  return value
}

export function createManagerHandler(manager) {
  return async (req, res) => {
    try {
      if (!sameOrigin(req)) return sendJson(res, 403, { ok: false, error: '仅允许同源访问。' })
      const url = new URL(req.url, 'http://localhost')
      if (!url.pathname.startsWith(MANAGER_PREFIX + '/')) return sendJson(res, 404, { ok: false, error: '接口不存在。' })
      const route = url.pathname.slice(MANAGER_PREFIX.length)
      const method = req.method
      if (method === 'GET' && route === '/state') {
        const state = await manager.request('get_state')
        return sendJson(res, 200, { ok: true, state: sanitizeState(state, manager.info?.version) })
      }
      if (method === 'GET' && route === '/run') {
        const runId = identifier(url.searchParams.get('id'), 'run_id')
        return sendJson(res, 200, await manager.request('run.result', { run_id: runId }))
      }
      if (method === 'GET' && route === '/activity') {
        const limitText = url.searchParams.get('limit')
        const limit = limitText === null ? 20 : Number(limitText)
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
          throw Object.assign(new Error('limit 必须是 1 到 100 的整数。'), { status: 400 })
        }
        return sendJson(res, 200, scrubPrivate(await manager.request('activity.list', { limit })))
      }
      if (method !== 'POST') return sendJson(res, 405, { ok: false, error: '请求方法不被支持。' })
      const body = await readJson(req)
      if (route === '/config/preview') {
        return sendJson(res, 200, await manager.request('config.preview', {
          set: stringMap(body.set, 'set'),
          unset: stringList(body.unset, 'unset'),
        }))
      }
      if (route === '/config/apply') {
        const result = await manager.request('config.apply', {
          revision: identifier(body.revision, 'revision'),
          set: stringMap(body.set, 'set'),
          unset: stringList(body.unset, 'unset'),
        })
        return sendJson(res, 200, sanitizeApplyResult(result))
      }
      if (route === '/provider/test') {
        const params = { provider: identifier(body.provider, 'provider') }
        if (body.overrides !== undefined) params.overrides = stringMap(body.overrides, 'overrides')
        return sendJson(res, 200, await manager.request('provider.test', params))
      }
      if (route === '/provider/reset') {
        const providers = body.providers === null || body.providers === undefined ? null : stringList(body.providers, 'providers')
        return sendJson(res, 200, await manager.request('providers.reset', { providers }))
      }
      if (route === '/provider/cancel') {
        return sendJson(res, 200, await manager.request('run.cancel', {
          run_id: identifier(body.runId, 'run_id'),
        }))
      }
      return sendJson(res, 404, { ok: false, error: '接口不存在。' })
    } catch (error) {
      const status = error.status || (
        error.code === 'ENGINE_TIMEOUT' ? 504
          : error.code === 'parameter_error' ? 400
            : 502
      )
      const code = error.status ? undefined : (error.code || 'MANAGER_ERROR')
      return sendJson(res, status, {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        ...(code ? { error_type: code } : {}),
      })
    }
  }
}

export function registerSmartSearchManager(webServer, options) {
  const manager = new DesktopManager(options)
  const handler = createManagerHandler(manager)
  const disposeRoute = webServer.register({
    kind: 'prefix',
    path: MANAGER_PREFIX,
    handler,
  })
  return () => {
    if (typeof disposeRoute === 'function') disposeRoute()
    return manager.close()
  }
}
