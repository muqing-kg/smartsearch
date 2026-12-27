import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { createSmartSearchTools } from '../src/tools.js'
import { SMART_SEARCH_COMMAND_CATALOG } from '../src/tool-catalog.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const venvPython = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const python = process.env.SMART_SEARCH_TEST_PYTHON
  ? path.resolve(root, process.env.SMART_SEARCH_TEST_PYTHON)
  : (fs.existsSync(venvPython) ? venvPython : undefined)
const pythonEnv = { ...process.env, PYTHONPATH: path.join(root, 'src'), PYTHONUTF8: '1' }

test('all tool argument vectors match the real repository CLI parser', { skip: !python && 'No Python interpreter found; set SMART_SEARCH_TEST_PYTHON to enable real CLI contract tests' }, async () => {
  const tools = createSmartSearchTools({
    executable: process.execPath,
    executableArgs: [path.join(root, 'packages/smart-search-dsh/scripts/mock-smart-search.mjs')],
    timeoutMs: 5000,
  }, d => d)
  const vectors = []
  const samples = {
    query: 'Python async 中文', queries: ['Python async 中文', 'second query'],
    url: 'https://example.com/docs', library_id: '/python/cpython', repo: 'facebook/react',
    path: 'README.md', name: 'Python', doc_id: 'paper-123', unique_id: 'unique-123'
  }
  for (const [index, tool] of tools.entries()) {
    const entry = SMART_SEARCH_COMMAND_CATALOG[index]
    const args = Object.fromEntries(entry.fields.filter(field => field.required).map(field => [field.name, samples[field.name]]))
    for (const budget of /_(deep|research)$/.test(tool.name) ? [undefined, 'quick', 'standard', 'deep'] : [undefined]) {
      const result = await tool.execute({ ...args, ...(budget ? { budget } : {}) }, {})
      assert.equal(result.ok, true, tool.name)
      vectors.push([result.command, ...(result.result.input === '' ? [] : [result.result.input]), ...result.result.args])
    }
  }
  const code = `import json,sys\nfrom smart_search.cli import build_parser\np=build_parser()\nrows=[vars(p.parse_args(a)) for a in json.load(sys.stdin)]\nprint(json.dumps(rows))`.replaceAll('\\n', '\n')
  const result = spawnSync(python, ['-c', code], {
    input: JSON.stringify(vectors), encoding: 'utf8', shell: false, windowsHide: true,
    timeout: 30000, env: pythonEnv,
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  const parsed = JSON.parse(result.stdout)
  assert.equal(parsed.length, 32)
  const docs = parsed.find(row => row.command === 'context7-docs')
  assert.equal(docs.library_id, '/python/cpython')
  assert.equal(docs.query, 'Python async 中文')
  const resolvedLibrary = parsed.find(row => row.command === 'context7-library')
  assert.equal(resolvedLibrary.name, 'Python')
  const batch = parsed.find(row => row.command === 'anysearch-batch')
  assert.deepEqual(batch.queries, ['Python async 中文', 'second query'])
  for (const command of ['deep', 'research']) {
    assert.deepEqual(parsed.filter(row => row.command === command).slice(1).map(row => row.budget), ['quick', 'standard', 'deep'])
  }
})

test('the plugin catalog matches the Python command catalog', { skip: !python && 'No Python interpreter found; set SMART_SEARCH_TEST_PYTHON to enable real catalog contract tests' }, () => {
  const code = 'import json\nfrom smart_search.desktop_catalog import command_catalog\nprint(json.dumps(command_catalog(), ensure_ascii=False))'
  const result = spawnSync(python, ['-c', code], {
    encoding: 'utf8', shell: false, windowsHide: true, timeout: 30000,
    env: { ...pythonEnv, SMART_SEARCH_LANGUAGE: 'en' },
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  const pythonById = new Map(JSON.parse(result.stdout).map(entry => [entry.id, entry]))
  // The plugin hides output files, keeps its own --compact injection, and never exposes evidence_dir to the model.
  const excluded = new Set(['output', 'compact', 'evidence_dir'])
  for (const entry of SMART_SEARCH_COMMAND_CATALOG) {
    const pythonEntry = pythonById.get(entry.id)
    assert.ok(pythonEntry, entry.id)
    const fields = entry.fields.filter(field => !excluded.has(field.name))
    const pythonFields = pythonEntry.fields.filter(field => !excluded.has(field.name))
    assert.deepEqual(fields.map(field => field.name).sort(), pythonFields.map(field => field.name).sort(), entry.id + ' fields')
    for (const field of fields) {
      const other = pythonFields.find(item => item.name === field.name)
      assert.deepEqual(
        [field.flags, field.kind, field.choices, field.required, field.default, field.multiple, field.nargs],
        [other.flags, other.kind, other.choices, other.required, other.default, other.multiple, other.nargs],
        entry.id + '.' + field.name,
      )
    }
  }
})
