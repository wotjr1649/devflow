'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const buildScript = path.resolve(__dirname, '../scripts/build-plugin-package.cjs')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const build = (cwd, source) => execFileSync(process.execPath, [buildScript, source], { cwd, encoding: 'utf8' }).trim()

test('the plugin package is a reproducible root commit using only approved published paths', t => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-package-test-'))
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }))
  git(repo, 'init', '-q')
  const packageFiles = ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'distribution/README.md',
    '.gitattributes', 'LICENSE', 'NOTICE', 'SOURCES.md', 'LICENSES/upstream.txt', 'bin/devflow-state', 'hooks/hooks.json',
    'skills/devflow/SKILL.md', 'skills/devflow/references/change.md']
  const excluded = ['README.md', 'bin/devflow-stage', 'tests/devflow.test.js', '.githooks/pre-push',
    '.github/workflows/test.yml', 'private.txt']
  for (const name of [...packageFiles, ...excluded]) {
    const dest = path.join(repo, name)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, name.endsWith('/plugin.json') ? '{"version":"0.6.2"}\n' : name + '\n')
  }
  git(repo, 'add', '.')
  git(repo, 'update-index', '--chmod=+x', 'bin/devflow-state')
  git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/hooks', 'commit', '-qm', 'Test source')
  const source = git(repo, 'rev-parse', 'HEAD')
  fs.writeFileSync(path.join(repo, 'bin/devflow-state'), 'Uncommitted replacement\n')
  const indexBefore = git(repo, 'ls-files', '--stage')
  const packageSha = build(repo, source)
  assert.equal(build(repo, source), packageSha)
  assert.equal(git(repo, 'rev-list', '--parents', '-n', '1', packageSha), packageSha)
  assert.match(git(repo, 'log', '-1', '--format=%B', packageSha), new RegExp('Source: ' + source + '$'))
  assert.deepEqual(git(repo, 'ls-tree', '-r', '--name-only', packageSha).split('\n').sort(),
    packageFiles.map(name => 'plugin/' + (name === 'distribution/README.md' ? 'README.md' : name)).sort())
  assert.match(git(repo, 'ls-tree', '-r', packageSha, 'plugin/bin/devflow-state'), /^100755 blob /)
  assert.equal(git(repo, 'rev-parse', packageSha + ':plugin/bin/devflow-state'), git(repo, 'rev-parse', source + ':bin/devflow-state'))
  assert.equal(git(repo, 'show', packageSha + ':plugin/README.md'), 'distribution/README.md')
  assert.equal(git(repo, 'rev-parse', 'HEAD'), source)
  assert.equal(git(repo, 'ls-files', '--stage'), indexBefore)
  assert.throws(() => execFileSync(process.execPath, [buildScript, 'HEAD'], { cwd: repo, stdio: 'pipe' }), /full reviewed source commit SHA/)
})
