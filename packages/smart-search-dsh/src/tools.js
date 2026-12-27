import { MAX_INPUT_BYTES, normalizeConfig } from './config.js'
import { runSmartSearchCli } from './runner.js'
import { SMART_SEARCH_COMMAND_CATALOG } from './tool-catalog.js'

const TOOL_PREFIX = 'smart_search_'
const CATALOG_BY_ID = new Map(SMART_SEARCH_COMMAND_CATALOG.map((entry) => [entry.id, entry]))
const URL_COMMANDS = new Set(['fetch', 'map', 'exa-similar', 'zhipu-mcp-reader', 'anysearch-extract'])
// Model-facing tools never expose output-file paths or evidence directories.
const HIDDEN_FIELDS = new Set(['output', 'evidence_dir'])

export const SMART_SEARCH_TOOL_NAMES = Object.freeze(
  SMART_SEARCH_COMMAND_CATALOG.map((entry) => TOOL_PREFIX + entry.id.replaceAll('-', '_'))
)

const TOOL_DESCRIPTIONS = Object.freeze({
  search: 'Primary web search entry. Use for current facts, news, websites, and general research; Smart Search selects one suitable configured channel and returns results with sources. Start here for unknown questions, then search again or fetch only when more evidence is needed.',
  fetch: 'Fetch one known absolute HTTP(S) URL and return readable content. Use after search to inspect a source or when the user provides a URL. Does not search.',
  route: 'Inspect which local search route Smart Search would choose without calling a provider. Use only to diagnose routing or provider selection; it returns no search results.',
  deep: 'Create an offline Deep Research plan with subtasks and evidence budget. It performs no web requests and returns no sourced answer; use research to execute live research.',
  research: 'Run live multi-step Deep Research, gathering evidence and synthesizing an answer. Slower and more expensive than search; use when the user requests deep research or a thorough sourced comparison that ordinary search and fetch cannot satisfy. Optional budget: quick, standard, or deep.',
  map: 'Map a documentation site or domain and return its discovered URL structure. Use for documentation navigation; it does not answer questions.',
  'exa-search': 'Direct Exa web search. Use when the user asks for Exa or its filters for trusted domains, date ranges, or highlights are needed; general web search should use search so Smart Search can route.',
  'exa-similar': 'Direct Exa similar-page lookup. Use when the user provides a known URL and asks to find similar pages.',
  'zhipu-search': 'Direct Zhipu web search. Use when the user explicitly selects Zhipu or this provider-specific Chinese-language search is requested.',
  'zhipu-mcp-search': 'Direct Zhipu MCP web search. Use only when this specific provider path is requested; ordinary searches should use search.',
  'zhipu-mcp-reader': 'Read one HTTP(S) page through the Zhipu MCP reader. Use when explicitly requested or after selecting this provider for a known URL.',
  'zhipu-mcp-search-doc': 'Direct Zhipu MCP documentation search for a repository and query. Use when explicitly selecting this provider documentation search.',
  'zhipu-mcp-repo-structure': 'Inspect a repository structure through Zhipu MCP. Use when explicitly selecting this provider for repository layout discovery.',
  'zhipu-mcp-read-file': 'Read a file from a repository through Zhipu MCP. Use when explicitly selecting this provider and the repository and path are known.',
  'anysearch-domains': 'Discover AnySearch domains. Use only when explicitly selecting or testing the experimental AnySearch provider.',
  'anysearch-search': 'Direct experimental AnySearch search. Use only when explicitly requested; general searches should use search.',
  'anysearch-extract': 'Extract one HTTP(S) page through experimental AnySearch. Use only when explicitly selecting this provider for a known URL.',
  'anysearch-batch': 'Run several queries through experimental AnySearch. Use only when explicitly requested and the queries should be processed together.',
  'sciverse-catalog': 'Inspect available SciVerse academic sources and capabilities. Use when selecting structured scholarly search.',
  'sciverse-search': 'Direct SciVerse academic search for papers and scholarly records. Use for structured academic discovery when this provider is selected; ordinary web queries should use search.',
  'sciverse-semantic': 'Direct SciVerse semantic academic search. Use for meaning-based paper discovery when this provider is explicitly selected.',
  'sciverse-read': 'Read a scholarly record by its SciVerse identifier. Use after SciVerse search returns a result to inspect it.',
  'sciverse-relations': 'Query citation or related-record relations for a SciVerse record. Use for academic citation-graph exploration.',
  'context7-library': 'Resolve a software library name to its Context7 library identifier. Use before context7-docs when the identifier is unknown.',
  'context7-docs': 'Search Context7 documentation for a resolved library identifier and a specific question. Use for current library or framework API docs; resolve the identifier with context7-library first if needed.'
})

const TOOL_OUTPUT_SCHEMA = Object.freeze({ type: 'json' })
const MAX_INTEGER_VALUE = 1_000_000
const MAX_TIMEOUT_SECONDS = 600

class InputError extends Error {}

function reject(message) {
  throw new InputError(message)
}

function invalidInput(command, message) {
  return {
    ok: false,
    command,
    error: { code: 'SMART_SEARCH_INVALID_INPUT', message }
  }
}

function fieldDescription(field) {
  if (field.help.trim()) return field.help.trim()
  if (field.label.trim() && !field.label.trim().startsWith('--')) return field.label.trim()
  return 'Optional ' + field.name.replaceAll('_', ' ') + ' option.'
}

function fieldSchema(field) {
  const description = fieldDescription(field)
  let schema
  if (field.multiple) schema = { type: 'array', items: { type: 'string' }, description }
  else if (field.kind === 'choice') schema = { type: 'string', enum: [...field.choices], description }
  else if (field.kind === 'int') schema = { type: 'integer', description }
  else if (field.kind === 'float') schema = { type: 'number', description }
  else if (field.kind === 'bool') schema = { type: 'boolean', description }
  else schema = { type: 'string', description }
  if (field.required) schema.required = true
  return schema
}

function toolParameters(entry) {
  const parameters = {}
  for (const field of entry.fields) {
    if (!HIDDEN_FIELDS.has(field.name)) parameters[field.name] = fieldSchema(field)
  }
  return parameters
}

function boundedText(command, name, value, required) {
  if (typeof value !== 'string') reject(name + ' must be a string.')
  if (value.includes('\0')) reject(name + ' must not contain NUL bytes.')
  const text = value.trim()
  if (!text) {
    if (required) reject(name + ' must not be empty.')
    return undefined
  }
  if (text.startsWith('-')) reject(name + ' must not start with a hyphen.')
  if (Buffer.byteLength(text, 'utf8') > MAX_INPUT_BYTES) {
    reject(name + ' exceeds the ' + MAX_INPUT_BYTES + '-byte limit.')
  }
  return text
}

function httpUrl(command, name, value, required) {
  const text = boundedText(command, name, value, required)
  if (text === undefined) return undefined
  let parsed
  try {
    parsed = new URL(text)
  } catch {
    reject(name + ' must be an absolute HTTP(S) URL.')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    reject(name + ' must use http or https.')
  }
  if (parsed.username || parsed.password) reject(name + ' must not contain credentials.')
  return text
}

function textList(command, name, value, required) {
  if (!Array.isArray(value)) reject(name + ' must be an array of strings.')
  if (!value.length) {
    if (required) reject(name + ' must contain at least one value.')
    return undefined
  }
  const values = value.map((item) => boundedText(command, name, item, true))
  if (Buffer.byteLength(values.join(' '), 'utf8') > MAX_INPUT_BYTES) {
    reject(name + ' exceeds the ' + MAX_INPUT_BYTES + '-byte limit.')
  }
  return values
}

function fieldValue(command, field, value) {
  if (value === undefined || value === null) {
    if (field.required) reject(field.name + ' is required.')
    return undefined
  }
  if (field.multiple) return textList(command, field.name, value, field.required)
  if (field.kind === 'bool') {
    if (typeof value !== 'boolean') reject(field.name + ' must be a boolean.')
    return value
  }
  if (field.kind === 'int') {
    const max = field.name === 'timeout' ? MAX_TIMEOUT_SECONDS : MAX_INTEGER_VALUE
    const min = field.name === 'timeout' ? 1 : 0
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      reject(field.name + ' must be an integer from ' + min + ' to ' + max + '.')
    }
    return value
  }
  if (field.kind === 'float') {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > MAX_TIMEOUT_SECONDS) {
      reject(field.name + ' must be greater than 0 and at most ' + MAX_TIMEOUT_SECONDS + '.')
    }
    return value
  }
  if (field.kind === 'choice') {
    if (typeof value !== 'string') reject(field.name + ' must be a string.')
    if (!field.choices.includes(value)) reject(field.name + ' must be one of: ' + field.choices.join(', ') + '.')
    return value
  }
  if (field.kind === 'text') {
    if (URL_COMMANDS.has(command) && field.name === 'url') return httpUrl(command, field.name, value, field.required)
    return boundedText(command, field.name, value, field.required)
  }
  reject('Unsupported input kind for ' + field.name + '.')
}

function normalizeToolInput(command, args) {
  const entry = CATALOG_BY_ID.get(command)
  if (!entry) return invalidInput(command, 'Unsupported Smart Search command.')
  const input = args === undefined ? {} : args
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return invalidInput(command, 'Tool arguments must be an object.')
  }
  const known = new Set(entry.fields.filter((field) => !HIDDEN_FIELDS.has(field.name)).map((field) => field.name))
  for (const key of Object.keys(input)) {
    if (!known.has(key)) return invalidInput(command, 'Unknown input: ' + key + '.')
  }
  if (input.stream === true && input.no_stream === true) {
    return invalidInput(command, 'stream and no_stream cannot both be true.')
  }
  const positionals = []
  const extraArgs = []
  try {
    for (const field of entry.fields) {
      if (HIDDEN_FIELDS.has(field.name)) continue
      const value = fieldValue(command, field, input[field.name])
      if (value === undefined) continue
      if (!field.flags.length) {
        if (field.multiple) positionals.push(...value)
        else positionals.push(String(value))
        continue
      }
      if (field.kind === 'bool') {
        if (value) extraArgs.push(field.flags[0])
        continue
      }
      if (field.multiple) {
        if (field.nargs) extraArgs.push(field.flags[0], ...value)
        else for (const item of value) extraArgs.push(field.flags[0], item)
        continue
      }
      extraArgs.push(field.flags[0], String(value))
    }
  } catch (error) {
    if (error instanceof InputError) return invalidInput(command, error.message)
    throw error
  }
  return { ok: true, positionals, extraArgs }
}

function createDefinition(entry, config, runner) {
  const command = entry.id
  return {
    name: TOOL_PREFIX + command.replaceAll('-', '_'),
    description: TOOL_DESCRIPTIONS[command] ?? entry.description,
    parameters: toolParameters(entry),
    output: {
      schema: TOOL_OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }]
    },
    async execute(args, exec = {}) {
      const normalized = normalizeToolInput(command, args)
      if (!normalized.ok) return normalized
      const result = await runner({
        command,
        positionals: normalized.positionals,
        extraArgs: normalized.extraArgs,
        config,
        signal: exec.signal
      })
      if (!result.ok) {
        const failure = { ok: false, command, error: result.error }
        if (result.result !== undefined) failure.result = result.result
        return failure
      }
      return { ok: true, command, result: result.result }
    }
  }
}

export function createSmartSearchTools(configInput = {}, defineTool = (definition) => definition, runner = runSmartSearchCli) {
  const config = normalizeConfig(configInput)
  return SMART_SEARCH_COMMAND_CATALOG.map((entry) => defineTool(createDefinition(entry, config, runner)))
}

export function registerSmartSearchTools(ctx, configInput = {}, defineTool) {
  const disposers = []
  try {
    for (const tool of createSmartSearchTools(configInput, defineTool)) {
      const dispose = ctx.tools.register(tool)
      if (typeof dispose === 'function') disposers.push(dispose)
    }
  } catch (error) {
    for (const dispose of disposers.reverse()) dispose()
    throw error
  }
  return () => {
    for (const dispose of disposers.splice(0).reverse()) dispose()
  }
}
