'use strict'
// The change-approval merge gate (docs/specs/repository.md, #541): tests/change-approval.cjs runs on a pull request's
// merge commit and checks the folder its Change line names. Each case builds a temporary repository whose task branch is
// merged into main with --no-ff, as GitHub does, so HEAD^1 is the base. No test uses the network or a token.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const tmpdir = require('./tmpdir')
const check = require('../skills/devflow/scripts/devflow-check.cjs')

const script = path.join(__dirname, 'change-approval.cjs')
const INTENT = '# Intent: example\n\nShip it.\n'
const PLAN = '# Plan: example\n\nDo it.\n'
const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GITC, ...args], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
}
const put = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
  fs.writeFileSync(path.join(root, rel), text)
}
const commit = (root, message) => { git(root, 'add', '-A'); git(root, 'commit', '-qm', message) }
function repository() {
  const root = fs.realpathSync.native(tmpdir('dfapproval-'))
  git(root, 'init', '-q')
  put(root, 'README', 'base\n')
  put(root, 'src/a.js', 'a\n')
  return root
}

// A repository on a task branch with the change documents of `id`, one outside file and, when approve is set, the record
// committed with them. The caller edits the branch and then merges it.
function scenario({ id = 'x', approve = true } = {}) {
  const root = repository()
  commit(root, 'base')
  git(root, 'switch', '-q', '-c', 'change/' + id)
  const rel = 'docs/changes/' + id
  put(root, rel + '/intent.md', INTENT)
  put(root, rel + '/plan.md', PLAN)
  put(root, 'src/a.js', 'changed\n')
  if (approve) {
    const digest = /[0-9a-f]{64}/.exec(check.main(['approval', rel], root).out)[0]
    assert.equal(check.main(['approve', rel, digest, '--by', 'owner'], root).code, 0)
  }
  commit(root, 'documents and code')
  return { root }
}
// Merges the task branch into main once with a merge commit and runs the gate on it, as CI does.
function gate(f, body, { id = 'x' } = {}) {
  if (!f.merged) {
    git(f.root, 'switch', '-q', 'main')
    git(f.root, 'merge', '-q', '--no-ff', '--no-edit', 'change/' + id)
    f.merged = true
  }
  const env = { ...process.env }
  delete env.PR_BODY
  delete env.GH_TOKEN
  delete env.GITHUB_TOKEN
  if (body !== undefined) env.PR_BODY = body
  const r = spawnSync(process.execPath, [script, 'HEAD^1', 'HEAD'], { cwd: f.root, encoding: 'utf8', env, windowsHide: true })
  return { status: r.status, out: r.stdout + r.stderr }
}
const line = id => 'Summary\n\nRefs #1\nChange: ' + id + '\n'

test('an approved active folder passes with the helper output, an approved archived folder passes too', () => {
  const r = gate(scenario(), line('x'))
  assert.equal(r.status, 0, r.out)
  assert.match(r.out, /^build: ready$/m)

  const f = scenario()
  fs.mkdirSync(path.join(f.root, 'docs', 'archive'))
  git(f.root, 'mv', 'docs/changes/x', 'docs/archive/2026-12-22-x')
  commit(f.root, 'archive')
  const archived = gate(f, line('x'))
  assert.equal(archived.status, 0, archived.out)
  assert.match(archived.out, /docs\/archive\/\d{4}-\d{2}-\d{2}-x is ready/)
})

test('a stale design, a missing record, a missing folder and both folders at once fail and say why', () => {
  const stale = scenario()
  put(stale.root, 'docs/changes/x/plan.md', PLAN + 'edited after approval\n')
  commit(stale.root, 'edit')
  const s = gate(stale, line('x'))
  assert.equal(s.status, 1, s.out)
  assert.match(s.out, /^approval: stale /m)
  assert.match(s.out, /^build: hold$/m)

  const none = gate(scenario({ approve: false }), line('x'))
  assert.equal(none.status, 1, none.out)
  assert.match(none.out, /^approval: missing [0-9a-f]{64}$/m)
  assert.doesNotMatch(none.out, /build: ready/)

  const absent = gate(scenario(), line('nope'))
  assert.equal(absent.status, 1, absent.out)
  assert.match(absent.out, /needs exactly one folder, found none/)

  const both = scenario()
  put(both.root, 'docs/archive/2026-12-01-x/intent.md', INTENT)
  commit(both.root, 'archived copy')
  const b = gate(both, line('x'))
  assert.equal(b.status, 1, b.out)
  assert.match(b.out, /needs exactly one folder, found docs\/changes\/x, docs\/archive\/2026-12-01-x/)
})

test('a body without a Change line passes; two lines and a malformed id fail before any path is built', () => {
  const no = gate(scenario({ approve: false }), 'Summary\n\nRefs #1\n')
  assert.equal(no.status, 0, no.out)
  assert.equal(gate(scenario({ approve: false }), undefined).status, 0, 'a missing body is a body without a line')

  const two = gate(scenario(), line('x') + 'Change: y\n')
  assert.equal(two.status, 1, two.out)
  assert.match(two.out, /more than one Change line/)

  const sluggy = scenario()
  for (const bad of ['', 'X', 'a_b', 'a b', '-a', 'a-', 'a--b', '../x', 'docs/changes/x', 'x/', 'x;rm', 'x ($(id))']) {
    const r = gate(sluggy, 'Change: ' + bad + '\n')
    assert.equal(r.status, 1, JSON.stringify(bad) + ': ' + r.out)
    assert.match(r.out, /not a lowercase kebab slug/, JSON.stringify(bad))
  }
})

// A repository whose main already holds `x` unapproved, then a branch that edits it with the callback.
function onMain(edit) {
  const root = repository()
  put(root, 'docs/changes/x/intent.md', INTENT)
  commit(root, 'base')
  git(root, 'switch', '-q', '-c', 'change/work')
  edit(root)
  commit(root, 'work')
  return { root }
}

test('a pull request that moves only its own change documents passes without approval', () => {
  const draft = onMain(root => put(root, 'docs/changes/x/plan.md', PLAN))
  const d = gate(draft, line('x'), { id: 'work' })
  assert.equal(d.status, 0, d.out)
  assert.match(d.out, /only the documents of change x move/)

  // An abandoned change's archive move: the folder leaves docs/changes and appears in docs/archive.
  const moved = onMain(root => { fs.mkdirSync(path.join(root, 'docs', 'archive')); git(root, 'mv', 'docs/changes/x', 'docs/archive/2026-12-02-x') })
  const a = gate(moved, line('x'), { id: 'work' })
  assert.equal(a.status, 0, a.out)
  assert.match(a.out, /only the documents of change x move/)

  // The same edit under another change's line is not that change's own documents.
  const other = onMain(root => put(root, 'docs/changes/x/plan.md', PLAN))
  const o = gate(other, line('y'), { id: 'work' })
  assert.equal(o.status, 1, o.out)
})

test('a file renamed from outside into the folder is not a documents-only change', () => {
  const f = onMain(root => git(root, 'mv', 'src/a.js', 'docs/changes/x/a.js'))
  const r = gate(f, line('x'), { id: 'work' })
  assert.equal(r.status, 1, r.out)
  assert.doesNotMatch(r.out, /only the documents/)
  assert.match(r.out, /not ready to build/)
})

test('the change-approval workflow runs again on an edited body, with a read-only token alone and no shell interpolation', () => {
  const read = name => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', name), 'utf8').replace(/\r\n/g, '\n')
  const yml = read('change-approval.yml')
  assert.match(yml, /^on:\n  pull_request:\n    branches: \[main\]\n    types: \[opened, synchronize, reopened, edited\]\n/m)
  assert.match(yml, /^permissions:\n  contents: read\njobs:\n  change-approval:\n/m)
  assert.equal(yml.match(/permissions:/g).length, 1)
  assert.match(yml, /^  group: \$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}\n  cancel-in-progress: true$/m)
  assert.match(yml, /^          PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}$/m)
  assert.match(yml, /^        run: node tests\/change-approval\.cjs HEAD\^1 HEAD$/m)
  assert.match(yml, /persist-credentials: false/)
  assert.match(yml, /fetch-depth: 2\n/)
  assert.doesNotMatch(yml, /write|TOKEN|github\.token|secrets\./)
  for (const run of yml.match(/^\s+run: .*$/gm)) assert.doesNotMatch(run, /\$\{\{/, 'no expression inside a script')
  assert.doesNotMatch(read('test.yml'), /change-approval/)
})
