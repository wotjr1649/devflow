'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmpdir = require('./tmpdir')
const { spawnSync } = require('child_process')
const { closingKeywords } = require('./closing-keywords.cjs')

const script = path.join(__dirname, 'closing-keywords.cjs')
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=',
    '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}
const commit = (cwd, message) => git(cwd, 'commit', '-q', '--allow-empty', '-m', message)
const check = (cwd, range, env = {}) => {
  const clean = { ...process.env }
  delete clean.PR_TITLE
  delete clean.PR_BODY
  return spawnSync(process.execPath, [script, range], { cwd, encoding: 'utf8', env: { ...clean, ...env }, windowsHide: true })
}

test('every GitHub closing keyword before an Issue reference is found; other wording is not (#351)', () => {
  const closing = ['close #1', 'closes #1', 'closed #1', 'fix #1', 'fixes #1', 'fixed #1', 'resolve #1', 'resolves #1',
    'Resolved #1', 'FIXES #1', 'Closes: #1', 'see notes; fixes  #12.', 'Fixes owner/repo#3', 'closes GH-4',
    'Resolves https://github.com/owner/repo/issues/5', 'Resolve #348 re-review minors', 'a\nfixes #6\nb']
  for (const text of closing) assert.equal(closingKeywords(text).length, 1, text)
  const open = ['Refs #351', 'prefixes #1', 'unfixed #1', 'closing #1', 'fix: typo', 'fixes the #1 bug', 'Fixes', 'resolve conflicts with main',
    'close the file (#1)', '', undefined]
  for (const text of open) assert.deepEqual(closingKeywords(text), [], String(text))
  assert.equal(closingKeywords('fixes #1, closes #2').length, 2)
})

test('the CLI checks only the PR commits, then the PR title and body (#351)', () => {
  const d = tmpdir('devflow-closing-')
  git(d, 'init', '-q')
  commit(d, 'Fixes #1 on main already')
  git(d, 'switch', '-q', '-c', 'feat/2-x')
  commit(d, 'Add the check\n\nRefs #2')
  const clean = check(d, 'main..feat/2-x')
  assert.equal(clean.status, 0, clean.stdout + clean.stderr)

  // The run CI makes: on the merge commit, HEAD^1 is main and HEAD^2 the PR head.
  git(d, 'switch', '-q', '--detach', 'main')
  git(d, 'merge', '-q', '--no-ff', '--no-edit', 'feat/2-x')
  assert.equal(check(d, 'HEAD^1..HEAD^2').status, 0)
  for (const [name, env] of [['PR title', { PR_TITLE: 'Closes #2' }], ['PR body', { PR_BODY: 'Summary\n\nresolves #2' }]]) {
    const r = check(d, 'HEAD^1..HEAD^2', env)
    assert.equal(r.status, 1, name)
    assert.match(r.stdout, new RegExp(`^${name}: `, 'm'))
  }
  assert.equal(check(d, 'HEAD^1..HEAD^2', { PR_TITLE: 'Add the check', PR_BODY: 'Refs #2' }).status, 0)

  git(d, 'switch', '-q', 'feat/2-x')
  commit(d, 'Resolve #2 review notes')
  const bad = check(d, 'main..feat/2-x')
  assert.equal(bad.status, 1)
  assert.match(bad.stdout, /^commit [0-9a-f]+: Resolve #2$/m)
  assert.doesNotMatch(bad.stdout, /#1/, 'a commit already on main is not checked')
})

test('a range git cannot read fails instead of passing (#351)', () => {
  const d = tmpdir('devflow-closing-bad-')
  git(d, 'init', '-q')
  commit(d, 'one')
  // Not a merge commit, so HEAD^2 does not exist.
  assert.equal(check(d, 'HEAD^1..HEAD^2').status, 2)
  assert.equal(check(d, '').status, 2)
})
