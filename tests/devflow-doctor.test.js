'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')
const { main, doctor } = require('../bin/devflow-state')

const repo = path.join(__dirname, '..')
const fakeEnv = (code = 0, stdout = '') => {
  const calls = []
  return { calls, vars: {}, run(cmd, args) { calls.push([cmd, ...args]); return { code, stdout, stderr: '' } } }
}
// A plugin root copy holding only what doctor reads.
function pluginCopy() {
  const root = tmpdir('doctor-')
  for (const p of ['bin/devflow-state', '.claude-plugin', '.codex-plugin', 'hooks', 'skills/devflow'])
    fs.cpSync(path.join(repo, p), path.join(root, p), { recursive: true })
  return root
}
const snapshot = root => fs.readdirSync(root, { recursive: true }).sort()
  .map(f => { const s = fs.statSync(path.join(root, f)); return `${f} ${s.size} ${s.mtimeMs}` })

test('doctor: this repository passes every check without a network call', () => {
  const env = fakeEnv()
  const r = main(['doctor'], () => '', env)
  assert.equal(r.code, 0, r.out)
  assert.deepEqual(r.out.split('\n').map(l => l.split(':')[0]),
    ['ok node', 'ok tool', 'ok hooks', 'ok skills', 'skip gh'])
  assert.match(r.out, /^ok hooks: \d+ commands registered in the plugin, files present: hooks\/devflow-hook\.js$/m)
  assert.match(r.out, /estimate/)
  assert.deepEqual(env.calls, [], 'no gh or git call without --gh')
})

test('doctor: a hook command naming a missing file fails, and doctor writes nothing', () => {
  const root = pluginCopy()
  const hooksFile = path.join(root, 'hooks', 'hooks.json')
  const hooks = JSON.parse(fs.readFileSync(hooksFile, 'utf8'))
  hooks.hooks.Stop[0].hooks[0].command = "node \"${CLAUDE_PLUGIN_ROOT}/hooks/gone.js\""
  fs.writeFileSync(hooksFile, JSON.stringify(hooks))
  const before = snapshot(root)
  const r = doctor(fakeEnv(), [], { root })
  assert.equal(r.code, 1)
  assert.match(r.out, /^fail hooks: missing hooks\/gone\.js$/m)
  assert.deepEqual(snapshot(root), before, 'no file added, removed or touched')
})

test('doctor: hook commands naming no readable plugin-root file warn instead of passing', () => {
  const root = pluginCopy()
  const hooksFile = path.join(root, 'hooks', 'hooks.json')
  const hooks = JSON.parse(fs.readFileSync(hooksFile, 'utf8'))
  for (const m of Object.values(hooks.hooks).flat()) for (const h of m.hooks) h.command = 'node hooks\\devflow-hook.js'
  fs.writeFileSync(hooksFile, JSON.stringify(hooks))
  const r = doctor(fakeEnv(), [], { root })
  assert.equal(r.code, 0)
  assert.match(r.out, /^warn hooks: \d+ commands registered, but none names a plugin-root file this check can read$/m)
  fs.writeFileSync(hooksFile, JSON.stringify({ hooks: {} }))
  assert.match(doctor(fakeEnv(), [], { root }).out, /^warn hooks: hooks\/hooks\.json registers no command$/m)
  for (const code of [null, 'ENOENT']) assert.match(doctor(fakeEnv(code), ['--gh'], { root }).out, /^fail gh: gh could not be run; install GitHub CLI$/m)
})

test('doctor: Node below the minimum and a missing manifest fail', () => {
  const root = pluginCopy()
  fs.rmSync(path.join(root, '.codex-plugin', 'plugin.json'))
  const r = doctor(fakeEnv(), [], { root, minNode: 99 })
  assert.equal(r.code, 1)
  assert.match(r.out, /^fail node: .*minimum 99/m)
  assert.match(r.out, /^fail tool: \.codex-plugin[\\/]plugin\.json is missing/m)
})

test('doctor --gh: calls gh once and never prints its output', () => {
  const token = 'gho_' + 'A'.repeat(36)
  for (const code of [0, 1]) {
    const env = fakeEnv(code, `Logged in\n  - Token: ${token}\n`)
    const r = main(['doctor', '--gh'], () => '', env)
    assert.deepEqual(env.calls, [['gh', 'auth', 'status', '--hostname', 'github.com']])
    assert.match(r.out, code ? /^fail gh: /m : /^ok gh: /m)
    assert.equal(r.code, code)
    assert.ok(!r.out.includes('gho_') && !r.out.includes('Token'), 'no token-like value')
  }
  assert.equal(main(['doctor', '--bad'], () => '', fakeEnv()).code, 2)
})
