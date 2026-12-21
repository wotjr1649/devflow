'use strict'
// The change-approval merge gate (docs/specs/repository.md, #541): tests/change-approval.cjs runs on a pull request's
// merge commit and checks the folder its Change line names. Each case builds a temporary repository whose task branch is
// merged into main with --no-ff, as GitHub does, so HEAD^1 is the base. No test uses the network.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { check, git, tmp, INTENT, PLAN, accept, commitRecord } = require('./folder-approval-support.cjs')

const script = path.join(__dirname, 'change-approval.cjs')
const put = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
  fs.writeFileSync(path.join(root, rel), text)
}
const commit = (root, message) => { git(root, 'add', '-A'); git(root, 'commit', '-qm', message) }

// A repository on a task branch with the change documents of `id`, one outside file and, when approve is set, a
// record-only commit approving both gates. The caller edits the branch and then merges it.
function scenario({ id = 'x', approve = true } = {}) {
  const root = tmp()
  git(root, 'init', '-q')
  put(root, 'README', 'base\n')
  commit(root, 'base')
  git(root, 'switch', '-q', '-c', 'change/' + id)
  const folder = path.join(root, 'docs', 'changes', id)
  put(root, 'docs/changes/' + id + '/intent.md', INTENT)
  put(root, 'docs/changes/' + id + '/plan.md', PLAN)
  put(root, 'src/a.js', 'a\n')
  commit(root, 'documents and code')
  const f = { root, folder, env: check.realEnv }
  if (approve) {
    for (const gate of ['intent', 'design']) assert.equal(accept(f, gate).code, 0)
    commitRecord(f)
  }
  return f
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
  assert.equal(check.main(['archive', f.folder], () => '', f.env, f.root).code, 0)
  put(f.root, 'src/b.js', 'b\n')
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
  assert.match(s.out, /^design: stale /m)
  assert.match(s.out, /^build: hold$/m)

  const none = gate(scenario({ approve: false }), line('x'))
  assert.equal(none.status, 1, none.out)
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
  const root = tmp()
  git(root, 'init', '-q')
  put(root, 'README', 'base\n')
  put(root, 'src/a.js', 'a\n')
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

test('an approval whose source is a pull request the helper cannot prove fails as unverified', () => {
  const f = scenario()
  const record = path.join(f.folder, 'approval.json')
  fs.writeFileSync(record, fs.readFileSync(record, 'utf8').replace(/"source": "chat"/g, '"source": "PR #5"'))
  commit(f.root, 'claim a pull request source')
  const r = gate(f, line('x'))
  assert.equal(r.status, 1, r.out)
  assert.doesNotMatch(r.out, /^build: ready$/m)
  assert.match(r.out, /not ready to build/)
})

test('test.yml runs the gate as its own pull-request job with the body in env, a read-only token and no shell interpolation', () => {
  const yml = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'test.yml'), 'utf8').replace(/\r\n/g, '\n')
  const job = /^  change-approval:\n((?:    .*\n|\n)+)/m.exec(yml)?.[1]
  assert.ok(job, 'a top-level change-approval job')
  assert.match(job, /^    if: github\.event_name == 'pull_request'$/m)
  assert.match(job, /^    permissions:\n      contents: read\n      pull-requests: read$/m)
  assert.match(job, /^          PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}$/m)
  assert.match(job, /^          GH_TOKEN: \$\{\{ github\.token \}\}$/m)
  assert.match(job, /^        run: node tests\/change-approval\.cjs HEAD\^1 HEAD$/m)
  assert.match(job, /persist-credentials: false/)
  assert.match(job, /fetch-depth: 0/)
  assert.doesNotMatch(job, /write/)
  for (const run of job.match(/^\s+run: .*$/gm)) assert.doesNotMatch(run, /\$\{\{/, 'no expression inside a script')
  // The job is not a step of the matrix job that the ruleset requires.
  const testJob = yml.slice(yml.indexOf('\n  test:\n'), yml.indexOf('\n  change-approval:\n'))
  assert.doesNotMatch(testJob, /change-approval/)
})
