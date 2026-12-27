'use strict'
// Issue #16: test runs leave nothing behind in the OS temp folder.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

test('a test process removes its temporary folders when it exits, git repositories included', () => {
  const script = `const t = require(${JSON.stringify(path.join(__dirname, 'tmpdir.js'))});` +
    `const d = t('x-'); require('fs').mkdirSync(require('path').join(d, 'a', 'b'), { recursive: true });` +
    `require('child_process').spawnSync('git', ['init', '-q'], { cwd: d });` +
    `require('fs').writeFileSync(require('path').join(d, 'a', 'b', 'f'), 'x'); process.stdout.write(t.root)`
  const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.ok(r.stdout.length > 0)
  assert.equal(fs.existsSync(r.stdout), false, 'the per-process folder is gone')
})

if (process.platform === 'win32') test('Windows fixtures can run both shells with only the Git wrapper on PATH', () => {
  const exec = spawnSync('git', ['--exec-path'], { encoding: 'utf8' })
  assert.equal(exec.status, 0, exec.stderr)
  const cmd = path.resolve(exec.stdout.trim(), '../../../cmd')
  const env = { ...process.env }
  env[Object.keys(env).find(k => k.toUpperCase() === 'PATH')] = cmd + ';' + path.join(process.env.SystemRoot, 'System32')
  const script = `require('./tmpdir').useGitShell()
    for (const shell of ['sh', 'bash']) require('node:child_process').execFileSync(shell, ['-c', 'cat </dev/null'])`
  const r = spawnSync(process.execPath, ['-e', script], { cwd: __dirname, env, encoding: 'utf8', timeout: 15000 })
  assert.equal(r.status, 0, r.stderr)
})

test('no test file makes folders in the OS temp folder directly', () => {
  for (const dir of [__dirname, path.join(__dirname, '..', 'evals', 'tests')]) {
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js') && !['tmpdir.js', 'tmpdir.test.js'].includes(n))) {
      assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /os\.tmpdir\(\)/, `${f} uses os.tmpdir(); use require('./tmpdir') from tests/`)
    }
  }
})

test('fixtures discard inherited Git context before any git operation (#53 follow-up)', () => {
  const script = `require(${JSON.stringify(path.join(__dirname, 'tmpdir.js'))});` +
    `process.stdout.write(JSON.stringify(Object.keys(process.env).filter(k => k.startsWith('GIT_'))))`
  const r = spawnSync(process.execPath, ['-e', script], {
    encoding: 'utf8', timeout: 10000,
    env: {...process.env, GIT_DIR: 'fixture-git-dir', GIT_COMMON_DIR: 'fixture-common-dir', GIT_INDEX_FILE: 'fixture-index'},
  })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [])
})
