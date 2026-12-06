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
  // #331: finding the main tree for the stages check takes local Git reads only.
  assert.ok(env.calls.every(([cmd, sub]) => cmd === 'git' && ['rev-parse', 'branch', 'remote'].includes(sub)), 'no gh call and only local git reads without --gh')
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

test('doctor: an oversized manifest, hook config or skill file fails before its content is read (#326)', t => {
  const big = p => fs.writeFileSync(p, JSON.stringify({ hooks: {}, pad: 'x'.repeat(1 << 20) }))
  const root = pluginCopy()
  const oversized = [path.join(root, '.codex-plugin', 'plugin.json'), path.join(root, 'hooks', 'hooks.json'),
    path.join(root, 'skills', 'devflow', 'references', 'plan.md')]
  big(oversized[0])
  big(oversized[1])
  fs.appendFileSync(oversized[2], 'x'.repeat(1 << 20))
  // Every way to reach a file's bytes goes through an open or a whole-file read: none may touch an oversized file.
  const touched = []
  const seen = new Set()
  for (const name of ['openSync', 'readFileSync', 'createReadStream']) {
    const real = fs[name]
    t.mock.method(fs, name, (p, ...rest) => {
      if (typeof p === 'string') seen.add(path.resolve(p))
      if (typeof p === 'string' && oversized.some(o => path.resolve(o) === path.resolve(p))) touched.push(`${name} ${p}`)
      return real.call(fs, p, ...rest)
    })
  }
  const r = doctor(fakeEnv(), [], { root })
  t.mock.restoreAll()
  assert.ok(seen.has(path.resolve(root, '.claude-plugin', 'plugin.json')), 'the spy sees the reads of files within the limit')
  assert.deepEqual(touched, [], 'refused by size before any content read')
  assert.equal(r.code, 1)
  assert.match(r.out, /^fail tool: \.codex-plugin[\\/]plugin\.json is missing, not JSON or not a plain file of at most 1 MiB/m)
  assert.match(r.out, /^fail hooks: hooks\/hooks\.json is missing, over 1 MiB or not a hooks object$/m)
  assert.match(r.out, /^fail skills: not a plain file of at most 1 MiB: skills\/devflow\/references\/plan\.md$/m)
})

test('doctor: a FIFO in place of a manifest or skill file fails instead of hanging (#326)', { skip: process.platform === 'win32' && 'no FIFOs on Windows' }, () => {
  const { spawnSync } = require('node:child_process')
  const root = pluginCopy()
  for (const p of ['.claude-plugin/plugin.json', 'skills/devflow/SKILL.md']) {
    fs.rmSync(path.join(root, p))
    assert.equal(spawnSync('mkfifo', [path.join(root, p)]).status, 0)
  }
  const r = doctor(fakeEnv(), [], { root })
  assert.equal(r.code, 1)
  assert.match(r.out, /^fail tool: \.claude-plugin\/plugin\.json is missing/m)
  assert.match(r.out, /^fail skills: /m)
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
    assert.deepEqual(env.calls.filter(([cmd]) => cmd !== 'git'), [['gh', 'auth', 'status', '--hostname', 'github.com']])
    assert.match(r.out, code ? /^fail gh: /m : /^ok gh: /m)
    assert.equal(r.code, code)
    assert.ok(!r.out.includes('gho_') && !r.out.includes('Token'), 'no token-like value')
  }
  assert.equal(main(['doctor', '--bad'], () => '', fakeEnv()).code, 2)
})

// #331: Issue ledgers that still hold an old or unknown stage, read as every ledger read is.
function stagesRepo(ledgers) {
  const root = fs.realpathSync(tmpdir('doctor-stages-'))
  fs.writeFileSync(path.join(root, '.devflow.json'), '{}')
  for (const [dir, value] of Object.entries(ledgers)) {
    const folder = path.join(root, '.work', 'devflow', ...dir.split('/'))
    fs.mkdirSync(folder, { recursive: true })
    if (value === 'folder') fs.mkdirSync(path.join(folder, 'ledger.json'))
    else fs.writeFileSync(path.join(folder, 'ledger.json'), typeof value === 'string' ? value : JSON.stringify(value))
  }
  const git = path.join(root, '.git')
  const env = { calls: [], vars: {}, run(cmd, args) {
    env.calls.push([cmd, ...args])
    if (cmd === 'git' && args[0] === 'rev-parse' && args.at(-1) === '--show-toplevel') return { code: 0, stdout: `${git}\n${git}\n${root}\n`, stderr: '' }
    return { code: 0, stdout: '', stderr: '' }
  } }
  return { root, env, doctor: () => main(['doctor'], () => '', env, root) }
}

test('doctor warns on Issue ledgers holding old or unknown stages, within its read bounds (#331)', t => {
  const { root, env, doctor } = stagesRepo({
    i1: { stage: 'review' }, i2: { stage: 'build' }, i3: { stage: 'qa' }, i10: { stage: 'ship' }, i4: { notes: [] }, i11: { stage: 'plan' },
    'archive/i9': { stage: 'review' }, i6: 'folder', i7: JSON.stringify({ stage: 'review', pad: 'x'.repeat(2 * 1024 * 1024) }), i8: '{broken',
  })
  const before = snapshot(root)
  const ledgerOf = n => path.resolve(root, '.work', 'devflow', n, 'ledger.json')
  const touched = new Set()
  for (const name of ['openSync', 'readFileSync', 'createReadStream']) {
    const real = fs[name]
    t.mock.method(fs, name, (p, ...rest) => {
      if (typeof p === 'string') touched.add(path.resolve(p))
      return real.call(fs, p, ...rest)
    })
  }
  const r = doctor()
  t.mock.restoreAll()
  assert.ok(touched.has(ledgerOf('i1')), 'the spy sees ledgers within the limit read')
  assert.ok(!touched.has(ledgerOf('i7')), 'the oversized ledger is refused by size before any open')
  assert.ok(!touched.has(ledgerOf('archive/i9')), 'the archive is not read')
  assert.equal(r.code, 0, r.out)
  assert.deepEqual(r.out.split('\n').filter(l => l.startsWith('warn stages')), [
    'warn stages: i1 ledger stage: test (stored as review, an old name; rewrite it with ledger-update)',
    'warn stages: i3 ledger stage: unknown (stored as qa)',
    'warn stages: i10 ledger stage: deploy (stored as ship, an old name; rewrite it with ledger-update)',
  ])
  assert.doesNotMatch(r.out, /^ok stages/m)
  assert.deepEqual(snapshot(root), before, 'no file added, removed or touched')
  assert.ok(env.calls.every(([cmd]) => cmd === 'git'))
})

test('doctor reads at most 200 Issue ledgers and reports none outside a configured repository (#331)', () => {
  const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`i${i + 1}`, { stage: 'build' }]))
  const { root, doctor } = stagesRepo({ ...many, i200: { stage: 'learn' }, i201: { stage: 'review' } })
  assert.deepEqual(doctor().out.split('\n').filter(l => /^\w+ stages:/.test(l)),
    ['warn stages: i200 ledger stage: maintain (stored as learn, an old name; rewrite it with ledger-update)'])
  fs.rmSync(path.join(root, '.work', 'devflow', 'i200'), { recursive: true })
  assert.match(doctor().out, /^warn stages: i201 ledger stage: test /m, 'the 200th ledger by number is read')
  fs.rmSync(path.join(root, '.work', 'devflow', 'i201'), { recursive: true })
  assert.match(doctor().out, /^ok stages: no Issue ledger holds an old or unknown stage \(199 read\)$/m)
  fs.rmSync(path.join(root, '.devflow.json'))
  assert.doesNotMatch(doctor().out, /^\w+ stages:/m)
})
