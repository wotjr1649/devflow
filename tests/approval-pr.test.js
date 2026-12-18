'use strict'
// Folder approval pull request cases for skills/devflow/scripts/devflow-check.cjs (spec rules 1-7 of
// docs/archive/i420-folder-approval/spec.md). They cover PR proof and archive moves. A fake gh stands in for GitHub,
// so no test uses the network. Other cases are in folder-approval.test.js and approval-history.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { check, cleanEnv, git, tmp, INTENT, PLAN, SPEC, refDigest, change, verdicts, accept, readRecord, commitRecord,
  edit, archive } = require('./folder-approval-support.cjs')

const ORIGIN = 'https://github.com/example/project.git'

// A repository with a GitHub origin and a fake gh first on PATH; the tests replace the runner, so gh never starts.
function ghFixture() {
  const dir = tmp()
  const root = path.join(dir, 'repo')
  fs.mkdirSync(root)
  git(root, 'init', '-q')
  fs.writeFileSync(path.join(root, 'tracked'), 'baseline\n')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'fixture')
  git(root, 'remote', 'add', 'origin', ORIGIN)
  const vars = { ...cleanEnv, HOME: dir, XDG_CONFIG_HOME: dir }
  delete vars.GH_CONFIG_DIR
  const bin = path.join(dir, 'bin')
  fs.mkdirSync(bin)
  const gh = path.join(bin, process.platform === 'win32' ? 'gh.EXE' : 'gh')
  fs.writeFileSync(gh, 'fake gh')
  if (process.platform === 'win32') vars.PATHEXT = '.EXE'
  vars.PATH = bin + path.delimiter + (vars.PATH || vars.Path || '')
  if (process.platform === 'win32') delete vars.Path
  return { dir, root, vars, gh }
}

// From now on the fake gh reports pull request 5 of github.com/example/project as given, with a request list of its own.
// No real gh or network is used. f.shas holds the commits that pick chooses the merge commit from.
function serve(f, { pick = s => s.merge, merged = true, repo = 'example/project', fail = false, anyRepo = false } = {}) {
  const sha = pick(f.shas)
  const ghCalls = []
  f.env = { vars: f.vars, run(cmd, args, opts) {
    if (cmd === 'git') return check.realEnv.run(cmd, args, opts)
    assert.equal(cmd, f.gh, 'only the fake gh may run')
    ghCalls.push(args)
    const endpoint = args.find(a => a.startsWith('repos/'))
    if (fail || (endpoint !== 'repos/example/project/pulls/5' && !anyRepo)) return { code: 1, stdout: '', stderr: 'HTTP 404' }
    return { code: 0, stdout: merged + '\t' + sha + '\t' + repo + '\n', stderr: '' }
  } }
  f.ghCalls = ghCalls
}

// Approves both gates from pull request 5 under the current response and commits the record alone.
function approvePr(f) {
  for (const gate of ['intent', 'design']) {
    const r = accept(f, gate, '--pr', '5')
    assert.equal(r.code, 0, r.out)
  }
  assert.equal(readRecord(f).gates.intent.source, 'PR #5')
  commitRecord(f)
}

function pullRequest({ variant, ...response } = {}) {
  const f = ghFixture()
  f.folder = path.join(f.root, 'docs', 'changes', 'x')
  fs.mkdirSync(f.folder, { recursive: true })
  const write = intent => { edit(f, 'intent.md', intent); edit(f, 'plan.md', PLAN) }
  const commit = message => { git(f.root, 'add', '.'); git(f.root, 'commit', '-qm', message); return git(f.root, 'rev-parse', 'HEAD') }
  write(INTENT + 'Older text.\n')
  const old = commit('old documents')
  write(INTENT)
  const merge = commit('merge commit')
  // A commit whose tree holds a spec.md, or a plan.md that is a link entry (mode 120000), then the plain state again.
  let special
  if (variant === 'spec') {
    edit(f, 'spec.md', SPEC)
    special = commit('with a spec')
    fs.unlinkSync(path.join(f.folder, 'spec.md'))
    commit('without a spec')
  } else if (variant === 'link') {
    const blob = path.join(tmp(), 'blob')
    fs.writeFileSync(blob, PLAN)
    const id = git(f.root, 'hash-object', '-w', blob)
    const entry = mode => git(f.root, 'update-index', '--add', '--cacheinfo', mode + ',' + id + ',docs/changes/x/plan.md')
    entry('120000')
    git(f.root, 'commit', '-qm', 'plan.md as a link')
    special = git(f.root, 'rev-parse', 'HEAD')
    entry('100644')
    git(f.root, 'commit', '-qm', 'plan.md as a file')
  }
  git(f.root, 'checkout', '-q', '-b', 'side')
  git(f.root, 'commit', '-q', '--allow-empty', '-m', 'side')
  const side = git(f.root, 'rev-parse', 'HEAD')
  git(f.root, 'checkout', '-q', 'main')
  f.shas = { old, merge, side, special }
  serve(f, response)
  approvePr(f)
  return f
}

test('stage defers PR proof before remote lookup while approval still checks the actual source', () => {
  const f = pullRequest()
  const run = f.env.run
  const queries = []
  f.env.run = (cmd, args, opts) => {
    queries.push([cmd, args])
    return run(cmd, args, opts)
  }
  const stage = () => check.main(['stage', f.folder], () => '', f.env, f.root)
  const deferred = {
    code: 1,
    out: 'intent: deferred ' + refDigest({ 'intent.md': INTENT }) + ' (PR proof)\n' +
      'design: deferred ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }) + ' (PR proof)\n' +
      'build: hold\ncurrent document stage: context required (PR proof)',
  }
  assert.deepEqual(stage(), deferred)
  git(f.root, 'remote', 'set-url', 'origin', 'https://github.com/other/project.git')
  assert.deepEqual(stage(), deferred)
  assert.deepEqual(queries.map(([cmd, args]) => [cmd, args.includes('--is-inside-work-tree')]), [['git', true], ['git', true]])
  assert.equal(verdicts(f).build, 'hold')
  git(f.root, 'remote', 'set-url', 'origin', 'https://github.com/example/project.git')
  assert.equal(verdicts(f).build, 'ready')
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  queries.length = 0
  const mixed = stage()
  assert.equal(mixed.code, 1)
  assert.equal(mixed.out, deferred.out.replace(/^intent:.+/, 'intent: approved ' + refDigest({ 'intent.md': INTENT })))
  assert.ok(queries.every(([cmd, args]) => cmd === 'git' && !args.includes('remote')))
  edit(f, 'intent.md', INTENT + 'Revised.\n')
  queries.length = 0
  assert.match(stage().out, /current document stage: Plan \(intent stale\)$/)
  assert.deepEqual(queries, [])
})

test('a PR source is approved only when the fake gh reports it merged with the same content (PR proof)', () => {
  const ok = pullRequest()
  const v = verdicts(ok)
  assert.match(v.intent, /^approved /)
  assert.match(v.design, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  assert.ok(ok.ghCalls.length > 0)
  const fork = 'https://github.com/other/fork.git'
  const unverified = [
    ['other content', { pick: s => s.old }],
    ['merge commit not an ancestor of HEAD', { pick: s => s.side }],
    ['merge commit not present locally', { pick: () => 'e'.repeat(40) }],
    ['open', { merged: false }],
    ['other repository', { origin: fork }],
    ['other repository reported', { origin: fork, anyRepo: true }],
    ['failing gh', { fail: true }],
  ]
  // The cases share the history of ok. Each returns to the merge commit, sets its origin, then approves under its own response.
  for (const [name, { origin = ORIGIN, ...response }] of unverified) {
    git(ok.root, 'checkout', '-q', '--detach', ok.shas.merge)
    git(ok.root, 'remote', 'set-url', 'origin', origin)
    serve(ok, response)
    approvePr(ok)
    const w = verdicts(ok)
    const endpoint = 'repos/' + origin.slice('https://github.com/'.length, -'.git'.length) + '/pulls/5'
    assert.ok(ok.ghCalls.length > 0 && ok.ghCalls.every(args => args.includes(endpoint)), name)
    assert.match(w.intent, /^unverified [0-9a-f]{64} \(.+\)$/, name)
    assert.match(w.design, /^unverified [0-9a-f]{64} \(.+\)$/, name)
    assert.deepEqual([w.code, w.build], [1, 'hold'], name)
  }
  // The bound set at the merge commit decides before any hashing: the intent gate binds intent.md alone.
  for (const variant of ['spec', 'link']) {
    const f = pullRequest({ variant, pick: s => s.special })
    const w = verdicts(f)
    assert.match(w.intent, /^approved /, variant)
    assert.match(w.design, /^unverified [0-9a-f]{64} \(.+\)$/, variant)
    assert.deepEqual([w.code, w.build], [1, 'hold'], variant)
    if (variant === 'spec') {
      // After an archive move the proof still sees the spec that the merge commit held.
      const moved = verdicts(archive(f))
      assert.match(moved.intent, /^approved /)
      assert.match(moved.design, /^unverified [0-9a-f]{64} \(bound files at the merge commit differ from the record\)$/)
      assert.deepEqual([moved.code, moved.build], [1, 'hold'])
    }
  }
})

test('archiving the folder keeps chat and PR proof, but not a record changed in the move', () => {
  const f = change()
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(f, gate).code, 0)
    commitRecord(f)
  }
  const moved = archive(f)
  let v = verdicts(moved)
  assert.match(v.intent, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  const pr = verdicts(archive(pullRequest()))
  assert.deepEqual([pr.code, pr.build], [0, 'ready'])
  // The same gates written differently: not an exact move, so the move commit is not record-only.
  const record = path.join(moved.folder, 'approval.json')
  fs.writeFileSync(record, JSON.stringify(JSON.parse(fs.readFileSync(record, 'utf8'))) + '\n')
  git(f.root, 'commit', '-qam', 'rewrite')
  v = verdicts(moved)
  assert.match(v.intent, /^approved /, 'a later rewrite of the same gates is not the first appearance')
  const h = change()
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(h, gate).code, 0)
    commitRecord(h)
  }
  const to = path.join(h.root, 'docs', 'changes', 'archive', 'x')
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(h.folder, to)
  const rec = path.join(to, 'approval.json')
  fs.writeFileSync(rec, JSON.stringify(JSON.parse(fs.readFileSync(rec, 'utf8'))) + '\n')
  git(h.root, 'add', '-A')
  git(h.root, 'commit', '-qm', 'archive and rewrite')
  v = verdicts({ ...h, folder: to })
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (record not committed alone)')
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})
