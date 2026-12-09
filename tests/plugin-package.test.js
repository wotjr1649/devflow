'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')

const buildScript = path.resolve(__dirname, '../scripts/build-plugin-package.cjs')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const build = (cwd, source) => execFileSync(process.execPath, [buildScript, source], { cwd, encoding: 'utf8' }).trim()

test('the plugin package is a reproducible root commit using only approved published paths', () => {
  const repo = tmpdir('package-')
  git(repo, 'init', '-q')
  const packageFiles = ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'distribution/README.md',
    '.gitattributes', 'LICENSE', 'NOTICE', 'SOURCES.md', 'LICENSES/upstream.txt', 'bin/devflow-state', 'hooks/hooks.json', 'hooks/local-state.js',
    'hooks/devflow-hook.js', 'hooks/check-command.js', 'skills/devflow/SKILL.md', 'skills/devflow/references/delegation.md',
    'skills/devflow/references/assigned-change.md', 'skills/devflow/scripts/devflow-check.cjs',
    'skills/devflow-design/assets/plan.md', 'skills/devflow-plan/SKILL.md', 'skills/devflow-design/SKILL.md', 'skills/devflow-build/SKILL.md',
    'skills/devflow-test/SKILL.md', 'skills/devflow-deploy/SKILL.md', 'skills/devflow-maintain/SKILL.md', 'skills/devflow-resume/SKILL.md']
  const excluded = ['README.md', 'bin/devflow-stage', 'tests/devflow.test.js', '.githooks/pre-push',
    '.github/workflows/test.yml', 'private.txt']
  for (const name of [...packageFiles, ...excluded]) {
    const dest = path.join(repo, name)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, name.endsWith('/plugin.json') ? '{"version":"0.6.2"}\n' : name + '\n')
  }
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true })
  fs.writeFileSync(path.join(repo, 'docs/contract.md'), '# Contract\n')
  fs.writeFileSync(path.join(repo, 'README.md'), '# Use\n')
  const credits = '[Guide](docs/contract.md#contract) [Use](README.md#use) [Readme](README.md)\n' +
    '[License](LICENSES/upstream.txt) [Upstream](https://example.com/project)\n'
  fs.writeFileSync(path.join(repo, 'SOURCES.md'), credits)
  git(repo, '-c', 'core.autocrlf=false', 'add', '.')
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
  const base = 'https://github.com/wotjr1649/devflow/blob/' + source + '/'
  assert.equal(git(repo, 'show', packageSha + ':plugin/SOURCES.md'),
    ('[Guide](' + base + 'docs/contract.md#contract) [Use](' + base + 'README.md#use) [Readme](' + base + 'README.md)\n' +
    '[License](LICENSES/upstream.txt) [Upstream](https://example.com/project)').trim())
  assert.equal(git(repo, 'show', source + ':SOURCES.md'), credits.trim())
  assert.equal(git(repo, 'rev-parse', 'HEAD'), source)
  assert.equal(git(repo, 'ls-files', '--stage'), indexBefore)
  assert.throws(() => execFileSync(process.execPath, [buildScript, 'HEAD'], { cwd: repo, stdio: 'pipe' }), /full reviewed source commit SHA/)

  const scratch = tmpdir('package-timeout-')
  const preload = path.join(repo, 'interrupt-index.cjs')
  fs.writeFileSync(preload, `
    const cp = require('node:child_process')
    const git = cp.execFileSync
    cp.execFileSync = (exe, args, options) => {
      if (!args.includes('update-index')) return git(exe, args, options)
      require('node:fs').writeFileSync(options.env.GIT_INDEX_FILE + '.lock', 'left by timed-out Git')
      throw Object.assign(new Error('fixture Git deadline'), { code: 'ETIMEDOUT' })
    }
  `)
  const interrupted = spawnSync(process.execPath, ['--require', preload, buildScript, source], {
    cwd: repo, env: { ...process.env, TEMP: scratch, TMP: scratch, TMPDIR: scratch },
    encoding: 'utf8', timeout: 10000, windowsHide: true,
  })
  assert.equal(interrupted.status, 1)
  assert.match(interrupted.stderr, /fixture Git deadline/)
  assert.deepEqual(fs.readdirSync(scratch), [])
})

// The smallest source the build accepts: every required file, with bin/devflow-state executable.
const REQUIRED = ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'distribution/README.md', '.gitattributes', 'LICENSE',
  'NOTICE', 'SOURCES.md', 'bin/devflow-state', 'hooks/hooks.json', 'hooks/local-state.js', 'hooks/devflow-hook.js',
  'hooks/check-command.js', 'skills/devflow/SKILL.md', 'skills/devflow/scripts/devflow-check.cjs', ...['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume']
    .map(x => `skills/devflow-${x}/SKILL.md`)]
function sourceRepo(names = REQUIRED) {
  const repo = tmpdir('package-')
  git(repo, 'init', '-q')
  for (const name of names) {
    const dest = path.join(repo, name)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, name.endsWith('/plugin.json') ? '{"version":"0.6.2"}\n' : name + '\n')
  }
  git(repo, '-c', 'core.autocrlf=false', 'add', '.')
  git(repo, 'update-index', '--chmod=+x', 'bin/devflow-state')
  git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/hooks', 'commit', '-qm', 'Test source')
  return { repo, source: git(repo, 'rev-parse', 'HEAD') }
}

test('the package refuses a source without a file the registered hook entry point loads (#304)', () => {
  const complete = sourceRepo()
  assert.match(build(complete.repo, complete.source), /^[0-9a-f]{40}$/)
  for (const missing of ['hooks/devflow-hook.js', 'hooks/check-command.js']) {
    const { repo, source } = sourceRepo(REQUIRED.filter(name => name !== missing))
    const r = spawnSync(process.execPath, [buildScript, source], { cwd: repo, encoding: 'utf8', windowsHide: true })
    assert.equal(r.status, 1, missing)
    assert.match(r.stderr, /A required package file or executable mode is missing/, missing)
  }
})

test('an inherited Git environment neither redirects the build nor changes the package (#304)', () => {
  const { repo, source } = sourceRepo()
  const clean = build(repo, source)
  const decoy = tmpdir('package-decoy-')
  git(decoy, 'init', '-q')
  fs.writeFileSync(path.join(decoy, 'decoy.txt'), 'decoy\n')
  git(decoy, 'add', '.')
  git(decoy, '-c', 'user.name=Decoy', '-c', 'user.email=decoy@example.invalid', '-c', 'commit.gpgsign=false',
    '-c', 'core.hooksPath=.git/hooks', '-c', 'maintenance.auto=false', '-c', 'gc.auto=0', 'commit', '-qm', 'Decoy')
  // Only object files count: git's own background maintenance may create and drop lock files here (#304).
  const objects = dir => fs.readdirSync(dir, { recursive: true }).filter(f => !/\.lock$/.test(f)).sort()
  const decoyObjects = objects(path.join(decoy, '.git/objects'))
  const decoyIndex = path.join(decoy, 'other-index')
  const env = { ...process.env, GIT_DIR: path.join(decoy, '.git'), GIT_WORK_TREE: decoy, GIT_INDEX_FILE: decoyIndex,
    GIT_OBJECT_DIRECTORY: path.join(decoy, '.git/objects'), GIT_AUTHOR_NAME: 'Someone', GIT_AUTHOR_EMAIL: 'someone@example.invalid',
    GIT_AUTHOR_DATE: '@1 +0100', GIT_COMMITTER_NAME: 'Someone', GIT_COMMITTER_EMAIL: 'someone@example.invalid', GIT_COMMITTER_DATE: '@1 +0100' }
  const r = spawnSync(process.execPath, [buildScript, source], { cwd: repo, env, encoding: 'utf8', windowsHide: true })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim(), clean)
  assert.deepEqual(objects(path.join(decoy, '.git/objects')), decoyObjects, 'nothing was written into the decoy')
  assert.equal(fs.existsSync(decoyIndex), false)
})
