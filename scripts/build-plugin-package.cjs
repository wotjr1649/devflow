'use strict'

const { execFileSync } = require('node:child_process')
const { mkdtempSync, rmSync, rmdirSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
// Windows looks for git.exe in the working folder before PATH; a checkout must not supply it.
if (process.platform === 'win32') process.env.NoDefaultCurrentDirectoryInExePath = '1'

const codex = '.codex-plugin/plugin.json'
const claude = '.claude-plugin/plugin.json'
const readme = 'distribution/README.md'
const stages = ['plan', 'design', 'build', 'test', 'deploy', 'maintain']
const required = [codex, claude, readme, 'hooks/hooks.json', 'hooks/lean.json', 'hooks/lean.cjs', '.gitattributes', 'LICENSE', 'NOTICE', 'SOURCES.md',
  'skills/devflow/SKILL.md', 'skills/devflow/references/common.md', 'skills/devflow/references/delegation.md', 'skills/devflow/references/diagnosis.md', 'skills/devflow/references/recovery.md',
  'skills/devflow-lean/SKILL.md', 'skills/devflow-lean/agents/openai.yaml',
  'skills/devflow-restraint/SKILL.md', 'skills/devflow-restraint/agents/openai.yaml',
  'skills/devflow/scripts/devflow-check.cjs',
  ...stages.flatMap(stage => [`skills/devflow-${stage}/SKILL.md`, `skills/devflow-${stage}/agents/openai.yaml`]),
  ...['intent.md', 'spec.md', 'plan.md', 'REVIEW.md'].map(name => 'skills/devflow-design/assets/' + name)]

function build(source) {
  if (!/^[0-9a-f]{40}$/.test(source || '')) throw new Error('Supply the full reviewed source commit SHA.')
  const git = (args, options = {}) => execFileSync('git', ['--no-replace-objects', ...args], {
    encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL', windowsHide: true, env: base, ...options
  })
  // An inherited GIT_DIR, GIT_OBJECT_DIRECTORY or GIT_INDEX_FILE would read from or write into another repository.
  let base = process.env
  const locals = new Set(git(['rev-parse', '--local-env-vars']).trim().split(/\r?\n/))
  base = Object.fromEntries(Object.entries(process.env).filter(([name]) => !locals.has(name.toUpperCase())))
  if (git(['rev-parse', '--verify', source + '^{commit}']).trim() !== source) {
    throw new Error('The source must be a commit.')
  }
  const version = file => JSON.parse(git(['show', source + ':' + file])).version
  const release = version(codex)
  if (!/^\d+\.\d+\.\d+$/.test(release) || release !== version(claude)) {
    throw new Error('Both host manifests must carry the same release version.')
  }
  const sourceUrl = 'https://github.com/wotjr1649/devflow/blob/' + source + '/'
  const credits = git(['show', source + ':SOURCES.md']).replace(
    /\]\((docs\/[^\s)]+|README\.md(?:#[^\s)]+)?)\)/g,
    (_, target) => '](' + sourceUrl + target + ')'
  )
  const creditsBlob = git(['hash-object', '-w', '--stdin'], { input: credits }).trim()
  const paths = ['LICENSES', 'skills', ...required]
  const records = git(['ls-tree', '-r', '-z', source, '--', ...paths]).split('\0').filter(Boolean)
  const included = new Set()
  const indexRows = records.map(record => {
    const entry = /^(100644|100755) blob ([0-9a-f]{40})\t([A-Za-z0-9._/-]+)$/.exec(record)
    if (!entry) throw new Error('Package paths must be regular Git files with portable names.')
    const [, mode, object, name] = entry
    included.add(name)
    const blob = name === 'SOURCES.md' ? creditsBlob : object
    return mode + ' ' + blob + '\tplugin/' + (name === readme ? 'README.md' : name) + '\0'
  })
  if (required.some(name => !included.has(name))) throw new Error('A required package file is missing.')
  const time = '@' + git(['show', '-s', '--format=%ct', source]).trim() + ' +0000'
  const root = mkdtempSync(path.join(tmpdir(), 'devflow-package-'))
  const index = path.join(root, 'index')
  const env = { ...base, GIT_INDEX_FILE: index,
    GIT_AUTHOR_NAME: 'Devflow Distribution', GIT_AUTHOR_EMAIL: 'distribution@devflow.invalid', GIT_AUTHOR_DATE: time,
    GIT_COMMITTER_NAME: 'Devflow Distribution', GIT_COMMITTER_EMAIL: 'distribution@devflow.invalid', GIT_COMMITTER_DATE: time }
  try {
    git(['update-index', '-z', '--index-info'], { env, input: indexRows.join('') })
    const tree = git(['write-tree'], { env }).trim()
    return git(['-c', 'i18n.commitEncoding=UTF-8', 'commit-tree', tree, '--no-gpg-sign',
      '-m', `Devflow v${release} plugin package\n\nSource: ${source}`], { env }).trim()
  } finally {
    rmSync(index, { force: true })
    rmSync(index + '.lock', { force: true })
    rmdirSync(root)
  }
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node scripts/build-plugin-package.cjs <full-source-sha>')
  console.log(build(process.argv[2]))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
