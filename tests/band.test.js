'use strict'
// The session band's logic (docs/specs/band.md). tests/band/ draws it with `claude plugin test`.
const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')

const root = path.resolve(__dirname, '..')
const STATE = path.join(root, 'hooks/band/state.cjs')
const { main: approvalHelper } = require('../skills/devflow/scripts/devflow-check.cjs')
const text = import('../hooks/band/line.ts')

const run = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
  '-c', 'core.hooksPath=.git/hooks', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

function project() {
  const dir = tmpdir('band-')
  const work = path.join(dir, 'work')
  run(dir, 'init', '-q', '--bare', '-b', 'main', 'remote.git')
  run(dir, 'init', '-q', '-b', 'main', 'work')
  const write = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(work, name)), { recursive: true })
    fs.writeFileSync(path.join(work, name), content)
  }
  const git = (...args) => run(work, ...args)
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'x') }
  write('docs/risk-paths.txt', '# listed\nHooks # why\n')
  write('README.md', 'a\n')
  commit()
  git('remote', 'add', 'origin', path.join(dir, 'remote.git'))
  git('push', '-q', 'origin', 'main')
  const state = (branch, env = {}) => {
    const r = spawnSync(process.execPath, [STATE, work, branch, 'main'], { encoding: 'utf8', env: { ...process.env, ...env } })
    return r.status === 0 ? JSON.parse(r.stdout) : 'failed'
  }
  const approve = id => {
    const [, digest] = /([0-9a-f]{64})/.exec(approvalHelper(['approval', 'docs/changes/' + id], work).out)
    assert.equal(approvalHelper(['approve', 'docs/changes/' + id, digest, '--by', 'Owner'], work).code, 0)
  }
  return { dir, work, write, git, commit, state, approve }
}

test('a change goes through every stage, from Git and the helper alone', () => {
  const { write, git, commit, state, approve } = project()
  git('switch', '-qc', 'fix/login')
  const at = () => { const { changes, work } = state('fix/login'); return [changes[0]?.approval, work] }
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: false, risks: 0, work: 'none' })
  write('docs/changes/login/contract.md', '# Contract\n')
  assert.deepEqual(at(), ['missing', 'none'])
  approve('login')
  assert.deepEqual(at(), ['approved', 'none'])
  write('hooks/a.js', '1\n')
  assert.deepEqual(state('fix/login'), { changes: [{ id: 'login', approval: 'approved' }], isEdited: true, risks: 1, work: 'editing' })
  commit()
  assert.deepEqual(at(), ['approved', 'committed'])
  git('push', '-q', 'origin', 'fix/login')
  assert.deepEqual(at(), ['approved', 'pushed'])
  write('hooks/a.js', '2\n')
  assert.deepEqual(at(), ['approved', 'editing'])
  commit()
  assert.deepEqual(at(), ['approved', 'committed'])
  write('docs/changes/login/contract.md', '# Another\n')
  assert.equal(at()[0], 'stale')
  write('docs/changes/login/approval.json', '{}')
  assert.equal(at()[0], 'invalid')
})

test('a finished contract counts for no new work, one marked open does', () => {
  const { write, git, commit, state } = project()
  write('docs/changes/login/contract.md', '# Contract\n')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/login')
  write('src/a.js', '1\n')
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: true, risks: 0, work: 'editing' })
  write('docs/changes/login/open', '')
  assert.deepEqual(state('fix/login').changes, [{ id: 'login', approval: 'missing' }])
})

test('the state is not guessed when Git cannot tell', () => {
  const { git, state } = project()
  git('update-ref', '-d', 'refs/remotes/origin/main')
  assert.equal(state('main'), 'failed')
})

test('no inherited Git variable redirects the state and no program of the repository runs', () => {
  const { dir, work, write, git, state } = project()
  git('switch', '-qc', 'fix/login')
  write('src/a.js', '1\n')
  const ran = path.join(dir, 'ran')
  write('.git/monitor', `#!/bin/sh\n: > '${ran.replace(/\\/g, '/')}'\n`)
  fs.chmodSync(path.join(work, '.git/monitor'), 0o755)
  git('config', 'core.fsmonitor', path.join(work, '.git/monitor').replace(/\\/g, '/'))
  // The fixture works: Git runs the program when nothing stops it.
  git('status', '--porcelain')
  assert.equal(fs.existsSync(ran), true)
  fs.rmSync(ran)
  const other = project()
  const expected = { changes: [], isEdited: true, risks: 0, work: 'editing' }
  assert.deepEqual(state('fix/login', { GIT_DIR: path.join(other.work, '.git'), GIT_WORK_TREE: other.work }), expected)
  assert.equal(fs.existsSync(ran), false)
  assert.equal(git('-c', 'core.fsmonitor=false', 'status', '--porcelain').trim(), '?? src/', 'nothing was written')
})

test('no filter the repository configures runs, also with = in its name or in a submodule', () => {
  const { dir, work, write, git, commit, state } = project()
  const mark = name => `touch '${path.join(dir, name).replace(/\\/g, '/')}'; cat`
  const filter = (at, name, ran) => run(at, 'config', `filter.${name}.clean`, mark(ran))
  write('.gitattributes', '*.a filter=one\n*.b filter=t=w=o\n')
  for (const file of ['x.a', 'x.b']) write(file, '1\n')
  run(dir, 'init', '-q', '-b', 'main', 'other')
  fs.writeFileSync(path.join(dir, 'other/.gitattributes'), '*.a filter=sub\n')
  fs.writeFileSync(path.join(dir, 'other/x.a'), '1\n')
  run(path.join(dir, 'other'), 'add', '-A')
  run(path.join(dir, 'other'), 'commit', '-qm', 'x')
  git('-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', path.join(dir, 'other'), 'sub')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/login')
  filter(work, 'one', 'ran-one')
  filter(work, 't=w=o', 'ran-two')
  filter(path.join(work, 'sub'), 'sub', 'ran-sub')
  git('config', 'filter.one.required', 'true')
  for (const file of ['x.a', 'x.b', 'sub/x.a']) write(file, '22\n')
  const ran = () => fs.readdirSync(dir).filter(name => name.startsWith('ran-')).sort()
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: true, risks: 0, work: 'editing' })
  assert.deepEqual(ran(), [])
  // The fixture works: Git runs all three when nothing stops it.
  git('diff', '--stat')
  assert.deepEqual(ran(), ['ran-one', 'ran-sub', 'ran-two'])
})

const REPO = { folder: 'app', branch: 'fix/login', isDefault: false, devflow: null }
const MAIN = { ...REPO, branch: 'main', isDefault: true }
const USAGE = { tokens: 410_000, window: 1_000_000, percent: 41, limits: [], cost: null }
const MODEL = { name: 'Opus 5.6', effort: 'high' }
const CTX = '🧠 410K/1M'
const NONE = '🪙 0'
const devflow = (approval, work, more = {}) =>
  ({ changes: approval ? [{ id: 'login', approval }] : [], isEdited: work !== 'none', risks: 0, work, ...more })

test('the plain line, before and after the first response', async () => {
  const { line, textOf } = await text
  assert.equal(textOf(line(REPO, { ...USAGE, cost: 12.4 }, 908_000, MODEL, 200)),
    `📁 app │ 🌿 fix/login │ ${CTX} │ 🪙 908K │ 💰 ~$12.40 │ 🤖 Opus 5.6 high`)
  // Tokens and cost show from zero on; a host that keeps no cost shows none.
  const none = { tokens: null, window: 0, percent: null, limits: [], cost: 0 }
  assert.equal(textOf(line(REPO, none, 0, null, 200)), '📁 app │ 🌿 fix/login │ 🧠 – │ 🪙 0 │ 💰 ~$0.00')
  assert.equal(textOf(line({ ...REPO, branch: null }, USAGE, 0, null, 200)), `📁 app │ ${CTX} │ ${NONE}`)
})

test('the desktop line leaves out what the app shows itself, but no warning', async () => {
  const { line, textOf } = await text
  const at = (repo, state) => textOf(line({ ...repo, devflow: state }, USAGE, 908_000, MODEL, 200, null, true))
  assert.equal(at(REPO, devflow('approved', 'editing')), `🔨 In progress │ ${CTX} │ 🪙 908K`)
  assert.equal(at(REPO, null), `${CTX} │ 🪙 908K`)
  assert.equal(at(MAIN, devflow(null, 'none')), `${CTX} │ 🪙 908K`)
  assert.equal(at(MAIN, devflow(null, 'editing')), `🚨 editing main │ ${CTX} │ 🪙 908K`)
})

test('the stage follows the work', async () => {
  const { line } = await text
  const at = (state, repo = REPO) => line({ ...repo, devflow: state }, USAGE, 0, null, 200)[2].text
  assert.equal(at(devflow('missing', 'none')), '📝 Draft')
  assert.equal(at(devflow('approved', 'none')), '👍 Approved')
  const after = ['🔨 In progress', '📦 Committed', '🚀 Pushed']
  // The same words with a contract and without one.
  for (const approval of ['approved', null]) assert.deepEqual(['editing', 'committed', 'pushed'].map(work => at(devflow(approval, work))), after)
  // No stage: nothing changed, the default branch, another project.
  for (const [state, repo] of [[devflow(null, 'none')], [devflow(null, 'committed'), MAIN], [null]]) assert.equal(at(state, repo), '410K/1M')
})

test('a problem takes the place of the stage and only it is coloured', async () => {
  const { line, textOf } = await text
  const at = (state, repo = REPO) => textOf(line({ ...repo, devflow: state }, USAGE, 0, null, 200)).split(' │ ' + CTX)[0]
  const here = '📁 app │ 🌿 fix/login │ 🚨 '
  assert.equal(at(devflow('missing', 'editing')), here + 'not approved')
  assert.equal(at(devflow('stale', 'pushed')), here + 'changed after approval')
  assert.equal(at(devflow('invalid', 'none')), here + 'approval record invalid')
  assert.equal(at(devflow('unknown', 'committed')), here + 'approval unknown')
  assert.equal(at(devflow(null, 'editing', { risks: 2 })), here + 'no contract for 2 listed paths')
  assert.equal(at(devflow(null, 'editing', { risks: 1 })), here + 'no contract for 1 listed path')
  assert.equal(at(devflow('approved', 'editing', { changes: ['a', 'b'].map(id => ({ id, approval: 'approved' })) })), here + '2 contracts')
  assert.equal(at('unknown'), here + 'devflow state unknown')
  assert.equal(at(devflow(null, 'editing'), MAIN), '📁 app │ 🚨 editing main')
  assert.equal(at(devflow(null, 'none'), MAIN), '📁 app │ 🌿 main')
  assert.equal(at(null, MAIN), '📁 app │ 🌿 main')
  assert.deepEqual(line({ ...MAIN, devflow: devflow(null, 'editing') }, USAGE, 0, null, 200).map(part => part.tone), ['plain', 'warning', 'dim', 'dim'])
})

test('a limit shows only when the account has it, its reset and colour from 70%', async () => {
  const { line, textOf } = await text
  const resetsAt = new Date(2026, 11, 30, 14, 30).toISOString()
  const parts = (...limits) => line(REPO, { ...USAGE, limits }, 0, null, 200, null, true)
  assert.equal(textOf(parts({ kind: 'seven_day', percent: 12.4, resetsAt })), `${CTX} │ 📅 12% │ ${NONE}`)
  assert.equal(textOf(parts({ kind: 'five_hour', percent: 70, resetsAt }, { kind: 'seven_day', percent: 90, resetsAt })),
    `${CTX} │ 🕔 70% 🔄 14:30 │ 📅 90% 🔄 12/30 14:30 │ ${NONE}`)
  assert.deepEqual([69, 70, 84, 85].map(percent => parts({ kind: 'five_hour', percent, resetsAt })[1].tone), ['dim', 'warning', 'warning', 'error'])
})

test('an expired cache is named with what is cached again', async () => {
  const { line, textOf } = await text
  assert.equal(textOf(line(REPO, USAGE, 0, null, 200, 230_000)), `📁 app │ 🌿 fix/login │ ${CTX} │ 🧊 230K to cache again │ ${NONE}`)
})

test('a narrow line drops the model, then the folder', async () => {
  const { cells, line, textOf } = await text
  const usage = { ...USAGE, limits: [{ kind: 'five_hour', percent: 35, resetsAt: null }], cost: 12.4 }
  const at = columns => textOf(line({ ...REPO, devflow: devflow('missing', 'editing') }, usage, 908_000, MODEL, columns, 230_000))
  const rest = `🌿 fix/login │ 🚨 not approved │ ${CTX} │ 🧊 230K to cache again │ 🕔 35% │ 🪙 908K │ 💰 ~$12.40`
  const all = at(200)
  assert.equal(all, `📁 app │ ${rest} │ 🤖 Opus 5.6 high`)
  assert.equal(at(cells(all)), all)
  assert.equal(at(cells(all) - 1), '📁 app │ ' + rest)
  assert.equal(at(cells('📁 app │ ' + rest) - 1), rest)
  assert.equal(at(1), rest, 'the rest stays')
})

test('counts and model names read short', async () => {
  const { count, modelName } = await text
  assert.deepEqual([950, 230_400, 999_499, 999_500, 1_000_000, 66_500_000].map(count), ['950', '230K', '999K', '1M', '1M', '66.5M'])
  assert.deepEqual(['claude-opus-5-6[1m]', 'claude-haiku-4-5-20251001', 'claude-opus-5', 'my-model'].map(modelName), ['Opus 5.6', 'Haiku 4.5', 'Opus 5', 'my-model'])
})

test('the band asks the host for nothing that writes a file, sends anything or reaches the model', () => {
  const calls = fs.readdirSync(path.join(root, 'hooks/band')).filter(name => /^(?!types).*\.tsx?$/.test(name))
    .flatMap(name => fs.readFileSync(path.join(root, 'hooks/band', name), 'utf8').match(/\$\.[a-z]+\.[a-zA-Z]+/g) ?? [])
  assert.deepEqual([...new Set(calls)].sort(), ['$.clock.after', '$.clock.now', '$.fs.exists', '$.fs.read', '$.fs.stat', '$.plugin.root',
    '$.process.run', '$.session.model', '$.session.root', '$.session.usage', '$.settings.read', '$.ui.resolve'])
})
