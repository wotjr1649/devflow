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
const HELPER = 'skills/devflow/scripts/devflow-check.cjs'
// The smallest source the build accepts: every required file.
const REQUIRED = ['hooks/hooks.json', 'hooks/core.json', '.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'distribution/README.md', '.gitattributes', 'LICENSE',
  'NOTICE', 'SOURCES.md', 'skills/devflow/SKILL.md', 'skills/devflow/core.md', 'skills/devflow/references/approval.md', 'skills/devflow/references/branching.md', 'skills/devflow/references/delegation.md', 'skills/devflow/references/diagnosis.md', HELPER,
  ...['plan', 'design', 'build', 'test', 'deploy', 'maintain'].flatMap(x => [`skills/devflow-${x}/SKILL.md`, `skills/devflow-${x}/agents/openai.yaml`]),
  'skills/devflow-plan/assets/intent.md', ...['spec.md', 'plan.md', 'REVIEW.md'].map(name => 'skills/devflow-design/assets/' + name)]
const WRITE_PROMPTS_ASSETS = ['implement-brief.md', 'review-brief.md', 'handoff.md', 'research-brief.md'].map(name => 'skills/write-prompts/assets/' + name)
const REPO_INSTRUCTIONS_FILES = ['SKILL.md', 'agents/openai.yaml', 'assets/AGENTS.md', 'assets/CLAUDE.md'].map(name => 'skills/repo-instructions/' + name)

test('the plugin package is a reproducible root commit using only approved published paths', () => {
  const repo = tmpdir('package-')
  git(repo, 'init', '-q')
  const packageFiles = [...REQUIRED, 'LICENSES/upstream.txt', 'skills/write-prompts/SKILL.md',
    'skills/write-prompts/agents/openai.yaml', ...WRITE_PROMPTS_ASSETS, ...REPO_INSTRUCTIONS_FILES]
  // Retired runtime paths stay out even when a source still holds them.
  const excluded = ['README.md', 'scripts/devflow-stage', 'scripts/verify.sh', 'tests/devflow.test.js', '.githooks/pre-push',
    '.github/workflows/test.yml', 'private.txt', 'bin/devflow-state', 'hooks/private.json']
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
  git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/hooks', 'commit', '-qm', 'Test source')
  const source = git(repo, 'rev-parse', 'HEAD')
  fs.writeFileSync(path.join(repo, HELPER), 'Uncommitted replacement\n')
  const indexBefore = git(repo, 'ls-files', '--stage')
  const packageSha = build(repo, source)
  assert.equal(build(repo, source), packageSha)
  assert.equal(git(repo, 'rev-list', '--parents', '-n', '1', packageSha), packageSha)
  assert.match(git(repo, 'log', '-1', '--format=%B', packageSha), new RegExp('Source: ' + source + '$'))
  assert.deepEqual(git(repo, 'ls-tree', '-r', '--name-only', packageSha).split('\n').sort(),
    packageFiles.map(name => 'plugin/' + (name === 'distribution/README.md' ? 'README.md' : name)).sort())
  assert.equal(git(repo, 'rev-parse', packageSha + ':plugin/' + HELPER), git(repo, 'rev-parse', source + ':' + HELPER))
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

function sourceRepo(names = REQUIRED) {
  const repo = tmpdir('package-')
  git(repo, 'init', '-q')
  for (const name of names) {
    const dest = path.join(repo, name)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, name.endsWith('/plugin.json') ? '{"version":"0.6.2"}\n' : name + '\n')
  }
  git(repo, '-c', 'core.autocrlf=false', 'add', '.')
  git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/hooks', 'commit', '-qm', 'Test source')
  return { repo, source: git(repo, 'rev-parse', 'HEAD') }
}

test('the package refuses missing helper, skill, reference or template files (#304)', () => {
  const complete = sourceRepo()
  assert.match(build(complete.repo, complete.source), /^[0-9a-f]{40}$/)
  for (const missing of [
    HELPER, 'skills/devflow-test/agents/openai.yaml', 'skills/devflow-plan/assets/intent.md',
    'skills/devflow/references/diagnosis.md', 'skills/devflow/references/approval.md', 'skills/devflow/references/branching.md',
    'hooks/core.json', 'skills/devflow/core.md',
  ]) {
    const { repo, source } = sourceRepo(REQUIRED.filter(name => name !== missing))
    const r = spawnSync(process.execPath, [buildScript, source], { cwd: repo, encoding: 'utf8', windowsHide: true })
    assert.equal(r.status, 1, missing)
    assert.match(r.stderr, /A required package file is missing/, missing)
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

// The package of this repository's HEAD, built in a shared clone so the build writes no object into this checkout.
test('the package of HEAD ships the skills, helper, templates and openai.yaml files, and only core delivery', () => {
  const root = path.resolve(__dirname, '..')
  const clone = path.join(tmpdir('package-head-'), 'clone')
  execFileSync('git', ['clone', '-q', '--shared', '--no-checkout', root, clone], { encoding: 'utf8' })
  const head = git(clone, 'rev-parse', 'HEAD')
  const packageSha = build(clone, head)
  assert.equal(build(clone, head), packageSha, 'reproducible')
  const files = git(clone, 'ls-tree', '-r', '--name-only', packageSha).split('\n')
  for (const name of [...REQUIRED, 'skills/write-prompts/agents/openai.yaml', ...WRITE_PROMPTS_ASSETS, ...REPO_INSTRUCTIONS_FILES]) {
    assert.ok(files.includes('plugin/' + (name === 'distribution/README.md' ? 'README.md' : name)), name)
  }
  const outside = files.filter(f => !/^plugin\/(hooks\/(?:hooks\.json|core\.json)$|skills\/|LICENSES\/|\.claude-plugin\/plugin\.json$|\.codex-plugin\/plugin\.json$|README\.md$|\.gitattributes$|LICENSE$|NOTICE$|SOURCES\.md$)/.test(f))
  assert.deepEqual(outside, [], 'only the allowlist ships: no other hooks, bin, tests, scripts or private files')
  for (const host of ['.claude-plugin', '.codex-plugin']) {
    const manifest = JSON.parse(git(clone, 'show', `${packageSha}:plugin/${host}/plugin.json`))
    assert.equal(Object.hasOwn(manifest, 'hooks'), false, host)
  }
})
