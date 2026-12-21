'use strict'
// approve --commit and archive in skills/devflow/scripts/devflow-check.cjs (criteria 4 and 5 of
// docs/changes/cycle-lite/spec.md; contract: docs/specs/checks.md). Each case runs in a temporary Git repository with a
// local bare origin, so the branch, the default-branch and the index conditions are real Git state.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('node:child_process')
const { check, git, cleanEnv, tmp, INTENT, PLAN, change, helper, verdicts, accept, recordPath, readRecord, commitRecord, edit } =
  require('./folder-approval-support.cjs')

const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const head = f => git(f.root, 'rev-parse', 'HEAD')
const RECORD = 'docs/changes/x/approval.json'

// A task branch checked out from main, with origin/HEAD naming main. The helper's Git reads an empty home, so the
// machine's own Git configuration cannot add hooks or signing.
function repo(branch = 'task') {
  const f = change()
  const home = tmp()
  git(f.root, 'config', 'user.name', 't')
  git(f.root, 'config', 'user.email', 't@example.com')
  git(f.root, 'config', 'commit.gpgsign', 'false')
  const bare = tmp()
  git(bare, 'init', '-q', '--bare')
  git(f.root, 'remote', 'add', 'origin', bare)
  git(f.root, 'push', '-q', 'origin', 'main')
  git(f.root, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
  if (branch !== 'main') git(f.root, 'switch', '-q', '-c', branch)
  return { ...f, env: { ...check.realEnv, vars: { ...cleanEnv, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home } } }
}
// The helper's runner with one Git call replaced: replace(args, run) returns a result, or undefined to run it as is.
const intercept = (f, replace) => ({ ...f, env: { ...f.env, run: (cmd, args, opts) => replace(args, () => f.env.run(cmd, args, opts)) ?? f.env.run(cmd, args, opts) } })
const isCommit = args => args.includes('commit')

test('approve --commit commits the record alone: a new record, a tracked one and a staged one', () => {
  const f = repo()
  const start = head(f)
  assert.equal(accept(f, 'intent').code, 0)
  assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '?? ' + RECORD)
  assert.equal(head(f), start)
  // An untracked record holding both gates, with other work unstaged and untracked beside it.
  edit(f, 'plan.md', PLAN)
  fs.writeFileSync(path.join(f.root, 'other.txt'), 'x')
  const r = accept(f, 'design', '--commit')
  assert.equal(r.code, 0, r.out)
  const [gate, commit] = r.out.split('\n')
  assert.match(gate, /^design: approved [0-9a-f]{64}$/)
  assert.equal(commit, 'commit: ' + head(f).slice(0, 12))
  assert.equal(git(f.root, 'rev-parse', 'HEAD^'), start)
  assert.equal(git(f.root, 'diff', '--name-only', 'HEAD^', 'HEAD'), RECORD)
  assert.equal(git(f.root, 'log', '-1', '--format=%s'), 'Record devflow approval for x')
  assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '?? other.txt')
  const v = verdicts(f)
  assert.deepEqual([v.code, v.build, v.intent.split(' ')[0], v.design.split(' ')[0]], [0, 'ready', 'approved', 'approved'])
  assert.deepEqual(Object.keys(readRecord(f).gates), ['intent', 'design'])
})

test('approve --commit commits a changed tracked record and a record already staged', () => {
  const f = repo()
  assert.match(accept(f, 'intent', '--commit').out, /\ncommit: [0-9a-f]{12}$/)
  const first = head(f)
  assert.equal(git(f.root, 'ls-files', RECORD), RECORD)
  const r = accept(f, 'design', '--commit')
  assert.match(r.out, /^design: approved [0-9a-f]{64}\ncommit: [0-9a-f]{12}$/)
  assert.equal(git(f.root, 'rev-parse', 'HEAD^'), first)
  assert.equal(git(f.root, 'diff', '--name-only', 'HEAD^', 'HEAD'), RECORD)

  const g = repo()
  assert.equal(accept(g, 'intent').code, 0)
  git(g.root, 'add', RECORD)
  const staged = accept(g, 'design', '--commit')
  assert.match(staged.out, /\ncommit: [0-9a-f]{12}$/)
  assert.equal(git(g.root, 'diff', '--name-only', 'HEAD^', 'HEAD'), RECORD)
  assert.equal(verdicts(g).build, 'ready')
})

// Each case leaves the record written, HEAD where it was and the reason on the commit line.
function skipped(name, setup, reason) {
  test('approve --commit skips on ' + name, () => {
    const f = setup()
    const start = head(f)
    const r = accept(f, 'intent', '--commit')
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /^intent: unverified [0-9a-f]{64} \(record not committed\)\ncommit: skipped \(/)
    assert.equal(r.out.split('\n')[1], 'commit: skipped (' + reason + ')')
    assert.equal(head(f), start)
    assert.deepEqual(Object.keys(readRecord(f).gates), ['intent'])
  })
}
skipped('the default branch', () => repo('main'), 'default branch')
skipped('an unknown default branch', () => {
  const f = repo()
  git(f.root, 'symbolic-ref', '--delete', 'refs/remotes/origin/HEAD')
  return f
}, 'default branch unknown')
skipped('a detached HEAD', () => { const f = repo(); git(f.root, 'checkout', '-q', '--detach'); return f }, 'detached HEAD')
skipped('another staged file', () => {
  const f = repo()
  fs.writeFileSync(path.join(f.root, 'other.txt'), 'x')
  git(f.root, 'add', 'other.txt')
  return f
}, 'other staged changes')
skipped('a commit hook file', () => {
  const f = repo()
  const dir = path.join(f.root, '.git', 'hooks')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'pre-commit'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  return f
}, 'commit hooks')
skipped('a hook in a configured hooks directory', () => {
  const f = repo()
  const dir = path.join(f.root, 'myhooks')
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'post-commit'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  git(f.root, 'config', 'core.hooksPath', dir)
  return f
}, 'commit hooks')
skipped('hook configuration', () => { const f = repo(); git(f.root, 'config', 'hook.x.command', 'true'); return f }, 'commit hooks')

test('approve --commit outside Git writes the record and says there is no Git', () => {
  const root = tmp()
  const folder = path.join(root, 'docs', 'changes', 'x')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'intent.md'), INTENT)
  fs.writeFileSync(path.join(folder, 'plan.md'), PLAN)
  const f = { root, folder, env: check.realEnv }
  const r = accept(f, 'intent', '--commit')
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /^intent: unverified [0-9a-f]{64} \(no git\)\ncommit: skipped \(no git\)$/)
  assert.deepEqual(Object.keys(readRecord(f).gates), ['intent'])
})

test('approve --commit reports a failed commit with HEAD unchanged and the record staged', () => {
  const f = repo()
  git(f.root, 'config', 'commit.gpgsign', 'true')
  git(f.root, 'config', 'gpg.program', path.join(f.root, 'no-such-gpg'))
  const start = head(f)
  const r = accept(f, 'intent', '--commit')
  assert.equal(r.code, 0, r.out)
  const [gate, commit] = r.out.split('\n')
  assert.match(gate, /^intent: unverified [0-9a-f]{64} \(record not committed\)$/)
  assert.match(commit, /^commit: failed \(.+\)$/)
  assert.equal(head(f), start)
  assert.equal(git(f.root, 'diff', '--cached', '--name-only'), RECORD)
})

test('approve --commit keeps a timed-out or unexpected commit apart and undoes nothing', () => {
  // A timeout whose Git call never ran, and one that finished first: both are unknown, and HEAD stays as Git left it.
  const idle = repo()
  const idleStart = head(idle)
  const timedOut = accept(intercept(idle, args => isCommit(args) ? { code: 'ETIMEDOUT', stdout: '', stderr: '' } : undefined), 'intent', '--commit')
  assert.equal(timedOut.code, 0)
  assert.equal(timedOut.out.split('\n')[1], 'commit: unknown (git commit ETIMEDOUT)')
  assert.equal(head(idle), idleStart)

  const done = repo()
  const doneStart = head(done)
  const late = accept(intercept(done, (args, run) => { if (!isCommit(args)) return; run(); return { code: 'ETIMEDOUT', stdout: '', stderr: '' } }), 'intent', '--commit')
  assert.equal(late.out.split('\n')[1], 'commit: unknown (git commit ETIMEDOUT)')
  assert.notEqual(head(done), doneStart)

  // HEAD cannot be read after the commit.
  const blind = repo()
  let commits = 0
  const unread = accept(intercept(blind, (args, run) => {
    if (isCommit(args)) { commits++; return }
    if (commits && args.includes('rev-parse')) return { code: 128, stdout: '', stderr: 'fatal' }
  }), 'intent', '--commit')
  assert.equal(unread.out.split('\n')[1], 'commit: unknown (HEAD could not be read)')

  // Another file rides along: the commit is kept and reported.
  const extra = repo()
  const extraStart = head(extra)
  fs.writeFileSync(path.join(extra.root, 'other.txt'), 'x')
  const rode = accept(intercept(extra, (args, run) => {
    if (!isCommit(args)) return
    git(extra.root, 'add', 'other.txt')
    return extra.env.run('git', ['commit', '-m', 'both', '--', RECORD, 'other.txt'], { cwd: extra.root, env: extra.env.vars, requireExit: true })
  }), 'intent', '--commit')
  assert.match(rode.out.split('\n')[1], /^commit: unexpected [0-9a-f]{12}$/)
  assert.equal(rode.out.split('\n')[1].slice(-12), head(extra).slice(0, 12))
  assert.equal(git(extra.root, 'rev-parse', 'HEAD^'), extraStart)

  // The commit's parent is not the HEAD recorded before it.
  const moved = repo()
  const movedStart = head(moved)
  const parent = accept(intercept(moved, (args, run) => {
    if (!isCommit(args)) return
    // Advance HEAD without touching the index, where the record is already staged.
    git(moved.root, 'update-ref', 'HEAD', git(moved.root, 'commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'sneaked in'))
    return run()
  }), 'intent', '--commit')
  assert.match(parent.out.split('\n')[1], /^commit: unexpected [0-9a-f]{12}$/)
  assert.equal(git(moved.root, 'rev-list', '--count', movedStart + '..HEAD'), '2')
})

test('approve --commit is refused as a duplicate or alongside unknown options, and plain approve prints as before', () => {
  const f = repo()
  const digest = verdicts(f).intent.split(' ')[1]
  const usage = 'usage: devflow-check approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]'
  assert.deepEqual(helper(f, 'approve', f.folder, 'intent', digest, '--by', 'o', '--commit', '--commit'), { code: 2, out: usage })
  assert.deepEqual(helper(f, 'approve', f.folder, 'intent', digest, '--by', 'o', '--amend'), { code: 2, out: usage })
  assert.equal(fs.existsSync(recordPath(f)), false)
  const plain = helper(f, 'approve', f.folder, 'intent', digest, '--by', 'o')
  assert.match(plain.out, /^intent: unverified [0-9a-f]{64} \(record not committed\)$/)
})

// ---- archive

const dated = id => path.join('docs', 'archive', today() + '-' + id)
const archive = (f, folder = f.folder) => helper(f, 'archive', folder)

// An approved change, committed, ready to archive.
function approved() {
  const f = repo()
  assert.equal(accept(f, 'intent').code, 0)
  assert.equal(accept(f, 'design').code, 0)
  commitRecord(f)
  // The small path: no spec.md, and both gates still reach build: ready.
  assert.deepEqual(fs.readdirSync(f.folder).sort(), ['approval.json', 'intent.md', 'plan.md'])
  assert.equal(verdicts(f).build, 'ready')
  return f
}

test('archive moves a committed folder with git mv, commits nothing and keeps the approval provable', () => {
  const f = approved()
  const start = head(f)
  const r = archive(f)
  assert.deepEqual(r, { code: 0, out: 'archived: ' + dated('x').split(path.sep).join('/') })
  assert.equal(head(f), start)
  assert.equal(fs.existsSync(f.folder), false)
  const moved = path.join(f.root, dated('x'))
  assert.deepEqual(fs.readdirSync(moved).sort(), ['approval.json', 'intent.md', 'plan.md'])
  const status = git(f.root, 'status', '--porcelain', '-uall').split('\n').sort()
  assert.deepEqual(status, ['R  docs/changes/x/approval.json -> ' + dated('x').split(path.sep).join('/') + '/approval.json',
    'R  docs/changes/x/intent.md -> ' + dated('x').split(path.sep).join('/') + '/intent.md',
    'R  docs/changes/x/plan.md -> ' + dated('x').split(path.sep).join('/') + '/plan.md'].sort())
  git(f.root, 'commit', '-qm', 'archive')
  const after = { ...f, folder: moved }
  const v = verdicts(after)
  assert.deepEqual([v.code, v.intent.split(' ')[0], v.design.split(' ')[0], v.build], [0, 'approved', 'approved', 'ready'])
})

test('archive outside Git renames the folder and creates docs/archive', () => {
  const root = tmp()
  const folder = path.join(root, 'docs', 'changes', 'x')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'intent.md'), INTENT)
  const f = { root, folder, env: check.realEnv }
  assert.deepEqual(archive(f), { code: 0, out: 'archived: ' + dated('x').split(path.sep).join('/') })
  assert.equal(fs.readFileSync(path.join(root, dated('x'), 'intent.md'), 'utf8'), INTENT)
  assert.equal(fs.existsSync(folder), false)
})

test('archive takes one active change folder under docs/changes', () => {
  const f = approved()
  const usage = { code: 2, out: 'usage: devflow-check archive <folder>' }
  assert.deepEqual(helper(f, 'archive'), usage)
  assert.deepEqual(helper(f, 'archive', f.folder, f.folder), usage)
  assert.deepEqual(helper(f, 'archive', path.join(f.root, 'docs', 'changes', 'missing')), usage)
  assert.deepEqual(helper(f, 'archive', path.join(f.folder, 'intent.md')), usage)
  fs.mkdirSync(path.join(f.root, 'docs', 'elsewhere', 'y'), { recursive: true })
  assert.deepEqual(helper(f, 'archive', path.join(f.root, 'docs', 'elsewhere', 'y')), usage)
  fs.mkdirSync(path.join(f.root, 'src', 'changes', 'y'), { recursive: true })
  assert.deepEqual(helper(f, 'archive', path.join(f.root, 'src', 'changes', 'y')), usage)
  fs.mkdirSync(path.join(f.root, 'docs', 'changes', '2026-01-02-old'), { recursive: true })
  assert.deepEqual(helper(f, 'archive', path.join(f.root, 'docs', 'changes', '2026-01-02-old')), usage)
  assert.deepEqual(helper(f, 'archive', 'docs/changes/../changes/x'), { code: 1, out: 'refused: not a local path' })
  assert.equal(fs.existsSync(f.folder), true)
  assert.equal(fs.existsSync(path.join(f.root, 'docs', 'archive')), false)
})

// A link to a directory: a junction on Windows, which needs no privilege. Null where the platform cannot make it.
function link(target, at) {
  try { fs.symlinkSync(target, at, process.platform === 'win32' ? 'junction' : 'dir'); return true } catch { return false }
}

// Everything a refusal must leave alone.
const snapshot = f => ({ head: head(f), index: git(f.root, 'ls-files', '-s'), status: git(f.root, 'status', '--porcelain', '-uall', '--ignored'),
  folder: fs.readdirSync(f.folder).sort(), docs: fs.readdirSync(path.join(f.root, 'docs')).sort() })
function refused(f, reason, run = () => archive(f)) {
  const before = snapshot(f)
  const r = run()
  assert.deepEqual(r, { code: 1, out: 'refused: ' + reason })
  assert.deepEqual(snapshot(f), before)
}

test('archive refuses an existing target, even a dangling link, and a locked record', (t) => {
  const f = approved()
  fs.mkdirSync(path.join(f.root, 'docs', 'archive', today() + '-x'), { recursive: true })
  refused(f, 'target exists')
  fs.rmSync(path.join(f.root, 'docs', 'archive'), { recursive: true })
  const dangling = path.join(f.root, 'docs', 'archive')
  fs.mkdirSync(dangling)
  if (link(path.join(f.root, 'nowhere'), path.join(dangling, today() + '-x'))) refused(f, 'target exists')
  else t.diagnostic('the platform cannot create a dangling link')
  fs.rmSync(dangling, { recursive: true })
  fs.writeFileSync(path.join(f.folder, 'approval.json.lock'), '')
  refused(f, 'record locked')
})

test('archive refuses a link or junction at docs/archive, docs/changes or the folder, and a file at docs/archive', (t) => {
  const f = approved()
  const elsewhere = tmp()
  const archiveDir = path.join(f.root, 'docs', 'archive')
  if (link(elsewhere, archiveDir)) {
    refused(f, 'not a local path')
    assert.deepEqual(fs.readdirSync(elsewhere), [])
    fs.rmSync(archiveDir, { recursive: true, force: true })
  } else t.diagnostic('the platform cannot create a directory link')
  fs.writeFileSync(archiveDir, 'not a directory')
  refused(f, 'not a local path')
  fs.unlinkSync(archiveDir)

  const real = path.join(f.root, 'docs', 'real')
  fs.mkdirSync(real)
  git(f.root, 'mv', 'docs/changes/x', 'docs/real/x')
  git(f.root, 'commit', '-qm', 'move')
  const viaLink = path.join(f.root, 'docs', 'changes')
  fs.rmSync(viaLink, { recursive: true, force: true })
  if (link(real, viaLink)) {
    const through = { ...f, folder: path.join(viaLink, 'x') }
    const before = git(f.root, 'status', '--porcelain', '--ignored')
    assert.deepEqual(archive(through), { code: 1, out: 'refused: not a local path' })
    assert.equal(git(f.root, 'status', '--porcelain', '--ignored'), before)
    assert.equal(fs.existsSync(archiveDir), false)
  } else t.diagnostic('the platform cannot create a directory link')
})

// Every entry under a folder, to show that a refusal changed nothing.
const tree = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? [e.name + '/', ...tree(path.join(dir, e.name)).map(n => e.name + '/' + n)] : [e.name]).sort()

test('archive refuses a link or junction above docs or at docs itself, changing nothing', (t) => {
  // Above docs: the repository is reached through a link, so strictLocalPath alone would pass it.
  const f = approved()
  const holder = tmp()
  const alias = path.join(holder, 'alias')
  if (link(f.root, alias)) {
    const before = snapshot(f)
    assert.deepEqual(helper(f, 'archive', path.join(alias, 'docs', 'changes', 'x')), { code: 1, out: 'refused: not a local path' })
    assert.deepEqual(snapshot(f), before)
    assert.deepEqual(fs.readdirSync(holder), ['alias'])
  } else t.diagnostic('the platform cannot create a directory link')

  // At docs: no Git, so only the link walk can refuse it.
  const root = tmp()
  const real = path.join(root, 'real-docs')
  fs.mkdirSync(path.join(real, 'changes', 'x'), { recursive: true })
  fs.writeFileSync(path.join(real, 'changes', 'x', 'intent.md'), INTENT)
  if (link(real, path.join(root, 'docs'))) {
    const before = tree(real)
    const g = { root, folder: path.join(root, 'docs', 'changes', 'x'), env: check.realEnv }
    assert.deepEqual(archive(g), { code: 1, out: 'refused: not a local path' })
    assert.deepEqual(tree(real), before)
  } else t.diagnostic('the platform cannot create a directory link')
})

test('archive refuses every kind of uncommitted change in the folder', () => {
  const edits = {
    'a staged edit': f => { edit(f, 'plan.md', PLAN + 'More.\n'); git(f.root, 'add', '.') },
    'an unstaged edit': f => edit(f, 'plan.md', PLAN + 'More.\n'),
    'an unstaged deletion': f => fs.unlinkSync(path.join(f.folder, 'plan.md')),
    'a staged deletion': f => git(f.root, 'rm', '-q', 'docs/changes/x/plan.md'),
    'an untracked file': f => edit(f, 'notes.md', 'x'),
    'an ignored file': f => {
      fs.writeFileSync(path.join(f.root, '.gitignore'), '*.log\n')
      git(f.root, 'add', '.gitignore')
      git(f.root, 'commit', '-qm', 'ignore')
      edit(f, 'run.log', 'x')
    },
    'a staged edit undone in the work tree': f => {
      edit(f, 'plan.md', PLAN + 'More.\n')
      git(f.root, 'add', '.')
      edit(f, 'plan.md', PLAN)
    },
    'an edit hidden by assume-unchanged': f => {
      git(f.root, 'update-index', '--assume-unchanged', 'docs/changes/x/plan.md')
      edit(f, 'plan.md', PLAN + 'More.\n')
    },
    'a file hidden by skip-worktree': f => {
      git(f.root, 'update-index', '--skip-worktree', 'docs/changes/x/plan.md')
      edit(f, 'plan.md', PLAN + 'More.\n')
    },
    'a flag with no edit': f => git(f.root, 'update-index', '--assume-unchanged', 'docs/changes/x/plan.md'),
  }
  for (const [name, make] of Object.entries(edits)) {
    const f = approved()
    make(f)
    try { refused(f, 'uncommitted changes') } catch (e) { e.message = name + ': ' + e.message; throw e }
    assert.equal(fs.existsSync(path.join(f.root, 'docs', 'archive')), false, name)
  }
})

test('archive leaves other folders, other staged files and a failed git mv untouched', () => {
  const f = approved()
  fs.writeFileSync(path.join(f.root, 'other.txt'), 'x')
  fs.writeFileSync(path.join(f.root, 'docs', 'readme.md'), 'x')
  assert.equal(archive(f).code, 0)
  assert.equal(git(f.root, 'status', '--porcelain', '-uall').split('\n').filter(l => l.startsWith('??')).sort().join('|'),
    '?? docs/readme.md|?? other.txt')

  // A Git failure after the checks removes the directory the run created and moves nothing.
  const g = approved()
  const before = snapshot(g)
  const r = archive(intercept(g, args => args.includes('mv') ? { code: 128, stdout: '', stderr: 'fatal: simulated\n' } : undefined))
  assert.deepEqual(r, { code: 1, out: 'refused: git mv failed (fatal: simulated)' })
  assert.deepEqual(snapshot(g), before)
  assert.equal(fs.existsSync(path.join(g.root, 'docs', 'archive')), false)

  // A git mv that moves and then reports a timeout is unknown, never refused: the moved state is left as it is.
  const h = approved()
  const start = head(h)
  const r2 = archive(intercept(h, (args, run) => { if (!args.includes('mv')) return; run(); return { code: 'ETIMEDOUT', stdout: '', stderr: '' } }))
  assert.equal(r2.code, 1)
  assert.match(r2.out, /^archive: unknown \(git mv failed \(git exited ETIMEDOUT\) and the folder or target changed; nothing was undone\)$/)
  assert.equal(fs.existsSync(h.folder), false)
  assert.deepEqual(fs.readdirSync(path.join(h.root, dated('x'))).sort(), ['approval.json', 'intent.md', 'plan.md'])
  assert.equal(head(h), start)
  assert.match(git(h.root, 'status', '--porcelain'), /^R  docs\/changes\/x\/approval.json -> /)
})
