import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createSmartSearchTools, SMART_SEARCH_TOOL_NAMES } from '../src/tools.js'
import { SMART_SEARCH_COMMAND_CATALOG } from '../src/tool-catalog.js'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mockSmartSearch = path.join(packageRoot, 'scripts', 'mock-smart-search.mjs')

function capture(configInput = {}) {
  const requests = []
  const tools = createSmartSearchTools(configInput, (definition) => definition, async (request) => {
    requests.push(request)
    return { ok: true, command: request.command, result: { ok: true, command: request.command } }
  })
  return { tools, requests }
}

function toolByName(tools, name) {
  const tool = tools.find((candidate) => candidate.name === name)
  assert.ok(tool, `expected ${name} tool`)
  return tool
}

test('every desktop catalog action has a complete model-facing schema', () => {
  const { tools } = capture()
  assert.equal(tools.length, 26)
  assert.equal(new Set(SMART_SEARCH_TOOL_NAMES).size, 26)
  for (const [index, tool] of tools.entries()) {
    const entry = SMART_SEARCH_COMMAND_CATALOG[index]
    const fields = entry.fields.filter((field) => field.name !== 'output' && field.name !== 'evidence_dir')
    assert.equal(tool.name, 'smart_search_' + entry.id.replaceAll('-', '_'))
    assert.deepEqual(Object.keys(tool.parameters), fields.map((field) => field.name))
    assert.equal(tool.parameters.output, undefined)
    assert.equal(tool.output.schema.type, 'json')
    assert.deepEqual(tool.output.render({}, { ok: true }), [{ type: 'text', text: '{"ok":true}' }])
    assert.equal(typeof tool.description, 'string')
    assert.ok(tool.description.length > 20)
    for (const field of fields) {
      const schema = tool.parameters[field.name]
      assert.equal(schema.required === true, field.required)
      if (field.multiple) assert.equal(schema.type, 'array')
      else if (field.kind === 'bool') assert.equal(schema.type, 'boolean')
      else if (field.kind === 'int') assert.equal(schema.type, 'integer')
      else if (field.kind === 'float') assert.equal(schema.type, 'number')
      else assert.equal(schema.type, 'string')
      if (field.kind === 'choice') assert.deepEqual(schema.enum, field.choices)
    }
  }
})

test('provider catalog, repository, batch, and academic inputs preserve positional boundaries', async () => {
  const { tools, requests } = capture()
  const cases = [
    ['smart_search_context7_library', { name: 'React', query: 'hooks' }, ['React', 'hooks'], []],
    ['smart_search_zhipu_mcp_search_doc', { repo: 'facebook/react', query: 'hooks' }, ['facebook/react', 'hooks'], []],
    ['smart_search_zhipu_mcp_repo_structure', { repo: 'facebook/react' }, ['facebook/react'], []],
    ['smart_search_zhipu_mcp_read_file', { repo: 'facebook/react', path: 'packages/react/README.md' }, ['facebook/react', 'packages/react/README.md'], []],
    ['smart_search_anysearch_batch', { queries: ['first question', 'second question'], max_results: 5 }, ['first question', 'second question'], ['--max-results', '5']],
    ['smart_search_sciverse_search', { query: 'graph neural networks', collection: 'papers', year_from: 2024 }, ['graph neural networks'], ['--collection', 'papers', '--year-from', '2024']],
    ['smart_search_sciverse_read', { doc_id: 'paper-123' }, ['paper-123'], []]
  ]
  for (const [name, args, positionals, extraArgs] of cases) {
    const result = await toolByName(tools, name).execute(args, {})
    assert.equal(result.ok, true, name)
    const request = requests.at(-1)
    assert.equal(request.command, result.command)
    assert.deepEqual(request.positionals, positionals, name)
    assert.deepEqual(request.extraArgs, extraArgs, name)
  }
})

test('routing and provider parameters map to public CLI flags without a shell', async () => {
  const { tools, requests } = capture()
  const exa = await toolByName(tools, 'smart_search_exa_search').execute({
    query: 'trusted AI research',
    num_results: 3,
    search_type: 'neural',
    include_text: true,
    include_highlights: false,
    include_domains: ['arxiv.org', 'acm.org'],
    exclude_domains: ['example.com'],
    category: 'research paper'
  }, {})
  assert.equal(exa.ok, true)
  assert.deepEqual(requests.at(-1).extraArgs, [
    '--num-results', '3', '--search-type', 'neural', '--include-text',
    '--include-domains', 'arxiv.org', 'acm.org', '--exclude-domains', 'example.com', '--category', 'research paper'
  ])
  const anysearch = await toolByName(tools, 'smart_search_anysearch_search').execute({
    query: 'quarterly results',
    domain: 'finance',
    param: ['period=q3', 'currency=USD'],
    max_results: 10
  }, {})
  assert.equal(anysearch.ok, true)
  assert.deepEqual(requests.at(-1).extraArgs, [
    '--domain', 'finance', '--param', 'period=q3', '--param', 'currency=USD', '--max-results', '10'
  ])
})

test('catalog tools reject unknown, malformed, and conflicting inputs before execution', async () => {
  const { tools, requests } = capture()
  const cases = [
    ['smart_search_exa_search', { query: 'x', output: 'leak.txt' }],
    ['smart_search_exa_search', { query: 'x', num_results: '3' }],
    ['smart_search_exa_search', { query: 'x', search_type: 'semantic' }],
    ['smart_search_search', { query: 'x', stream: true, no_stream: true }],
    ['smart_search_anysearch_batch', { queries: [] }],
    ['smart_search_anysearch_batch', { queries: ['ok', 2] }],
    ['smart_search_exa_similar', { url: 'file:///private.txt' }],
    ['smart_search_zhipu_mcp_reader', { url: 'https://user:password@example.com/' }],
    ['smart_search_anysearch_extract', { url: 'not a url' }],
    ['smart_search_sciverse_relations', {}],
    ['smart_search_context7_library', { name: '   ' }]
  ]
  for (const [name, args] of cases) {
    const result = await toolByName(tools, name).execute(args, {})
    assert.equal(result.ok, false, name + ' ' + JSON.stringify(args))
    assert.equal(result.error.code, 'SMART_SEARCH_INVALID_INPUT', name)
  }
  assert.equal(requests.length, 0)
})

test('explicit search timeout is passed once while omitted timeout keeps the configured budget', async () => {
  const config = { executable: process.execPath, executableArgs: [mockSmartSearch], timeoutMs: 3_000, maxOutputBytes: 65_536 }
  const tools = createSmartSearchTools(config, (definition) => definition)
  const search = toolByName(tools, 'smart_search_search')
  const explicit = await search.execute({ query: 'timeout check', timeout: 12 }, {})
  assert.equal(explicit.ok, true)
  const args = explicit.result.args
  assert.equal(args.filter((value) => value === '--timeout').length, 1)
  assert.equal(args[args.indexOf('--timeout') + 1], '12')
  const implicit = await search.execute({ query: 'default timeout' }, {})
  assert.equal(implicit.ok, true)
  assert.equal(implicit.result.args.filter((value) => value === '--timeout').length, 1)
  assert.equal(implicit.result.args[implicit.result.args.indexOf('--timeout') + 1], '2.7')
})
