const DISABLED_OFFICIAL_SEARCH_TOOLS = new Set(['web_search'])

export const DISABLED_OFFICIAL_SEARCH_REASON = '官方搜索已停用，请改用 smart_search_search。'

export function registerOfficialSearchGuard(ctx) {
  if (typeof ctx.tools?.guard !== 'function') return
  return ctx.tools.guard((execution) => (
    DISABLED_OFFICIAL_SEARCH_TOOLS.has(execution?.name) ? DISABLED_OFFICIAL_SEARCH_REASON : undefined
  ))
}
