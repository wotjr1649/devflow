'use strict'

const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const tmpdir = require('./tmpdir')
const { namedPaths, isReadinessPath, blocksReadiness } = require('../hooks/review-scope')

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
    'reports/final.json', 'c:/artifacts/release folder/build proof.txt', '운영/배포 기록.log',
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
  assert.equal(glob({ pattern: 'reports/**/*.json' }), true)
  assert.equal(glob({ path: 'reports', pattern: '**/*' }), true)
  assert.equal(glob({ pattern: '**/*.md' }), true)
  assert.equal(grep({}), true)
  assert.equal(grep({ path: 'reports', glob: '**/*.cjs' }), false)
  assert.equal(grep({ path: 'src' }), false)
  assert.equal(grep({ path: 'reports-old' }), false)
  assert.equal(glob({ pattern: 'src/**/*' }), false)
  assert.equal(glob({ pattern: '**/*.cjs' }), false)
  assert.equal(deferred(location, paths, 'Read', { file_path: 'references/delivery.md' }), true)
  assert.equal(deferred(location, paths, 'Read', { file_path: 'reports/deep/gate-record.json' }), true)
})

test('a staged diff can return readiness proof alongside code unless restricted to isolated literal paths', () => {
  const root = tmpdir('diff-')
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
