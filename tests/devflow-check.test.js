'use strict'
// The helper skills/devflow/scripts/devflow-check.cjs: the delegation-check scenarios (run here against the helper),
// merge-impact as tests/devflow-main-tree.test.js checks it for bin/devflow-state, and approval (spec rule 2).
process.env.DEVFLOW_CHECK_IMPL = 'helper'
require('./devflow-delegation-check.test.js')

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const tmpdir = require('./tmpdir')
const { spawnSync } = require('child_process')
const cli = path.join(__dirname, '../skills/devflow/scripts/devflow-check.cjs')
const check = require(cli)

const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GITC, ...args], { cwd, encoding: 'utf8', env: cleanEnv })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const tmp = () => fs.realpathSync.native(tmpdir('dfcheck-'))

// As devflow-main-tree.test.js builds it, without a .devflow.json, which the helper never reads.
function project() {
  const base = tmp()
  const main = path.join(base, 'main')
  fs.mkdirSync(main)
  git(main, 'init', '-q')
  git(main, 'commit', '-q', '--allow-empty', '-m', 'a')
  git(main, 'remote', 'add', 'origin', 'https://github.com/o/r.git')
  const wt = path.join(base, 'wt')
  git(main, 'worktree', 'add', '-q', '-b', 'trial/merge-impact', wt)
  return { base, main, wt }
}

test('merge impact reports protected histories and holds when local Git cannot prove them', () => {
  const { main, wt } = project()
  const initial = git(main, 'rev-parse', 'HEAD')
  const tree = git(main, 'rev-parse', 'HEAD^{tree}')
  const commit = (subject, ...parents) => git(main, 'commit-tree', tree, '-m', subject, ...parents.flatMap(sha => ['-p', sha]))
  const base = commit('Base', initial)
  const protectedHead = commit('Protected PR', initial)
  const protectedTip = commit('Protected PR tip', protectedHead)
  const separate = commit('Separate PR', initial)
  const clean = commit('Candidate only', base)
  const included = commit('Candidate carries a protected PR', clean, protectedHead)
  const refs = git(main, 'show-ref')
  const launch = (...shas) => {
    const r = spawnSync(process.execPath, [cli, 'merge-impact', ...shas],
      { cwd: wt, env: cleanEnv, encoding: 'utf8', windowsHide: true, timeout: 15000 })
    assert.ok([0, 1, 2].includes(r.status), r.stderr || r.error?.message)
    return r.status === 2 ? { code: r.status, usage: r.stderr } :
      { code: r.status, ...JSON.parse(r.stdout || r.stderr) }
  }
  const impact = (sha, value) => ({ sha, impact: value })
  assert.deepEqual(launch(base, included, initial, protectedHead, separate), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(initial, 'already-present'), impact(protectedHead, 'included'), impact(separate, 'separate')],
  })
  assert.deepEqual(launch(base, clean, protectedHead, initial, protectedHead), {
    code: 0, status: 'ready', base, candidate: clean,
    protectedCommits: [impact(protectedHead, 'separate'), impact(initial, 'already-present')],
  })
  assert.equal(launch(base, protectedHead, protectedHead).status, 'hold', 'a second PR may share the candidate head')
  assert.equal(launch(included, included, protectedHead).protectedCommits[0].impact, 'already-present')
  assert.deepEqual(launch(base, included, protectedTip), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(protectedTip, 'overlap')],
  })
  assert.deepEqual(launch(protectedHead, included, protectedTip), {
    code: 0, status: 'ready', base: protectedHead, candidate: included,
    protectedCommits: [impact(protectedTip, 'separate')],
  })
  const interrupted = check.main(['merge-impact', base, included, protectedHead], () => '', {
    vars: cleanEnv,
    run(cmd, args, opts) {
      if (args.includes('--is-ancestor') && args.at(-1) === included) {
        return { code: opts.requireExit ? 'SIGTERM' : 1, stdout: '', stderr: '' }
      }
      return check.realEnv.run(cmd, args, opts)
    },
  }, wt)
  assert.equal(interrupted.code, 1)
  assert.match(JSON.parse(interrupted.out).reason, /could not be verified/)
  assert.match(launch(base, clean, protectedHead.slice(0, 12)).usage, /^usage: devflow-check merge-impact /)
  assert.match(launch(base, clean).usage, /^usage: devflow-check merge-impact /)
  assert.match(launch(base, clean, '0'.repeat(base.length)).reason, /locally available commit/)
  assert.match(launch(base, clean, tree).reason, /locally available commit/)
  assert.equal(git(wt, 'status', '--porcelain'), '')
  assert.equal(git(main, 'show-ref'), refs)

  git(main, 'replace', included, clean)
  assert.equal(launch(base, included, protectedHead).protectedCommits[0].impact, 'included', 'ignore local replace refs')
  git(main, 'replace', '-d', included)
  const shallow = path.join(main, '.git', 'shallow')
  fs.writeFileSync(shallow, `${base}\n`)
  assert.match(launch(base, included, protectedHead).reason, /complete Git history required/)
  fs.unlinkSync(shallow)
  fs.unlinkSync(path.join(main, '.git', 'objects', clean.slice(0, 2), clean.slice(2)))
  assert.match(launch(base, included, protectedHead).reason, /Git commit graph could not be verified/)
})

const DRAFT = '# Intent: example\n\nStatus: draft\n\n## Goal\n\nShip it.\n'
// The approval line for text holding "Status: draft": the hash of the text without that line, LF line endings.
const approvalLine = (text, who = 'owner (chat)') => {
  const hash = crypto.createHash('sha256').update(text.replace('Status: draft\n', '')).digest('hex')
  return `Status: approved 2026-12-10 by ${who}; sha256 ${hash}`
}
const approve = text => text.replace('Status: draft', approvalLine(text))
const approval = (...files) => check.main(['approval', ...files], () => '', check.realEnv, process.cwd())
function docs(entries) {
  const dir = tmp()
  return Object.entries(entries).map(([name, text]) => {
    const p = path.join(dir, name)
    fs.writeFileSync(p, text)
    return p
  })
}

test('approval reports draft, approved, stale and invalid documents by content', () => {
  const approved = approve(DRAFT)
  const [draft, ok, edited, restated, crlf, bom, malformed, missing, duplicate, untitled] = docs({
    'draft.md': DRAFT,
    'approved.md': approved,
    'edited.md': approved.replace('Ship it.', 'Ship it later.'),
    // Only the Status line differs: another date, approver and source keep the content's approval.
    'restated.md': approved.replace(/^Status: approved 2026-12-10 by owner \(chat\)/m, 'Status: approved 2027-01-02 by someone else (PR #12)'),
    'crlf.md': approved.replace(/\n/g, '\r\n'),
    'bom.md': '\uFEFF' + approved,
    'malformed.md': approved.replace(/; sha256 /, ' sha256 '),
    'missing.md': DRAFT.replace('Status: draft\n\n', ''),
    'duplicate.md': approved.replace(/^(Status: .*)$/m, '$1\n\nStatus: draft'),
    'untitled.md': approved.replace('# Intent: example', 'Intent: example'),
  })
  const one = file => {
    const r = approval(file)
    assert.ok(r.out.startsWith(file + ': '), r.out)
    return { code: r.code, result: r.out.slice(file.length + 2) }
  }
  assert.deepEqual(one(draft), { code: 1, result: 'draft' })
  assert.deepEqual(one(ok), { code: 0, result: 'approved' })
  assert.deepEqual(one(edited), { code: 1, result: 'stale' })
  assert.deepEqual(one(restated), { code: 0, result: 'approved' })
  assert.deepEqual(one(crlf), { code: 0, result: 'approved' })
  assert.deepEqual(one(bom), { code: 1, result: 'stale' })
  for (const file of [malformed, missing, duplicate, untitled]) {
    const r = one(file)
    assert.equal(r.code, 1)
    assert.match(r.result, /^invalid \(.+\)$/, file)
  }
  assert.match(one(duplicate).result, /duplicate/)
  // A body line that starts with "Status:" is text, not a second record; a distant record is still a duplicate.
  const prose = approve(DRAFT.replace('Ship it.', 'Status: the service stays up.'))
  const distant = approve(DRAFT) + '\nStatus: draft\n'
  const [proseFile, distantFile] = docs({ 'prose.md': prose, 'distant.md': distant })
  assert.deepEqual(one(proseFile), { code: 0, result: 'approved' })
  assert.match(one(distantFile).result, /^invalid \(duplicate Status line\)$/)
  assert.match(one(path.dirname(ok)).result, /^invalid \(not a plain file\)$/)
  assert.match(one(path.join(path.dirname(ok), 'absent.md')).result, /^invalid \(not found\)$/)
  assert.deepEqual(approval(), { code: 2, out: 'usage: devflow-check approval <file>...' })
})

test('approval of several files prints one line each and fails when one is stale', () => {
  const approved = approve(DRAFT)
  const files = docs({ 'intent.md': approved, 'spec.md': approved.replace('Ship it.', 'Changed.'), 'plan.md': approved })
  assert.deepEqual(approval(...files), { code: 1, out: files.map((f, i) => `${f}: ${i === 1 ? 'stale' : 'approved'}`).join('\n') })
})

test('the i407 design documents are approved', () => {
  const dir = path.join(__dirname, '../docs/changes/i407-workflow-redesign')
  const files = ['intent.md', 'spec.md', 'plan.md'].map(name => path.join(dir, name))
  assert.deepEqual(approval(...files), { code: 0, out: files.map(f => `${f}: approved`).join('\n') })
})

test('the helper runs alone from a copy whose path holds a space', () => {
  const dir = path.join(tmp(), 'skill dir', 'scripts')
  fs.mkdirSync(dir, { recursive: true })
  const copy = path.join(dir, 'devflow-check.cjs')
  fs.copyFileSync(cli, copy)
  const [ok, draft] = docs({ 'ok doc.md': approve(DRAFT), 'draft.md': DRAFT })
  const run = (...args) => spawnSync(process.execPath, [copy, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
  let r = run('approval', ok)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${ok}: approved\n`)
  r = run('approval', ok, draft)
  assert.equal(r.status, 1)
  assert.equal(r.stderr, `${ok}: approved\n${draft}: draft\n`)
  r = run()
  assert.equal(r.status, 2)
  assert.match(r.stderr, /^usage: devflow-check /)
})


test('approval rejects text that is not UTF-8, so different bytes cannot share an approval', () => {
  const good = Buffer.from(approve(DRAFT.replace('Ship it.', 'Ship it \uFFFD.')))
  const bad = Buffer.from(good.toString('utf8').replace('\uFFFD', 'X'))
  bad[bad.indexOf('X'.charCodeAt(0), bad.indexOf('Ship it'))] = 0xff
  const dir = tmp()
  const [g, b] = ['good.md', 'bad.md'].map(n => path.join(dir, n))
  fs.writeFileSync(g, good)
  fs.writeFileSync(b, bad)
  assert.equal(approval(g).out, `${g}: approved`)
  assert.deepEqual(approval(b), { code: 1, out: `${b}: invalid (not UTF-8)` })
})

test('a Status line that ends the file keeps the newline before it in the hash', () => {
  const content = '# Title\n\n'
  const hash = crypto.createHash('sha256').update(content).digest('hex')
  const line = `Status: approved 2026-12-10 by owner (chat); sha256 ${hash}`
  const [withNl, withoutNl] = docs({ 'a.md': `# Title\n\n${line}\n`, 'b.md': `# Title\n\n${line}` })
  assert.equal(approval(withNl).out, `${withNl}: approved`)
  assert.equal(approval(withoutNl).out, `${withoutNl}: approved`)
})

// State directories are 0700, as before demands on POSIX, and no origin keeps gh and the network out of these tests.
test('a state directory inside a linked worktree primary checkout is refused by both tools', () => {
  const { main, wt } = project()
  git(main, 'remote', 'remove', 'origin')
  fs.writeFileSync(path.join(wt, '.devflow.json'), '{}')
  const stateDir = path.join(main, 'state')
  fs.mkdirSync(stateDir, { mode: 0o700 })
  const env = { ...check.realEnv, vars: cleanEnv }
  for (const tool of [check, require('../bin/devflow-state')]) {
    const r = tool.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, wt)
    assert.match(r.out, /^UNVERIFIED local state directory overlaps the work tree or Git state/, r.out)
  }
  assert.deepEqual(fs.readdirSync(stateDir), [])
})

test('an oversized worktree back link proves no primary checkout in either tool', () => {
  const { main, wt } = project()
  git(main, 'remote', 'remove', 'origin')
  fs.writeFileSync(path.join(wt, '.devflow.json'), '{}')
  const back = path.join(main, '.git', 'worktrees', 'wt', 'gitdir')
  fs.writeFileSync(back, fs.readFileSync(back, 'utf8').trim() + ' '.repeat(5000) + '\n')
  const stateDir = path.join(main, 'state')
  fs.mkdirSync(stateDir, { mode: 0o700 })
  const env = { ...check.realEnv, vars: cleanEnv }
  for (const tool of [check, require('../bin/devflow-state')]) {
    const r = tool.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, wt)
    assert.match(r.out, /^UNVERIFIED remote no GitHub origin/, r.out)
  }
})

test('a state directory beside a separate Git directory named .git is not taken for a primary checkout', () => {
  const base = tmp()
  const checkout = path.join(base, 'checkout')
  const stateDir = path.join(base, 'metadata', 'check-state')
  fs.mkdirSync(path.dirname(stateDir))
  fs.mkdirSync(stateDir, { mode: 0o700 })
  git(base, 'init', '-q', '--separate-git-dir', path.join(base, 'metadata', '.git'), checkout)
  fs.writeFileSync(path.join(checkout, '.devflow.json'), '{}')
  const env = { ...check.realEnv, vars: cleanEnv }
  for (const tool of [check, require('../bin/devflow-state')]) {
    const r = tool.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, checkout)
    assert.match(r.out, /^UNVERIFIED remote no GitHub origin/, r.out)
  }
})
