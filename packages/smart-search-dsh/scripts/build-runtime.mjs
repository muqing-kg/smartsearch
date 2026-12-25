import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repositoryRoot = path.resolve(packageRoot, '..', '..')
const runId = `${process.pid}-${randomUUID()}`
const artifacts = path.join(repositoryRoot, '.desktop-artifacts')
const resultFile = path.join(artifacts, `smart-search-runtime-build-${runId}.json`)
const recordFile = path.join(artifacts, 'smart-search-runtime-build.json')
const runtimeRoot = path.join(packageRoot, 'runtime', 'smart-search')
const executable = path.join(runtimeRoot, 'smart-search.exe')

const pythonCandidates = [
  process.env.SMART_SEARCH_BUILD_PYTHON,
  path.join(repositoryRoot, '.venv', 'Scripts', 'python.exe'),
  path.join(repositoryRoot, '.venv', 'bin', 'python'),
].filter(Boolean)
const python = pythonCandidates.find((candidate) => fs.existsSync(candidate)) ?? 'python'

fs.mkdirSync(path.dirname(resultFile), { recursive: true })
const build = spawnSync(
  python,
  [path.join(repositoryRoot, 'desktop', 'scripts', 'build_backend.py'), '--smoke', '--result-file', resultFile],
  { cwd: repositoryRoot, stdio: 'inherit', windowsHide: true },
)
if (build.error) {
  throw build.error
}
assert.equal(build.status, 0, `Smart Search runtime build exited with ${build.status ?? 'no status'}`)

const result = JSON.parse(fs.readFileSync(resultFile, 'utf8'))
assert.equal(result.protocol_smoke, 'passed')
fs.mkdirSync(path.dirname(runtimeRoot), { recursive: true })
const staging = `${runtimeRoot}.staging-${runId}`
const previous = `${runtimeRoot}.previous-${runId}`
let movedPrevious = false
try {
  fs.cpSync(result.bundle_directory, staging, { recursive: true, errorOnExist: true, force: false })
  assert.ok(fs.statSync(path.join(staging, 'smart-search.exe')).isFile(), 'Fresh runtime staging is incomplete')
  if (fs.existsSync(runtimeRoot)) {
    fs.renameSync(runtimeRoot, previous)
    movedPrevious = true
  }
  try {
    fs.renameSync(staging, runtimeRoot)
  } catch (error) {
    if (movedPrevious) {
      fs.renameSync(previous, runtimeRoot)
      movedPrevious = false
    }
    throw error
  }
  if (movedPrevious) fs.rmSync(previous, { recursive: true, force: true })
} finally {
  fs.rmSync(staging, { recursive: true, force: true })
  if (fs.existsSync(previous) && fs.existsSync(runtimeRoot)) fs.rmSync(previous, { recursive: true, force: true })
}
assert.ok(fs.statSync(executable).isFile(), `Bundled runtime is missing ${executable}`)
function runtimeDigest(root) {
  const hash = createHash('sha256')
  const files = []
  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name)
      if (entry.isDirectory()) visit(full)
      else if (entry.isFile()) files.push(full)
    }
  }
  visit(root)
  files.sort((left, right) => path.relative(root, left).localeCompare(path.relative(root, right)))
  for (const file of files) {
    const relative = path.relative(root, file).split(path.sep).join('/')
    hash.update(relative + '\0')
    hash.update(fs.readFileSync(file))
    hash.update('\0')
  }
  return hash.digest('hex')
}
const latest = {
  ...result,
  executable_sha256: createHash('sha256').update(fs.readFileSync(executable)).digest('hex'),
  runtime_tree_sha256: runtimeDigest(runtimeRoot),
}
const recordStaging = `${recordFile}.${runId}.tmp`
fs.writeFileSync(recordStaging, JSON.stringify(latest, null, 2) + '\n')
fs.renameSync(recordStaging, recordFile)
fs.rmSync(resultFile, { force: true })
console.log(`Bundled Smart Search runtime built at ${executable}`)
