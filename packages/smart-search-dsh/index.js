import { defineTool } from '@deepseek-ai/dsh-tools'
import { registerSmartSearchTools } from './src/tools.js'
import { BUNDLED_EXECUTABLE, resolveConfigDir } from './src/config.js'
import { registerSmartSearchManager } from './src/web.js'

export const name = 'smart-search-dsh'
export const inject = ['tools']

export async function apply(ctx, config = {}) {
  const configDir = resolveConfigDir(config.configDir)
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => registerSmartSearchTools(ctx, { ...config, configDir }, defineTool))
  } else {
    registerSmartSearchTools(ctx, { ...config, configDir }, defineTool)
  }
  ctx.inject(['webServer'], (child) => {
    const webServer = child.get('webServer')
    if (webServer === undefined) return
    return registerSmartSearchManager(webServer, {
      executable: BUNDLED_EXECUTABLE,
      configDir,
    })
  })
}
