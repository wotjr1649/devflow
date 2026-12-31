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
const repo = import('../hooks/band/repo.ts')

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

test('one change reads from Planning to Done', async () => {
  const { rows } = await text
  const { write, git, commit, state, approve } = project()
  const shown = () => {
    const [stage] = rows({ ...REPO, devflow: state('fix/login') }, USAGE, 0, null, 200, null, true)[0]
    return stage.text + (stage.needs ? ' · ' + stage.needs : '')
  }
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/contract.md', '# Contract\n')
  const seen = [shown()]
  approve('login')
  seen.push(shown())
  write('hooks/a.js', '1\n')
  seen.push(shown())
  commit()
  git('push', '-q', 'origin', 'fix/login')
  seen.push(shown())
  write('docs/changes/login/contract.md', '# Another\n')
  seen.push(shown())
  approve('login')
  commit()
  seen.push(shown())
  git('push', '-q', 'origin', 'fix/login')
  git('switch', '-q', 'main')
  git('merge', '-q', '--no-ff', '-m', 'x', 'fix/login')
  git('push', '-q', 'origin', 'main')
  git('switch', '-q', 'fix/login')
  seen.push(shown())
  assert.deepEqual(seen, ['📝 Planning', '👍 Approved', '🔨 In progress', '🔍 In review', '📝 Planning · needs new approval', '🔨 In progress', '✅ Done'])
})

test('a merged branch is told from a new one, only after a fetch', () => {
  const { dir, work, write, git, commit, state, approve } = project()
  const at = branch => state(branch).work
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/contract.md', '# Contract\n')
  approve('login')
  write('hooks/a.js', '1\n')
  commit()
  git('push', '-q', 'origin', 'fix/login')
  // Someone merges on the server.
  run(dir, 'clone', '-q', 'remote.git', 'other')
  const other = path.join(dir, 'other')
  run(other, 'merge', '-q', '--no-ff', '-m', 'x', 'origin/fix/login')
  run(other, 'push', '-q', 'origin', 'main')
  assert.equal(at('fix/login'), 'pushed')
  git('fetch', '-q', 'origin')
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: false, risks: 0, work: 'merged' })
  write('hooks/a.js', '2\n')
  assert.equal(at('fix/login'), 'editing')
  git('checkout', '-q', '--', 'hooks/a.js')
  // A branch from the default branch as it is now, or as it was before the merge, holds nothing merged.
  git('switch', '-qc', 'fix/new', 'origin/main')
  assert.equal(at('fix/new'), 'none')
  git('switch', '-qc', 'fix/behind', 'main')
  assert.equal(at('fix/behind'), 'none')
  // Nor does one started where the merged branch ended. The merged one stays merged once its remote branch is gone.
  git('switch', '-qc', 'fix/next', 'fix/login')
  assert.equal(at('fix/next'), 'none')
  // Its own remote branch proves no work either.
  git('push', '-q', 'origin', 'fix/next')
  assert.equal(at('fix/next'), 'none')
  git('-c', 'core.logAllRefUpdates=false', 'switch', '-qc', 'fix/no-log')
  assert.equal(at('fix/no-log'), 'none')
  git('push', '-q', 'origin', ':fix/login')
  git('switch', '-q', 'fix/login')
  assert.equal(at('fix/login'), 'merged')
  git('switch', '-q', 'fix/behind')
  assert.equal(fs.existsSync(path.join(work, 'hooks/a.js')), false)
})

test('a merged branch under an open contract is merged all the same', () => {
  const { write, git, commit, state, approve } = project()
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/contract.md', '# Contract\n')
  write('docs/changes/login/open', '')
  approve('login')
  commit()
  git('switch', '-q', 'main')
  git('merge', '-q', '--no-ff', '-m', 'x', 'fix/login')
  git('push', '-q', 'origin', 'main')
  git('switch', '-q', 'fix/login')
  assert.deepEqual(state('fix/login'), { changes: [{ id: 'login', approval: 'approved' }], isEdited: false, risks: 0, work: 'merged' })
})

test("an edit in another change's folder is work under the contract at hand", () => {
  const { write, git, state, approve } = project()
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/contract.md', '# Contract\n')
  approve('login')
  write('docs/changes/old/notes.md', 'a\n')
  assert.equal(state('fix/login').work, 'editing')
})

test('an edit to a finished contract is work like any other', () => {
  const { write, git, commit, state } = project()
  write('docs/changes/login/notes.md', 'a\n')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/tidy')
  write('docs/changes/login/notes.md', 'b\n')
  assert.deepEqual(state('fix/tidy'), { changes: [], isEdited: true, risks: 0, work: 'editing' })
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

test('an earlier contract, with intent.md and plan.md, counts too', () => {
  const { write, git, state, approve } = project()
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/intent.md', '# Intent\n')
  write('docs/changes/login/plan.md', '# Plan\n')
  assert.deepEqual(state('fix/login').changes, [{ id: 'login', approval: 'missing' }])
  approve('login')
  write('hooks/a.js', '1\n')
  assert.deepEqual(state('fix/login'), { changes: [{ id: 'login', approval: 'approved' }], isEdited: true, risks: 1, work: 'editing' })
})

test('a staged change counts though the file reads as before', () => {
  const { write, git, commit, state } = project()
  write('hooks/a.js', '1\n')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/login')
  write('hooks/a.js', '2\n')
  git('add', '-A')
  write('hooks/a.js', '1\n')
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: true, risks: 1, work: 'editing' })
})

test('later work under an open contract is not without one, whatever its branch is called', () => {
  const { write, git, commit, state, approve } = project()
  write('docs/changes/login/contract.md', '# Contract\n')
  approve('login')
  write('docs/changes/login/open', '')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/login-part2')
  assert.deepEqual(state('fix/login-part2').changes, [])
  write('src/a.js', '1\n')
  assert.deepEqual(state('fix/login-part2').changes, [], 'work that needs no contract')
  write('hooks/a.js', '1\n')
  assert.deepEqual(state('fix/login-part2'), { changes: [{ id: 'login', approval: 'approved' }], isEdited: true, risks: 1, work: 'editing' })
})

test('only the branch of the same name counts as pushed', () => {
  const { write, git, commit, state } = project()
  git('switch', '-qc', 'fix')
  write('src/a.js', '1\n')
  commit()
  git('push', '-q', 'origin', 'fix:fix/other')
  assert.equal(state('fix').work, 'committed')
})

test('a missing, failing or refusing helper never reads as approved', () => {
  const { dir, work, write, git } = project()
  git('switch', '-qc', 'fix/login')
  write('docs/changes/login/contract.md', '# Contract\n')
  const file = path.join(dir, 'plugin/hooks/band/state.cjs')
  const helper = path.join(dir, 'plugin/skills/devflow/scripts/devflow-check.cjs')
  for (const folder of [file, helper]) fs.mkdirSync(path.dirname(folder), { recursive: true })
  fs.copyFileSync(STATE, file)
  const ask = main => {
    if (main) fs.writeFileSync(helper, 'exports.main = ' + main)
    const r = spawnSync(process.execPath, [file, work, 'fix/login', 'main'], { encoding: 'utf8' })
    return r.status === 0 ? JSON.parse(r.stdout).changes[0].approval : 'failed'
  }
  assert.equal(ask(), 'failed')
  assert.equal(ask("() => { throw new Error('x') }"), 'failed')
  assert.equal(ask("() => ({ code: 2, out: 'refused: x\\n' })"), 'unknown')
  assert.equal(ask("() => ({ code: 2, out: 'approval: approved x\\nbuild: hold\\n' })"), 'unknown')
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

test('the index keeps its bytes, so no hook of the repository runs', () => {
  const { dir, work, write, git, state } = project()
  git('switch', '-qc', 'fix/login')
  const ran = path.join(dir, 'ran')
  write('.git/hooks/post-index-change', `#!/bin/sh\n: > '${ran.replace(/\\/g, '/')}'\n`)
  fs.chmodSync(path.join(work, '.git/hooks/post-index-change'), 0o755)
  // Another time with the same content is what makes Git refresh the index.
  fs.utimesSync(path.join(work, 'README.md'), 1e9, 1e9)
  const index = () => fs.readFileSync(path.join(work, '.git/index'), 'hex')
  const before = index()
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: false, risks: 0, work: 'none' })
  assert.equal(index(), before)
  assert.equal(fs.existsSync(ran), false)
  // The fixture works: Git writes the index and runs the hook when nothing stops it.
  git('diff', '--stat')
  assert.notEqual(index(), before)
  assert.equal(fs.existsSync(ran), true)
})

test('no program the repository names checks a signature', () => {
  const { dir, git, state } = project()
  git('switch', '-qc', 'fix/login')
  const signed = git('cat-file', 'commit', 'HEAD').replace('\n\n', '\nparent ' + git('rev-parse', 'HEAD').trim() + '\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n AAAA\n -----END PGP SIGNATURE-----\n\n')
    .replace(/^(tree .*\n)([^]*?)(parent .*\n)/, '$1$3$2')
  fs.writeFileSync(path.join(dir, 'signed'), signed)
  git('reset', '-q', '--hard', git('hash-object', '-t', 'commit', '-w', path.join(dir, 'signed')).trim())
  git('switch', '-q', 'main')
  git('merge', '-q', '--no-ff', '-m', 'x', 'fix/login')
  git('push', '-q', 'origin', 'main')
  git('switch', '-q', 'fix/login')
  git('config', 'log.showSignature', 'true')
  git('config', 'gpg.program', 'devflow-no-such-program')
  // Git's own trace, which only the user's configuration can ask for, names what it tries to start.
  const trace = path.join(dir, 'trace')
  fs.mkdirSync(path.join(dir, 'home'))
  fs.writeFileSync(path.join(dir, 'home/.gitconfig'), `[trace2]\n\tnormalTarget = ${trace.replace(/\\/g, '/')}\n`)
  const home = { HOME: path.join(dir, 'home'), USERPROFILE: path.join(dir, 'home'), XDG_CONFIG_HOME: path.join(dir, 'home') }
  assert.equal(state('fix/login', home).work, 'merged')
  assert.doesNotMatch(fs.readFileSync(trace, 'utf8'), /no-such-program/)
  // The fixture works: a command of the log family tries to start it.
  spawnSync('git', ['log', '-1'], { cwd: path.join(dir, 'work'), env: { ...process.env, ...home } })
  assert.match(fs.readFileSync(trace, 'utf8'), /no-such-program/)
})

test("a user's filter runs, but not where the repository names commands for Git LFS to run", () => {
  const { dir, write, git, commit, state } = project()
  const ran = path.join(dir, 'ran')
  fs.mkdirSync(path.join(dir, 'home'))
  fs.writeFileSync(path.join(dir, 'home/.gitconfig'), `[filter "big"]\n\tclean = "touch '${ran.replace(/\\/g, '/')}'; cat"\n\trequired = true\n`)
  const home = { HOME: path.join(dir, 'home'), USERPROFILE: path.join(dir, 'home'), XDG_CONFIG_HOME: path.join(dir, 'home') }
  write('.gitattributes', '*.a filter=big\n')
  write('x.a', '1\n')
  commit()
  git('push', '-q', 'origin', 'main')
  git('switch', '-qc', 'fix/login')
  write('x.a', '2\n')
  assert.equal(state('fix/login', home).work, 'editing')
  assert.equal(fs.existsSync(ran), true)
  fs.rmSync(ran)
  // Git LFS reads the name in any letter case.
  git('config', 'lfs.Extension.x.clean', 'cat')
  assert.equal(state('fix/login', home).work, 'editing')
  assert.equal(fs.existsSync(ran), false)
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
  // The same size, whatever line endings the checkout has: Git calls a file of another size changed without a filter.
  for (const file of ['x.a', 'x.b', 'sub/x.a']) write(file, fs.readFileSync(path.join(work, file), 'utf8').replace('1', '2'))
  const ran = () => fs.readdirSync(dir).filter(name => name.startsWith('ran-')).sort()
  assert.deepEqual(state('fix/login'), { changes: [], isEdited: true, risks: 0, work: 'editing' })
  assert.deepEqual(ran(), [])
  // The fixture works: Git runs all three when nothing stops it.
  git('diff', '--stat')
  assert.deepEqual(ran(), ['ran-one', 'ran-sub', 'ran-two'])
})

// Reads a real folder as the engine would.
function engine(root) {
  const asked = []
  const ran = []
  const $ = {
    plugin: { root: '/plugin' },
    session: { root: async () => root },
    fs: {
      read: async file => { asked.push(file); return fs.readFileSync(file, 'utf8') },
      stat: async file => ({ kind: fs.statSync(file).isDirectory() ? 'dir' : 'file' }),
      exists: async file => fs.existsSync(file),
    },
    process: { run: async argv => { ran.push(argv.slice(2)); return { exitCode: 0, stdout: '{"changes":[],"isEdited":true,"risks":0,"work":"editing"}' } } },
  }
  return { $, asked, ran }
}

test('a linked worktree has its own branch, a detached HEAD no stage', async () => {
  const [{ readRepo }, { rows, textOf }] = await Promise.all([repo, text])
  const { dir, work, git } = project()
  git('worktree', 'add', '-q', '-b', 'fix/other', path.join(dir, 'tree'))
  const tree = engine(path.join(dir, 'tree'))
  const found = await readRepo(tree.$)
  assert.deepEqual([found.branch, found.isDefault, found.isDetached], ['fix/other', false, false])
  assert.deepEqual(tree.ran.map(args => args.slice(1)), [['fix/other', 'main']])

  git('switch', '-q', '--detach')
  const detached = await readRepo(engine(work).$)
  const head = git('rev-parse', 'HEAD').slice(0, 7)
  assert.equal(textOf(rows(detached, USAGE, 0, null, 200).flat()), `🌿 HEAD ${head} │ ${CTX}`)
})

test('the band asks for a branch where the guard protects one, measured against that branch on the remote', async () => {
  const [{ readRepo }, { rows, textOf }] = await Promise.all([repo, text])
  const { dir, work, write, git, commit } = project()
  const { $ } = engine(work)
  $.process.run = async argv => {
    const r = spawnSync(process.execPath, [STATE, ...argv.slice(2)], { encoding: 'utf8' })
    return { exitCode: r.status, stdout: r.stdout }
  }
  const shown = async () => textOf(rows(await readRepo($), USAGE, 0, null, 200).flat()).replace(` │ ${CTX}`, '').replace(CTX, '')
  const edited = async () => { write('b.txt', '1\n'); const all = await shown(); fs.rmSync(path.join(work, 'b.txt')); return all }
  const NEEDS = '🔨 In progress · needs branch'
  // The default is develop, and main holds a commit that develop lacks.
  git('switch', '-qc', 'develop')
  git('push', '-q', 'origin', 'develop')
  git('remote', 'set-head', 'origin', 'develop')
  git('switch', '-q', 'main')
  write('release.txt', '1\n')
  commit()
  git('push', '-q', 'origin', 'main')
  assert.deepEqual([await shown(), await edited()], ['🌿 main', '🌿 main │ ' + NEEDS])
  git('switch', '-q', 'develop')
  assert.deepEqual([await shown(), await edited()], ['🌿 develop', '🌿 develop │ ' + NEEDS])
  git('switch', '-qc', 'fix/login')
  assert.deepEqual([await shown(), await edited()], ['🌿 fix/login', '🌿 fix/login │ 🔨 In progress'])
  // No branch of that name on the remote: nothing to measure against.
  git('switch', '-qc', 'master')
  assert.deepEqual([await shown(), await edited()], ['🌿 master │ ❔ Stage unknown', '🌿 master │ ❔ Stage unknown'])
  // Without origin/HEAD, master is measured against itself, not main, which lacks this commit.
  write('old.txt', '1\n')
  commit()
  git('push', '-q', 'origin', 'master')
  git('remote', 'set-head', 'origin', '-d')
  assert.deepEqual([await shown(), await edited()], ['🌿 master', '🌿 master │ ' + NEEDS])

  // Another letter case is the same branch for the guard. The remote is asked for the name as it is written here.
  run(dir, 'init', '-q', '--bare', '-b', 'Main', 'cased.git')
  git('remote', 'set-url', 'origin', path.join(dir, 'cased.git'))
  git('switch', '-q', '--orphan', 'cased')
  git('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(name => name && name !== 'cased').forEach(name => git('branch', '-qD', name))
  git('for-each-ref', '--format=%(refname)', 'refs/remotes').split('\n').filter(Boolean).forEach(name => git('update-ref', '-d', name))
  git('switch', '-q', '--orphan', 'Main')
  write('docs/risk-paths.txt', '# listed\n')
  commit()
  git('push', '-q', 'origin', 'Main')
  git('pack-refs', '--all')
  assert.deepEqual([await shown(), await edited()], ['🌿 Main', '🌿 Main │ ' + NEEDS])
})

test('a repository whose branch only Git can read is said to be unknown', async () => {
  const [{ readRepo }, { rows, textOf }] = await Promise.all([repo, text])
  const { work, write } = project()
  // What Git leaves there in a reftable repository.
  write('.git/HEAD', 'ref: refs/heads/.invalid\n')
  const { $, ran } = engine(work)
  assert.equal(textOf(rows(await readRepo($), USAGE, 0, null, 200).flat()), `❔ Stage unknown │ ${CTX}`)
  assert.deepEqual(ran, [])
})

test('a .git file that points to a network share is not followed', async () => {
  const { readRepo } = await repo
  const dir = tmpdir('band-')
  fs.mkdirSync(path.join(dir, 'own'))
  fs.mkdirSync(path.join(dir, 'docs/changes'), { recursive: true })
  for (const share of ['//host/share', '\\\\host\\share', '\\??\\UNC\\host\\share']) {
    for (const [target, common] of [[share, ''], [path.join(dir, 'own'), share]]) {
      fs.writeFileSync(path.join(dir, '.git'), `gitdir: ${target}\n`)
      fs.writeFileSync(path.join(dir, 'own/commondir'), common)
      const { $, asked, ran } = engine(dir)
      assert.equal((await readRepo($)).branch, null)
      assert.deepEqual([asked.filter(file => /host/.test(file)), ran], [[], []])
    }
  }
})

const REPO = { branch: 'fix/login', isDefault: false, isDetached: false, devflow: null }
const MAIN = { ...REPO, branch: 'main', isDefault: true }
const USAGE = { tokens: 410_000, window: 1_000_000, percent: 41, limits: [], cost: null }
const MODEL = { name: 'Opus 5.6', effort: 'high' }
const CTX = '🧠 410K/1M'
// The line where nothing has to go.
const wide = async (...args) => (await text).rows(...args).flat()
const devflow = (approval, work, more = {}) =>
  ({ changes: approval ? [{ id: 'login', approval }] : [], isEdited: work !== 'none', risks: 0, work, ...more })

test('the plain line, before and after the first response', async () => {
  const { textOf } = await text
  assert.equal(textOf(await wide(REPO, { ...USAGE, cost: 12.4 }, 908_000, MODEL, 200)),
    `🌿 fix/login │ ${CTX} │ 🪙 908K │ 💰 $12.40 │ 🤖 Opus 5.6 high`)
  // The cost shows from zero on, the tokens once there are any; a host that keeps no cost shows none.
  const none = { tokens: null, window: 0, percent: null, limits: [], cost: 0 }
  assert.equal(textOf(await wide(REPO, none, 0, null, 200)), '🌿 fix/login │ 🧠 – │ 💰 $0.00')
  assert.equal(textOf(await wide({ ...REPO, branch: null }, USAGE, 0, null, 200)), `${CTX}`)
})

test('the desktop line leaves out what the app shows itself, but not what the change needs', async () => {
  const { rows, textOf } = await text
  const at = (repo, state) => rows({ ...repo, devflow: state }, USAGE, 908_000, MODEL, 200, null, true).map(textOf).join('\n')
  assert.equal(at(REPO, devflow('approved', 'editing')), `🔨 In progress │ ${CTX} │ 🪙 908K`)
  assert.equal(at(REPO, null), `${CTX} │ 🪙 908K`)
  assert.equal(at(MAIN, devflow(null, 'none')), `${CTX} │ 🪙 908K`)
  assert.equal(at(MAIN, devflow(null, 'editing')), `🔨 In progress · needs branch │ ${CTX} │ 🪙 908K`)
})

const stageAt = async (state, repo = REPO) => {
  const all = (await text).textOf(await wide({ ...repo, devflow: state }, USAGE, 0, null, 200))
  return all.replace(/^🌿 \S+ │ /, '').replace(CTX, '').replace(/ │ $/, '')
}

test('the stage follows the work', async () => {
  assert.equal(await stageAt(devflow('missing', 'none')), '📝 Planning')
  assert.equal(await stageAt(devflow('approved', 'none')), '👍 Approved')
  // The same words with a contract and without one.
  for (const approval of ['approved', null]) {
    assert.equal(await stageAt(devflow(approval, 'editing')), '🔨 In progress')
    assert.equal(await stageAt(devflow(approval, 'committed')), '🔨 In progress')
    assert.equal(await stageAt(devflow(approval, 'pushed')), '🔍 In review')
    assert.equal(await stageAt(devflow(approval, 'merged', { isEdited: false })), '✅ Done')
  }
  // No stage: nothing changed, the default branch without edits, a detached HEAD, another project.
  assert.equal(await stageAt(devflow(null, 'none')), '')
  assert.equal(await stageAt(devflow(null, 'none'), MAIN), '')
  assert.equal(await stageAt(devflow('approved', 'none', { isEdited: false }), MAIN), '')
  assert.equal(await stageAt(devflow('missing', 'editing'), { ...REPO, isDetached: true }), '')
  assert.equal(await stageAt(null), '')
  assert.equal(await stageAt(null, MAIN), '')
})

test('what the change needs stands beside the stage, one thing at a time, and only it is coloured', async () => {
  assert.equal(await stageAt(devflow('missing', 'editing')), '📝 Planning · needs approval')
  assert.equal(await stageAt(devflow('missing', 'pushed')), '📝 Planning · needs approval')
  assert.equal(await stageAt(devflow('invalid', 'editing')), '📝 Planning · needs approval')
  assert.equal(await stageAt(devflow('invalid', 'none')), '📝 Planning')
  assert.equal(await stageAt(devflow('stale', 'none')), '📝 Planning · needs new approval')
  assert.equal(await stageAt(devflow('stale', 'pushed')), '📝 Planning · needs new approval')
  assert.equal(await stageAt(devflow(null, 'editing', { risks: 2 })), '📝 Planning · needs contract')
  const two = (...approvals) => ({ changes: approvals.map((approval, i) => ({ id: 'c' + i, approval })) })
  assert.equal(await stageAt(devflow(null, 'editing', two('approved', 'approved'))), '🔨 In progress · needs one contract')
  assert.equal(await stageAt(devflow(null, 'editing', two('approved', 'stale'))), '📝 Planning · needs one contract')
  // The branch comes first: nothing else can go on without it.
  assert.equal(await stageAt(devflow(null, 'committed'), MAIN), '🔨 In progress · needs branch')
  assert.equal(await stageAt(devflow(null, 'editing', { risks: 1 }), MAIN), '📝 Planning · needs branch')
  assert.equal(await stageAt(devflow('missing', 'none', { isEdited: true }), MAIN), '📝 Planning · needs branch')
  const parts = await wide({ ...MAIN, devflow: devflow(null, 'editing') }, USAGE, 0, null, 200)
  assert.deepEqual(parts.map(part => [part.tone, part.needs]), [['plain', undefined], ['plain', 'needs branch'], ['dim', undefined]])
})

test('a stage that cannot be told is said to be unknown', async () => {
  assert.equal(await stageAt('unknown'), '❔ Stage unknown')
  assert.equal(await stageAt('unknown', MAIN), '❔ Stage unknown')
  for (const work of ['none', 'committed']) assert.equal(await stageAt(devflow('unknown', work)), '❔ Stage unknown')
})

test('a limit shows only when the account has it, its reset and colour from 70%', async () => {
  const { rows, textOf } = await text
  const resetsAt = new Date(2026, 11, 30, 14, 30).toISOString()
  const parts = (...limits) => rows(REPO, { ...USAGE, limits }, 0, null, 200, null, true)[0]
  assert.equal(textOf(parts({ kind: 'seven_day', percent: 12.4, resetsAt })), `${CTX} │ 📅 12%`)
  assert.equal(textOf(parts({ kind: 'five_hour', percent: 70, resetsAt }, { kind: 'seven_day', percent: 90, resetsAt })),
    `${CTX} │ 🕔 70% 🔄 14:30 │ 📅 90% 🔄 12/30 14:30`)
  assert.deepEqual([69, 70, 84, 85].map(percent => parts({ kind: 'five_hour', percent, resetsAt })[1].tone), ['dim', 'warning', 'warning', 'error'])
})

test('an expired cache is named with what is cached again', async () => {
  const { textOf } = await text
  assert.equal(textOf(await wide(REPO, USAGE, 0, null, 200, 230_000)), `🌿 fix/login │ ${CTX} │ 🧊 230K to cache again`)
})

test('a line too wide takes two rows, and only a second row still too wide drops the model', async () => {
  const { cells, rows, textOf } = await text
  const usage = { ...USAGE, limits: [{ kind: 'five_hour', percent: 35, resetsAt: null }], cost: 12.4 }
  const at = columns => rows({ ...REPO, devflow: devflow('missing', 'editing') }, usage, 908_000, MODEL, columns, 230_000).map(textOf)
  const change = '🌿 fix/login │ 📝 Planning · needs approval'
  const figures = `${CTX} │ 🧊 230K to cache again │ 🕔 35% │ 🪙 908K │ 💰 $12.40`
  const both = [change, figures + ' │ 🤖 Opus 5.6 high']
  const all = both.join(' │ ')
  assert.deepEqual(at(cells(all)), [all])
  assert.deepEqual(at(cells(all) - 1), both)
  assert.ok(cells(both[1]) > cells(both[0]))
  assert.deepEqual(at(cells(both[1])), both)
  assert.deepEqual(at(cells(both[1]) - 1), [change, figures])
  // Too wide still, the figures go on in a further row, broken between two of them.
  assert.deepEqual(at(cells(figures) - 1), [change, ...figures.split(/ │ (?=💰)/)])
  assert.deepEqual(at(1), [...change.split(' │ '), ...figures.split(' │ ')], 'the rest stays')
  // Every sign the line uses takes two cells.
  assert.deepEqual(['📝', '👍', '🔨', '🔍', '✅', '❔', '🪙'].map(cells), Array(7).fill(2))
})

test('the desktop app gets the stage, then the figures, unless one row leaves room to spare', async () => {
  const { cells, rows, textOf } = await text
  const usage = { ...USAGE, tokens: 86_000, percent: 9, limits: [{ kind: 'seven_day', percent: 54, resetsAt: null }], cost: 150.92 }
  const at = (columns, state = devflow('approved', 'merged', { isEdited: false })) =>
    rows({ ...REPO, devflow: state }, usage, 133_000, MODEL, columns, 45_000, true).map(textOf)
  const figures = '🧠 86K/1M │ 🧊 45K to cache again │ 📅 54% │ 🪙 133K │ 💰 $150.92'
  const all = '✅ Done │ ' + figures
  // The app reported 75 cells and wrapped this row of 75; four fifths of 94 hold it.
  assert.equal(cells(all), 75)
  assert.deepEqual(at(94), [all])
  assert.deepEqual(at(93), ['✅ Done', figures])
  assert.deepEqual(at(93, devflow('missing', 'editing')), ['📝 Planning · needs approval', figures])
  // The app wraps the figures itself, and without a stage they are the only row.
  assert.deepEqual(at(1), ['✅ Done', figures])
  assert.deepEqual(at(1, null), [figures])
})

test('at any width no figure is lost, no row is empty and none of a terminal is wider than it must be', async () => {
  const { cells, rows, textOf } = await text
  const limits = [{ kind: 'five_hour', percent: 88, resetsAt: '2026-12-31T05:30:00Z' }, { kind: 'seven_day', percent: 71, resetsAt: '2027-01-02T05:30:00Z' }]
  for (const isDesktop of [true, false]) {
    for (const state of [null, devflow('missing', 'editing')]) {
      const at = columns => rows({ ...REPO, devflow: state }, { ...USAGE, limits, cost: 12.4 }, 908_000, MODEL, columns, 230_000, isDesktop)
      const [everything] = at(1000)
      for (let columns = 1; columns <= 200; columns++) {
        const drawn = at(columns)
        const kept = drawn.flat()
        // The model alone may go, and only in a terminal.
        const hasModel = kept.some(part => part.label === '🤖')
        assert.deepEqual(kept, hasModel ? everything : everything.filter(part => part.label !== '🤖'))
        if (isDesktop) assert.equal(kept.length, everything.length)
        for (const parts of drawn) {
          assert.ok(parts.length > 0)
          if (!isDesktop) assert.ok(parts.length === 1 || cells(textOf(parts)) <= columns, columns + ': ' + textOf(parts))
        }
      }
    }
  }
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
