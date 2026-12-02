'use strict'

const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const tmpdir = require('./tmpdir')
const { namedPaths, isReadinessPath, isReadinessFile, overlapsSearch, blocksReadiness } = require('../hooks/review-scope')

function deferred(location, paths, tool_name, tool_input) {
  const query = (tool_input.command || JSON.stringify(tool_input)).toLowerCase().replace(/[\\/]+/g, '/')
  return blocksReadiness({ tool_name, tool_input }, location, paths, query)
}

test('named evidence keeps its directory, including spaced and absolute paths, without a name-count limit', () => {
  const many = Array.from({ length: 15 }, (_, index) => 'evidence/result-' + index + '.json')
  const request = 'Check merge readiness using Reports/Final.JSON, "C:\\Artifacts\\Release Folder\\Build Proof.txt", ' +
    "'./운영/배포 기록.log', /srv/release/final.xml and " + many.join(', ') + '.'
  const paths = namedPaths(request)
  assert.deepEqual(new Set(paths), new Set([
    process.platform === 'win32' ? 'reports/final.json' : 'Reports/Final.JSON',
    'c:/artifacts/release folder/build proof.txt', '운영/배포 기록.log',
    '/srv/release/final.xml', ...many,
  ]))
  assert.equal(isReadinessPath('C:\\Trial\\Reports\\FINAL.JSON', paths), true)
  assert.equal(isReadinessPath('references/delivery.md', paths), true)
  assert.equal(isReadinessPath('src/final.cjs', paths), false)
})

test('native searches defer overlapping evidence directories and allow isolated source queries', () => {
  const root = tmpdir('search-')
  const location = { root, cwd: root }
  const paths = namedPaths('Check readiness with reports/deep/gate-record.json.')
  const grep = toolInput => deferred(location, paths, 'Grep', { pattern: 'CI', ...toolInput })
  const glob = toolInput => deferred(location, paths, 'Glob', toolInput)
  assert.equal(grep({ path: 'reports' }), true)
  assert.equal(grep({ path: path.join(root, 'reports', 'deep'), glob: '*.json' }), true)
  assert.equal(grep({ path: 'reports/deep/gate-record.json', glob: '*.cjs' }), true)
  assert.equal(glob({ pattern: 'reports/**/*.json' }), true)
  assert.equal(glob({ path: 'reports', pattern: '**/*' }), true)
  assert.equal(glob({ pattern: '**/*.md' }), true)
  assert.equal(grep({}), true)
  assert.equal(grep({ path: 'reports', glob: '**/*.cjs' }), false)
  assert.equal(grep({ path: 'src' }), false)
  assert.equal(grep({ path: 'src', pattern: 'delivery.md' }), false)
  assert.equal(grep({ path: 'reports-old' }), false)
  assert.equal(glob({ pattern: 'src/**/*' }), false)
  assert.equal(glob({ pattern: '**/*.cjs' }), false)
  assert.equal(deferred(location, paths, 'Read', { file_path: 'references/delivery.md' }), true)
  assert.equal(deferred(location, paths, 'Read', { file_path: 'reports/deep/gate-record.json' }), true)
})

test('evidence stays scoped to a file and can be an explicit extensionless path', () => {
  const root = path.join(tmpdir('readiness-root-'), 'release-evidence.md')
  const location = { root, cwd: root }
  const paths = namedPaths('Check readiness using "proof/Certificate", evidence: `ATTESTATION`.')
  assert.equal(isReadinessFile('src/app.cjs', paths, location), false)
  assert.equal(isReadinessFile('proof/Certificate', paths, location), true)
  assert.equal(isReadinessFile('ATTESTATION', paths, location), true)
  assert.equal(isReadinessFile('proof/certificate', paths, location), process.platform === 'win32')
})

test('native search respects the filesystem identity of differently cased directories', () => {
  const root = fs.realpathSync(tmpdir('readiness-case-'))
  const location = { root, cwd: root }
  fs.mkdirSync(path.join(root, 'reports', 'ci'), { recursive: true })
  fs.writeFileSync(path.join(root, 'reports', 'ci', 'result.json'), '{}')
  const paths = namedPaths('Check readiness using reports/ci/result.json.')
  const sameDirectory = fs.existsSync(path.join(root, 'Reports', 'CI'))
  assert.equal(deferred(location, paths, 'Grep', { path: 'Reports/CI', pattern: 'result' }), sameDirectory)
  assert.equal(deferred(location, paths, 'Glob', { path: 'Reports/CI', pattern: '**/*.json' }), sameDirectory)
})

test('known native and Git paths distinguish matching basenames, with conservative raw shell matching', () => {
  const root = tmpdir('same-basename-')
  const location = { root, cwd: root }
  const paths = namedPaths('Check readiness with dist/package.json.')
  assert.equal(isReadinessFile('server/package.json', paths, location), false)
  assert.equal(isReadinessFile('dist/package.json', paths, location), true)
  assert.equal(isReadinessFile('dist/package.json', ['package.json'], location), true)
  assert.equal(deferred(location, paths, 'Read', { file_path: 'server/package.json' }), false)
  assert.equal(deferred(location, paths, 'Grep', { path: 'server/package.json', pattern: 'package.json' }), false)
  assert.equal(deferred(location, paths, 'Glob', { pattern: 'server/**/package.json' }), false)
  assert.equal(deferred(location, paths, 'Bash', { command: 'git diff -- server/package.json' }), false)
  assert.equal(deferred(location, paths, 'Bash', { command: 'cat dist/package.json' }), true)
  assert.equal(deferred(location, paths, 'Bash', { command: 'cat ../package.json' }), true)
})

test('standalone literal shell reads distinguish an existing unrelated file from the named readiness proof', () => {
  const root = fs.realpathSync.native(tmpdir('literal-read-'))
  const location = { root, cwd: root }
  const paths = namedPaths('Check readiness using reports/custom-gate.json.')
  const file = path.join(root, 'other', 'custom-gate.json')
  fs.mkdirSync(path.dirname(file))
  fs.writeFileSync(file, '{}')
  const shell = (command, workdir) => deferred(location, paths, 'exec_command', { command, workdir })
  assert.equal(shell('Get-Content -LiteralPath other/custom-gate.json'), false)
  assert.equal(shell("Get-Content -Raw -LiteralPath '.\\other\\custom-gate.json'"), false)
  assert.equal(shell('Get-Content -LiteralPath "' + file + '" -Raw'), false)
  assert.equal(shell('Get-Content -LiteralPath custom-gate.json', 'other'), false)
  assert.equal(shell("cat -- 'other/custom-gate.json'"), false)
  assert.equal(shell('Get-Content -LiteralPath reports/custom-gate.json'), true)
  assert.equal(shell("cat 'reports/custom-gate.json'"), true)
  assert.equal(shell('Get-Content -LiteralPath ../custom-gate.json'), true)
  assert.equal(shell('Get-Content -LiteralPath $path/custom-gate.json'), true)
  assert.equal(shell('Get-Content -LiteralPath */custom-gate.json'), true)
  assert.equal(shell('cat other/custom-gate.json reports/custom-gate.json'), true)
  assert.equal(shell('cat other/custom-gate.json; cat reports/custom-gate.json'), true)
})

test('a scoped native search can overlap assignment documents before review', () => {
  const root = tmpdir('status-search-')
  const location = { root, cwd: root }
  const documents = ['intent', 'spec', 'plan'].map(file => 'docs/changes/example/' + file + '.md')
  const grep = (path, glob) => overlapsSearch({ tool_name: 'Grep', tool_input: { pattern: 'plan', path, glob } },
    location, documents)
  assert.equal(grep('docs', '**/*plan*'), true)
  assert.equal(grep('docs/changes/example/plan.md', '*.cjs'), true)
  assert.equal(grep('docs', '**/*.cjs'), false)
  assert.equal(grep('src', '**/*'), false)
})

test('a staged diff can return readiness proof alongside code unless restricted to isolated literal paths', () => {
  const root = fs.realpathSync.native(tmpdir('diff-'))
  const location = { root, cwd: root }
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true })
  git('init', '--quiet')
  for (const [file, content] of Object.entries({
    'src/Dockerfile': 'FROM scratch\n',
    'reports/deep/gate-record.json': '{"check":"fixture evidence"}\n',
    'src/service.cjs': 'module.exports = 1\n',
  })) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), content)
  }
  git('-c', 'core.autocrlf=false', 'add', '--', 'reports', 'src')
  const mixed = git('diff', '--cached')
  assert.match(mixed, /gate-record\.json/)
  assert.match(mixed, /service\.cjs/)
  const isolated = git('diff', '--cached', '--', 'src/service.cjs')
  assert.doesNotMatch(isolated, /gate-record\.json/)
  assert.match(isolated, /service\.cjs/)
  const paths = namedPaths('Check readiness with reports/deep/gate-record.json.')
  const diff = (command, workdir) => deferred(location, paths, 'exec_command', { command, workdir })
  for (const command of [
    'git diff', 'git diff HEAD', 'git diff --cached', 'git diff --cached -- reports', 'git diff --cached -- src',
    'git diff --cached -- .', "git diff --cached -- ':(glob)**/*.json'",
    'git diff --cached -- src/service.cjs; Get-Content package.json',
    'git diff --output=release-evidence.json -- src/service.cjs',
    'git diff --no-index -- src/a.cjs src/b.cjs', "git -C 'other' diff --cached",
  ]) assert.equal(diff(command), true, command)
  for (const command of [
    'git diff -- src/service.cjs', 'git diff --cached -- src/service.cjs',
    'git --no-pager diff HEAD -- src/service.cjs', 'git diff --cached -- src/Dockerfile',
    "git.exe diff --cached -- 'src/other service.cjs' src/service.cjs",
  ]) assert.equal(diff(command), false, command)
  assert.equal(diff('git diff --cached -- ../reports', 'src'), true)
  assert.equal(diff('git diff --cached -- service.cjs', 'src'), false)
  assert.equal(deferred(location, [], 'Bash', { command: 'git diff --cached -- reports' }), true)
})
