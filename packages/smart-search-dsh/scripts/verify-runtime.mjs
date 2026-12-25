import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

function packageRootFromArgs(argv) {
  let value = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  for (let index = 0; index < argv.length; index += 2) {
    if (argv[index] !== '--package-root' || argv[index + 1] === undefined) {
      throw new Error('Usage: node verify-runtime.mjs [--package-root PATH]')
    }
    value = path.resolve(argv[index + 1])
  }
  return value
}

const packageRoot = packageRootFromArgs(process.argv.slice(2))
const { BUNDLED_EXECUTABLE, normalizeConfig } = await import(pathToFileURL(path.join(packageRoot, 'src', 'config.js')).href)
const { runSmartSearchCli } = await import(pathToFileURL(path.join(packageRoot, 'src', 'runner.js')).href)

assert.ok(fs.statSync(BUNDLED_EXECUTABLE).isFile(), `Bundled runtime is missing ${BUNDLED_EXECUTABLE}`)
const version = spawnSync(BUNDLED_EXECUTABLE, ['--version'], { encoding: 'utf8', windowsHide: true })
assert.equal(version.status, 0, version.stderr)
assert.match(version.stdout.trim(), /^smart-search \d+\.\d+\.\d+$/)

const savedPath = process.env.Path
const savedPathUpper = process.env.PATH
process.env.Path = ''
process.env.PATH = ''
let result
try {
  result = await runSmartSearchCli({
    command: 'route',
    input: 'Smart Search bundled runtime check',
    config: normalizeConfig({ timeoutMs: 30_000 }),
  })
} finally {
  if (savedPath === undefined) delete process.env.Path
  else process.env.Path = savedPath
  if (savedPathUpper === undefined) delete process.env.PATH
  else process.env.PATH = savedPathUpper
}

assert.equal(result.ok, true, JSON.stringify(result))
assert.equal(result.result.ok, true)
assert.equal(result.result.query, 'Smart Search bundled runtime check')
assert.equal(result.result.executed_search, false)
console.log(`Bundled Smart Search runtime passed: ${version.stdout.trim()}; ${BUNDLED_EXECUTABLE}`)
