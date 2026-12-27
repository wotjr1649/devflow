'use strict'
// Which tests scripts/verify.sh runs (docs/specs/repository.md, Pre-push and CI), in a small repository of its own.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')
tmpdir.useGitShell()

test('verify.sh adds the evaluation tool tests when evals/, the approval helper or tests/tmpdir.js differs, or git cannot tell', () => {
  const d = fs.realpathSync.native(tmpdir('devflow-verify-'))
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text) }
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd: d, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  }
  const commit = () => { git('add', '-A'); git('commit', '-q', '-m', 'x') }
  const runs = (both, label, ref = '') => {
    // NODE_TEST_CONTEXT would make the inner node --test report to this runner instead of printing.
    const env = { ...process.env, GITHUB_REF: ref, CDPATH: 'other' }
    delete env.NODE_TEST_CONTEXT
    const r = spawnSync('sh', ['scripts/verify.sh'], { cwd: d, env, encoding: 'utf8', timeout: 60000 })
    assert.equal(r.status, 0, label + ': ' + r.stdout + r.stderr)
    assert.match(r.stdout, both ? /^verify: product and evaluation tool tests, because of this: / : /^verify: product tests only, /, label)
    assert.match(r.stdout, /ran-product/, label)
    assert.equal(/ran-tool/.test(r.stdout), both, label)
  }
  const helper = 'skills/devflow/scripts/devflow-check.cjs'
  put('scripts/verify.sh', fs.readFileSync(path.join(__dirname, '..', 'scripts', 'verify.sh'), 'utf8'))
  put('tests/a.test.js', "require('node:test')('ran-product', () => {})\n")
  put('evals/tests/b.test.js', "require('node:test')('ran-tool', () => {})\n")
  // A relative cd must not run the tests of a different tree on CDPATH.
  put('other/scripts/verify.sh', '')
  put('other/tests/other.test.js', "require('node:test')('wrong-tree', () => {})\n")
  put(helper, 'one\n')
  git('init', '-q', '-b', 'main')
  commit()
  runs(true, 'no origin/main')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  runs(false, 'HEAD is origin/main')
  git('switch', '-q', '-c', 'change/x')
  put('src.js', 'product\n')
  commit()
  runs(false, 'a product change alone')
  runs(true, 'a run on main', 'refs/heads/main')
  put('evals/new.txt', 'untracked\n')
  runs(true, 'an untracked file under evals/')
  fs.rmSync(path.join(d, 'evals/new.txt'))
  put('tests/tmpdir.js', 'module.exports = 1\n')
  runs(true, 'an untracked tests/tmpdir.js, which the tool tests use')
  fs.rmSync(path.join(d, 'tests/tmpdir.js'))
  put(helper, 'two\n')
  runs(true, 'an unstaged helper edit')
  git('add', helper)
  runs(true, 'a staged helper edit')
  git('commit', '-q', '-m', 'helper')
  runs(true, 'a committed helper change')
})
