import { defineTool } from '@deepseek-ai/dsh-tools'
import { registerSmartSearchTools } from './src/tools.js'
import { normalizeConfig, resolveConfigDir } from './src/config.js'
import { registerOfficialSearchGuard } from './src/official-search-guard.js'
import { registerSmartSearchManager } from './src/web.js'

export const name = 'smart-search-dsh'
export const inject = ['tools']

export async function apply(ctx, config = {}) {
  const resolved = normalizeConfig({ ...config, configDir: resolveConfigDir(config.configDir) })
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => registerSmartSearchTools(ctx, resolved, defineTool))
    ctx.effect(() => registerOfficialSearchGuard(ctx))
  } else {
    registerSmartSearchTools(ctx, resolved, defineTool)
    registerOfficialSearchGuard(ctx)
  }
  ctx.inject(['webServer'], (child) => {
    const webServer = child.get('webServer')
    if (webServer === undefined) return
    return registerSmartSearchManager(webServer, {
      executable: resolved.executable,
      executableArgs: [...resolved.executableArgs],
      configDir: resolved.configDir,
    })
  })
}
