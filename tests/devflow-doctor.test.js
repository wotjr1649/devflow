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
  for (const p of ['bin/devflow-state', '.claude-plugin', '.codex-plugin', 'hooks', 'skills'])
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
    ['ok node', 'ok tool', 'ok hooks', 'ok skills', 'ok layout', 'skip gh'])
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
    path.join(root, 'skills', 'devflow-plan', 'SKILL.md')]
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
  assert.match(r.out, /^fail skills: missing or not a plain file of at most 1 MiB: skills\/devflow-plan\/SKILL\.md$/m)
})

// #348 R6: the entry, Delegation and each stage skill are required; a stage file left in the entry's references/ (an older
// version mixed in) or an estimate over 135% of a unit's cap warns.
test('doctor: a missing stage skill fails; an old stage file in references/ or an oversized unit warns (#348)', () => {
  const missing = pluginCopy()
  fs.rmSync(path.join(missing, 'skills', 'devflow-test'), { recursive: true })
  assert.match(doctor(fakeEnv(), [], { root: missing }).out, /^fail skills: missing or not a plain file of at most 1 MiB: skills\/devflow-test\/SKILL\.md$/m)
  const mixed = pluginCopy()
  fs.writeFileSync(path.join(mixed, 'skills', 'devflow', 'references', 'build.md'), '# Build\n')
  const m = doctor(fakeEnv(), [], { root: mixed })
  assert.match(m.out, /^warn skills: the devflow skill's references folder holds build\.md: an older version is mixed in/m)
  const big = pluginCopy()
  fs.appendFileSync(path.join(big, 'skills', 'devflow-maintain', 'SKILL.md'), 'x'.repeat(4 * 400))
  assert.match(doctor(fakeEnv(), [], { root: big }).out, /^warn skills: estimate over 135% of its cap \(characters \/ 4\): skills\/devflow-maintain\/SKILL\.md$/m)
  assert.match(doctor(fakeEnv(), [], { root: pluginCopy() }).out, /^ok skills: 10 files; estimates within 135% of caps/m, 'counterexample: an intact copy')
  // #378: both references are required, and only they may sit in references/.
  const noRef = pluginCopy()
  fs.rmSync(path.join(noRef, 'skills', 'devflow', 'references', 'assigned-change.md'))
  assert.match(doctor(fakeEnv(), [], { root: noRef }).out, /^fail skills: missing or not a plain file of at most 1 MiB: skills\/devflow\/references\/assigned-change\.md$/m)
  const third = pluginCopy()
  fs.writeFileSync(path.join(third, 'skills', 'devflow', 'references', 'notes.md'), '# Notes\n')
  assert.match(doctor(fakeEnv(), [], { root: third }).out, /^warn skills: the devflow skill's references folder holds notes\.md/m)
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

// #331: Issue ledgers that hold an unknown stage, the pre-#331 names included (#333), read as every ledger read is.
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

test('doctor warns on Issue ledgers holding unknown stages, within its read bounds (#331, #333)', t => {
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
    'warn stages: i1 ledger stage: unknown (stored as review)',
    'warn stages: i3 ledger stage: unknown (stored as qa)',
    'warn stages: i10 ledger stage: unknown (stored as ship)',
  ])
  assert.doesNotMatch(r.out, /^ok stages/m)
  assert.deepEqual(snapshot(root), before, 'no file added, removed or touched')
  assert.ok(env.calls.every(([cmd]) => cmd === 'git'))
})

test('doctor reads at most 200 Issue ledgers and reports none outside a configured repository (#331)', () => {
  const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`i${i + 1}`, { stage: 'build' }]))
  const { root, doctor } = stagesRepo({ ...many, i200: { stage: 'learn' }, i201: { stage: 'review' } })
  assert.deepEqual(doctor().out.split('\n').filter(l => /^\w+ stages:/.test(l)),
    ['warn stages: i200 ledger stage: unknown (stored as learn)'])
  fs.rmSync(path.join(root, '.work', 'devflow', 'i200'), { recursive: true })
  assert.match(doctor().out, /^warn stages: i201 ledger stage: unknown \(stored as review\)$/m, 'the 200th ledger by number is read')
  fs.rmSync(path.join(root, '.work', 'devflow', 'i201'), { recursive: true })
  assert.match(doctor().out, /^ok stages: no Issue ledger holds an unknown stage \(199 read\)$/m)
  fs.rmSync(path.join(root, '.devflow.json'))
  assert.doesNotMatch(doctor().out, /^\w+ stages:/m)
})

// #334: the layout check of the project doctor runs in; a fake Git names the top level and the branch.
function layoutRepo({ git = true, branch = 'feat/7-x' } = {}) {
  const root = fs.realpathSync(tmpdir('doctor-layout-'))
  const env = { calls: [], vars: {}, run(cmd, args) {
    env.calls.push([cmd, ...args])
    if (!git) return { code: 128, stdout: '', stderr: 'fatal: not a git repository' }
    if (args.join(' ') === 'rev-parse --show-toplevel') return { code: 0, stdout: root + '\n', stderr: '' }
    if (args.join(' ') === 'branch --show-current') return { code: 0, stdout: branch + '\n', stderr: '' }
    return { code: 1, stdout: '', stderr: '' }
  } }
  return { root, env, doctor: (cwd = root) => main(['doctor'], () => '', env, cwd) }
}
const layoutLines = out => out.split('\n').filter(l => / layout: /.test(l))

test('doctor reports the project layout and never fails on it (#334)', () => {
  const deviating = layoutRepo()
  const { root } = deviating
  for (const dir of ['docs/adr', 'docs/specs/api', 'docs/changes/001-x', 'docs/changes/i7-x']) fs.mkdirSync(path.join(root, dir), { recursive: true })
  fs.writeFileSync(path.join(root, 'SPECS.md'), '')
  fs.writeFileSync(path.join(root, 'docs/changes/i7-x/status.md'), '- done\n')
  fs.writeFileSync(path.join(root, 'docs/changes/i7-x/plan.md'), '')
  fs.mkdirSync(path.join(root, 'sub'))
  const before = snapshot(root)
  const r = deviating.doctor(path.join(root, 'sub'))
  assert.equal(r.code, 0, r.out)
  assert.deepEqual(layoutLines(r.out), [
    'warn layout: No AGENTS.md: project facts, commands, boundaries and a "## Language" section go there.',
    'warn layout: Outside the layout: SPECS.md (docs/specs/), docs/adr/ (docs/design/).',
    'warn layout: docs/specs/ holds subfolders: docs/specs/api/; keep one flat file per contract.',
    'warn layout: Not a change ID under docs/changes/: docs/changes/001-x/; use i<issue>-<slug> for Issue work, <slug> otherwise.',
    'warn layout: Other text files in docs/changes/i7-x/: docs/changes/i7-x/status.md. Its documents are intent.md, spec.md and plan.md; progress goes to the Issue state block or .work/devflow/, approvals to the assignment record, evidence to artifacts/, history to Git and checkpoints, and the closing summary to the PR.',
  ])
  assert.deepEqual(snapshot(root), before, 'doctor writes nothing')
  assert.ok(deviating.env.calls.every(([cmd, sub]) => cmd === 'git' && ['rev-parse', 'branch', 'remote'].includes(sub)))
  const conforming = layoutRepo({ branch: 'feat/search-v2' })
  fs.writeFileSync(path.join(conforming.root, 'AGENTS.md'), '# P\n\n## Language\n\nEnglish.\n')
  fs.mkdirSync(path.join(conforming.root, 'docs/changes/search-v2'), { recursive: true })
  fs.writeFileSync(path.join(conforming.root, 'docs/changes/search-v2/plan.md'), '')
  assert.deepEqual(layoutLines(conforming.doctor().out), ['ok layout: the project follows the standard layout'])
  fs.writeFileSync(path.join(conforming.root, 'docs/changes/search-v2/notes.txt'), '')
  assert.match(layoutLines(conforming.doctor().out)[0], /^warn layout: Other text files in docs\/changes\/search-v2\/: docs\/changes\/search-v2\/notes\.txt\. /)
  const free = layoutRepo({ git: false })
  const out = free.doctor()
  assert.equal(out.code, 0, out.out)
  assert.deepEqual(layoutLines(out.out), ['skip layout: no project root'])
  fs.writeFileSync(path.join(free.root, '.devflow.json'), '{}')
  fs.mkdirSync(path.join(free.root, 'docs/specs/x'), { recursive: true })
  assert.match(layoutLines(free.doctor().out).join('\n'), /^warn layout: docs\/specs\/ holds subfolders: docs\/specs\/x\/; /m, 'a Git-free project is its profile folder')
})

test('hostile entry names are counted, never shown (#334)', () => {
  const { root, doctor } = layoutRepo({ branch: 'feat/search-v2' })
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '## Language\n')
  const made = []
  for (const [folder, create] of [['docs/changes', p => fs.mkdirSync(p)], ['docs/specs', p => fs.mkdirSync(p)],
    ['docs/changes/search-v2', p => fs.writeFileSync(p + '.md', '')]]) {
    fs.mkdirSync(path.join(root, folder), { recursive: true })
    for (const [name, posixOnly] of [['x\nTool: node evil', true], ['x\u001b[31mevil'], ['x\u0085evil'], ['x\u2028evil'], ['x‮evil']]) {
      if (posixOnly && process.platform === 'win32') continue
      try { create(path.join(root, folder, name)); made.push(folder) } catch {}
    }
  }
  const lines = layoutLines(doctor().out)
  for (const line of lines) assert.doesNotMatch(line, /[\p{Cc}\u2028\u2029‪-‮]|evil/u)
  for (const [prefix, folder] of [['Not a change ID', 'docs/changes'], ['docs/specs/ holds', 'docs/specs'], ['Other text files', 'docs/changes/search-v2']]) {
    const n = made.filter(m => m === folder).length
    if (n) assert.match(lines.find(l => l.startsWith(`warn layout: ${prefix}`)), new RegExp(`${n} entries with names not shown`))
  }
})
