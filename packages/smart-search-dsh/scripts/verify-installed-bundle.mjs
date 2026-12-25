import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

function parseArgs(argv) {
  const values = {}
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (!flag?.startsWith('--') || value === undefined) {
      throw new Error('Usage: node verify-installed-bundle.mjs --profile-dir PATH --mock PATH')
    }
    values[flag.slice(2)] = value
  }
  return values
}

const args = parseArgs(process.argv.slice(2))
if (!args['profile-dir'] || !args.mock) {
  throw new Error('Usage: node verify-installed-bundle.mjs --profile-dir PATH --mock PATH')
}

const profileDir = path.resolve(args['profile-dir'])
const mockPath = path.resolve(args.mock)
const entryPath = path.join(profileDir, 'node_modules', '@muqing-kg', 'smart-search-dsh', 'index.js')
assert.ok(fs.existsSync(entryPath), `Installed bundle entry was not found: ${entryPath}`)
assert.ok(fs.existsSync(mockPath), `Mock Smart Search program was not found: ${mockPath}`)

const bundle = await import(pathToFileURL(entryPath).href)
assert.equal(bundle.name, 'smart-search-dsh')
assert.deepEqual(bundle.inject, ['tools'])

const registered = []
const disposed = []
const managerRoutes = []
let effectDisposer
await bundle.apply(
  {
    tools: {
      register: (tool) => {
        registered.push(tool)
        return () => disposed.push(tool.name)
      },
    },
    inject: (names, callback) => {
      assert.deepEqual(names, ['webServer'])
      return callback({
        get: (key) => key === 'webServer' ? {
          register: (route) => {
            assert.equal(route.kind, 'prefix')
            assert.equal(route.path, '/api/smart-search')
            managerRoutes.push(route.path)
            return () => managerRoutes.push('disposed')
          },
        } : undefined,
      })
    },
    effect: (callback) => {
      effectDisposer = callback()
    },
  },
  {
    executable: process.execPath,
    executableArgs: [mockPath],
    timeoutMs: 3_000,
    maxOutputBytes: 65_536,
  },
)

assert.deepEqual(
  registered.map((tool) => tool.name),
  [
    'smart_search_search',
    'smart_search_fetch',
    'smart_search_route',
    'smart_search_deep',
    'smart_search_research',
    'smart_search_map',
    'smart_search_exa_search',
    'smart_search_zhipu_search',
    'smart_search_context7_docs',
    'smart_search_doctor',
    'smart_search_exa_similar',
    'smart_search_zhipu_mcp_search',
    'smart_search_zhipu_mcp_reader',
    'smart_search_zhipu_mcp_search_doc',
    'smart_search_zhipu_mcp_repo_structure',
    'smart_search_zhipu_mcp_read_file',
    'smart_search_anysearch_domains',
    'smart_search_anysearch_search',
    'smart_search_anysearch_extract',
    'smart_search_anysearch_batch',
    'smart_search_sciverse_catalog',
    'smart_search_sciverse_search',
    'smart_search_sciverse_semantic',
    'smart_search_sciverse_read',
    'smart_search_sciverse_relations',
    'smart_search_context7_library',
  ],
)

const searchTool = registered.find((tool) => tool.name === 'smart_search_search')
assert.ok(searchTool, 'Installed bundle did not register smart_search_search')
const result = await searchTool.execute({ query: 'isolated mock search' }, { signal: new AbortController().signal })
assert.equal(result.ok, true)
assert.equal(result.result.command, 'search')
assert.equal(result.result.input, 'isolated mock search')

const doctorTool = registered.find((tool) => tool.name === 'smart_search_doctor')
assert.ok(doctorTool, 'Installed bundle did not register smart_search_doctor')
const doctorResult = await doctorTool.execute({}, { signal: new AbortController().signal })
assert.equal(doctorResult.ok, true)
assert.equal(doctorResult.result.command, 'doctor')

// Exercise every registered tool through the installed bundle and its packaged catalog.
const samples = {
  query: 'Python asyncio docs', queries: ['Python asyncio docs', 'Python typing docs'],
  url: 'https://example.com/docs', library_id: '/python/cpython', repo: 'python/cpython',
  path: 'README.rst', name: 'Python', doc_id: 'paper-123', unique_id: 'unique-123',
}
for (const tool of registered) {
  const input = {}
  for (const name of tool.parameters.required ?? []) input[name] = samples[name]
  if (tool.name.endsWith('_deep') || tool.name.endsWith('_research')) input.budget = 'quick'
  const value = await tool.execute(input, { signal: new AbortController().signal })
  assert.equal(value.ok, true, `Installed tool failed: ${tool.name}`)
}
assert.equal(typeof effectDisposer, 'function')
effectDisposer()
assert.deepEqual(disposed, [...registered].reverse().map((tool) => tool.name))
assert.deepEqual(managerRoutes, ['/api/smart-search'])
console.log(JSON.stringify({ ok: true, registeredTools: registered.map((tool) => tool.name), managementRoute: managerRoutes[0] }))
