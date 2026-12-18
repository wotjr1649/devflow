'use strict'
// Folder approval history cases for skills/devflow/scripts/devflow-check.cjs (spec rules 1-7 of
// docs/archive/i420-folder-approval/spec.md). They cover chat proof, record commits, merges, rename reading and Git
// settings. Each folder lives in a temporary Git repository. Other cases are in folder-approval.test.js and
// approval-pr.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { check, GITC, cleanEnv, git, tmp, INTENT, refDigest, change, helper, verdicts, shown, accept, recordPath,
  readRecord, commitRecord, archive } = require('./folder-approval-support.cjs')

test('stage distinguishes a Git-free copy from a failed source check and needs no Git on a draft', () => {
  const f = change({ 'intent.md': INTENT })
  const calls = []
  const env = { run(cmd) {
    calls.push(cmd)
    return { code: 'ENOENT', stdout: '', stderr: '' }
  } }
  const stage = folder => helper({ ...f, env }, 'stage', folder)
  assert.equal(stage(f.folder).code, 0)
  assert.deepEqual(calls, [])
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const copy = tmp()
  fs.cpSync(f.folder, copy, { recursive: true })
  const digest = refDigest({ 'intent.md': INTENT })
  for (const [folder, reason, label] of [[f.folder, 'git failed', 'Plan (intent unverified)'],
    [copy, 'no git', 'context required (Git-free approval)']]) {
    assert.deepEqual(stage(folder), {
      code: 1, out: 'intent: unverified ' + digest + ' (' + reason + ')\ndesign: missing\nbuild: hold\ncurrent document stage: ' + label,
    })
  }
  assert.deepEqual(calls, ['git', 'git'])
})

test('approval runs no program a repository configures: no git status, no fsmonitor (chat proof)', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const marker = path.join(tmp(), 'ran')
  const script = path.join(tmp(), 'fsmonitor.sh').split(path.sep).join('/')
  fs.writeFileSync(script, '#!/bin/sh\necho ran > "' + marker.split(path.sep).join('/') + '"\n')
  git(f.root, 'config', 'core.fsmonitor', 'sh ' + script)
  // The control: Git itself runs the configured program for a status.
  git(f.root, 'status', '--porcelain')
  assert.ok(fs.existsSync(marker), 'the fsmonitor program did not run for git status')
  fs.unlinkSync(marker)
  assert.match(verdicts(f).intent, /^approved /)
  assert.equal(helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner').code, 0)
  assert.ok(!fs.existsSync(marker), 'approval ran a repository-configured program')
})

test('approval runs no signature program a repository configures (chat proof)', t => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  // The record commit gains a signature header, so a log that shows signatures calls gpg.program.
  const raw = spawnSync('git', [...GITC, 'cat-file', 'commit', 'HEAD'], { cwd: f.root, encoding: 'utf8', env: cleanEnv }).stdout
  const signed = raw.replace(/^(committer .*)$/m, '$1\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n iQEzBAABCAAdFiEE\n -----END PGP SIGNATURE-----')
  const made = spawnSync('git', [...GITC, 'hash-object', '-t', 'commit', '-w', '--stdin'], { cwd: f.root, input: signed, encoding: 'utf8', env: cleanEnv })
  assert.equal(made.status, 0, made.stderr)
  git(f.root, 'update-ref', 'HEAD', made.stdout.trim())
  const marker = path.join(tmp(), 'ran')
  const script = path.join(tmp(), 'gpg.sh')
  fs.writeFileSync(script, '#!/bin/sh\necho ran > "' + marker.split(path.sep).join('/') + '"\n', { mode: 0o755 })
  git(f.root, 'config', 'gpg.program', script.split(path.sep).join('/'))
  git(f.root, 'config', 'log.showSignature', 'true')
  // The control: Git itself runs the configured program for a log of the signed commit.
  spawnSync('git', [...GITC, 'log', '-1'], { cwd: f.root, encoding: 'utf8', env: cleanEnv })
  if (!fs.existsSync(marker)) return t.skip('this Git did not run the configured signature program')
  fs.unlinkSync(marker)
  assert.match(verdicts(f).intent, /^approved /)
  assert.ok(!fs.existsSync(marker), 'approval ran a repository-configured signature program')
})

for (const spelling of ['\\\\host\\share\\folder', '//host/share/folder']) {
  // Only Windows reads these spellings as network paths; POSIX resolves them to local ones.
  test(`approve and approval refuse a network folder before touching it (${spelling})`, { skip: process.platform !== 'win32' && 'network spellings are Windows paths' }, t => {
    const f = change()
    for (const name of ['statSync', 'lstatSync', 'openSync', 'readdirSync']) {
      const real = fs[name]
      t.mock.method(fs, name, (...args) => {
        if (typeof args[0] === 'string') assert.equal(args[0].startsWith(spelling), false, name + ' touched ' + args[0])
        return real(...args)
      })
    }
    const env = { vars: f.env.vars, run() { throw new Error('git must not start') } }
    const r = check.main(['approve', spelling, 'intent', '0'.repeat(64), '--by', 'owner'], () => '', env, f.root)
    assert.deepEqual([r.code, r.out], [1, 'refused: not a local path'])
    const a = check.main(['approval', spelling], () => '', env, f.root)
    assert.equal(a.code, 1)
    assert.match(a.out, /not a local path/)
  })
}

test('a record edited after its commit is not committed, even when Git is told to ignore the change', () => {
  const flags = [['assume-unchanged'], ['skip-worktree']]
  for (const [flag] of flags) {
    const f = change()
    assert.equal(accept(f, 'intent').code, 0)
    commitRecord(f)
    git(f.root, 'update-index', '--' + flag, recordPath(f))
    assert.equal(accept(f, 'design').code, 0)
    assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '', flag + ' hides the edit from git status')
    const v = verdicts(f)
    assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed\)$/, flag)
    assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed\)$/, flag)
  }
  // Staged but not committed, with the work tree back at the committed text: the index differs from HEAD.
  const g = change()
  assert.equal(accept(g, 'intent').code, 0)
  commitRecord(g)
  const committed = fs.readFileSync(recordPath(g), 'utf8')
  assert.equal(accept(g, 'design').code, 0)
  git(g.root, 'add', recordPath(g))
  fs.writeFileSync(recordPath(g), committed)
  assert.match(verdicts(g).intent, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  // A CRLF checkout of the committed record still matches it as parsed JSON.
  fs.writeFileSync(recordPath(g), committed.replace(/\n/g, '\r\n'))
  git(g.root, 'reset', '-q', '--', recordPath(g))
  assert.match(verdicts(g).intent, /^approved /)
})

// A side branch with its own work and a record-only commit, merged --no-ff into main after main moved on.
function sideMerge({ bundle = false, afterRecord } = {}) {
  const f = change()
  git(f.root, 'checkout', '-q', '-b', 'side')
  fs.writeFileSync(path.join(f.root, 'side.txt'), 'side work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'side work')
  assert.equal(accept(f, 'intent').code, 0)
  if (bundle) fs.writeFileSync(path.join(f.root, 'side.txt'), 'side work, again\n')
  git(f.root, 'add', '-A')
  git(f.root, 'commit', '-qm', 'approve')
  const g = afterRecord ? afterRecord(f) : f
  git(f.root, 'checkout', '-q', 'main')
  fs.writeFileSync(path.join(f.root, 'main.txt'), 'main work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'main work')
  return g
}
test('a merge that brought other files is proven by a record-only commit on its second parent (#444)', () => {
  const f = sideMerge()
  git(f.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  assert.equal(git(f.root, 'log', '--first-parent', '--format=%s', '--', recordPath(f)), 'merge side')
  const v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.equal(v.build, 'hold', 'build follows the design gate, still missing')
})

test('a merge that changed the entry, an octopus merge, or a side commit that bundled the record is not proven (#444)', () => {
  const rewritten = sideMerge()
  git(rewritten.root, 'merge', '-q', '--no-ff', '--no-commit', 'side')
  const record = readRecord(rewritten)
  record.gates.intent.by = 'someone else'
  fs.writeFileSync(recordPath(rewritten), JSON.stringify(record, null, 2) + '\n')
  git(rewritten.root, 'add', '-A')
  git(rewritten.root, 'commit', '-qm', 'merge side, record rewritten')
  assert.match(verdicts(rewritten).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)

  const octopus = sideMerge()
  git(octopus.root, 'checkout', '-q', '-b', 'third', 'main~1')
  fs.writeFileSync(path.join(octopus.root, 'third.txt'), 'third work\n')
  git(octopus.root, 'add', '.')
  git(octopus.root, 'commit', '-qm', 'third work')
  git(octopus.root, 'checkout', '-q', 'main')
  git(octopus.root, 'merge', '-q', '--no-ff', '-m', 'octopus', 'side', 'third')
  assert.equal(git(octopus.root, 'rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 4)
  assert.match(verdicts(octopus).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)

  const bundled = sideMerge({ bundle: true })
  git(bundled.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  const v = verdicts(bundled)
  assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('a shallow boundary is not taken for a root commit: a record it holds alone proves nothing (#444)', () => {
  const root = tmp()
  git(root, 'init', '-q')
  fs.writeFileSync(path.join(root, 'other.txt'), 'other\n')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'root')
  const f = { root, folder: path.join(root, 'docs', 'changes', 'x'), env: check.realEnv }
  fs.mkdirSync(f.folder, { recursive: true })
  fs.writeFileSync(path.join(f.folder, 'intent.md'), INTENT)
  assert.equal(accept(f, 'intent').code, 0)
  // The real history commits the record with another change: other.txt removed, so the tree holds only the record.
  git(root, 'rm', '-q', 'other.txt')
  git(root, 'add', recordPath(f))
  git(root, 'commit', '-qm', 'record with another change')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'documents')
  assert.match(verdicts(f).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/, 'the full history')
  const clone = path.join(tmp(), 'clone')
  git(root, 'clone', '-q', '--depth', '2', 'file://' + (process.platform === 'win32' ? '/' : '') + root.replaceAll('\\', '/'), clone)
  assert.equal(git(clone, 'rev-parse', '--is-shallow-repository'), 'true')
  const shallow = { root: clone, folder: path.join(clone, 'docs', 'changes', 'x'), env: check.realEnv }
  assert.match(verdicts(shallow).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/, 'the shallow clone')
})

test('a merge that brought only the record stays record-only, and a side-branch archive move stays proven (#444)', () => {
  const f = change()
  git(f.root, 'checkout', '-q', '-b', 'side')
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  git(f.root, 'checkout', '-q', 'main')
  git(f.root, 'merge', '-q', '--no-ff', '-m', 'merge record', 'side')
  assert.equal(git(f.root, 'diff', '--name-only', 'HEAD^1', 'HEAD'), 'docs/changes/x/approval.json')
  assert.match(verdicts(f).intent, /^approved /)

  const moved = sideMerge({ afterRecord: g => archive(g) })
  git(moved.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  assert.ok(fs.existsSync(path.join(moved.folder, 'approval.json')))
  assert.match(verdicts(moved).intent, /^approved /)
})

test('the rename reader takes a status only where an entry starts, and only exact renames', () => {
  assert.deepEqual(check.exactRenames('A\0R100\0M\0docs/x/intent.md\0'), [])
  assert.deepEqual(check.exactRenames('C100\0a\0b\0M\0R100\0'), [])
  assert.deepEqual(check.exactRenames('R087\0a\0b\0R100\0c\0d\0M\0e\0'), [['c', 'd']])
  assert.deepEqual(check.exactRenames(''), [])
})

test('the folder before a move is the one intent.md came from, only from a file named intent.md', () => {
  assert.equal(check.folderBefore('R100\0docs/changes/x/intent.md\0docs/changes/archive/x/intent.md\0', 'docs/changes/archive/x/'),
    'docs/changes/x/')
  assert.equal(check.folderBefore('R100\0source/copy-intent.md\0docs/x/intent.md\0', 'docs/x/'), 'docs/x/')
  assert.equal(check.folderBefore('R100\0intent.md\0a/intent.md\0', 'a/'), '')
  assert.equal(check.folderBefore('R087\0b/intent.md\0a/intent.md\0', 'a/'), 'a/')
})

test('a commit that also moved a submodule is not record-only, whatever diff.ignoreSubmodules says', () => {
  const f = change()
  git(f.root, 'config', 'diff.ignoreSubmodules', 'all')
  assert.equal(accept(f, 'intent').code, 0)
  const head = git(f.root, 'rev-parse', 'HEAD')
  git(f.root, 'update-index', '--add', '--cacheinfo', '160000,' + head + ',sub')
  commitRecord(f)
  const v = verdicts(f)
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (record not committed alone)')
})

test('a diff.relative setting does not change which file a record commit changed', () => {
  const f = change()
  git(f.root, 'config', 'diff.relative', 'true')
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(f, gate).code, 0)
    commitRecord(f)
  }
  const v = verdicts(f)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
})
