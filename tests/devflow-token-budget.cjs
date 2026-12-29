'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { get_encoding } = require('tiktoken')

const root = path.join(__dirname, '..')
const skills = path.join(root, 'skills')
// The Budgets table of docs/specs/skills.md: whole files with LF endings, limits inclusive.
const CORE = 'devflow/core.md'
const ENTRY = 'devflow/SKILL.md'
const reference = name => `devflow/references/${name}.md`
// One row of the table holds both.
const REVIEW_DEPLOY_CAP = 550
const CAPS = { [CORE]: 700, [ENTRY]: 500, [reference('contract')]: 450, [reference('adopt')]: 200,
  [reference('review')]: REVIEW_DEPLOY_CAP, [reference('deploy')]: REVIEW_DEPLOY_CAP }
// The text hooks/core.json delivers at startup, clear and compact, counted whole.
const INJECTION_CAP = 700
const SUBMISSION_CAP = 41
const TOTAL_CAP = 2600
const DESCRIPTIONS_CAP = 250
const AGENTS_CAP = 390
// Each counted alone, outside the total.
const OTHER_CAPS = { 'write-docs/SKILL.md': 500, 'write-docs/references/readme.md': 400, 'repo-setup/SKILL.md': 2000, 'repo-setup/references/rules-and-hooks.md': 900 }
// Each spec, active change document and independent SKILL.md stays under this (#429).
const DOCUMENT_LIMIT = 5000
const INDEPENDENT = ['decision-interview', 'repo-instructions', 'write-docs', 'write-prompts']
const encoder = get_encoding('o200k_base')
const count = text => encoder.encode(text.replace(/\r\n/g, '\n'), [], []).length
const fail = message => { console.log(message); process.exitCode = 1 }
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const check = (label, n, cap) => {
  console.log(`${label}: ${n}/${cap}`)
  if (n > cap) fail(`${label}: over its cap by ${n - cap}`)
}

try {
  // No reference lacks a cap.
  const folders = fs.readdirSync(skills).sort()
  for (const name of fs.readdirSync(path.join(skills, 'devflow', 'references'))) if (!CAPS[`devflow/references/${name}`]) fail(`${name}: no budget cap`)
  let total = 0
  for (const [file, cap] of Object.entries(CAPS)) {
    const n = count(read(path.join(skills, file)))
    total += n
    check(file, n, cap)
  }
  check('core, entry and references', total, TOTAL_CAP)
  const delivered = JSON.parse(read(path.join(root, 'hooks', 'core.json'))).hookSpecificOutput?.additionalContext
  if (typeof delivered !== 'string') fail('hooks/core.json carries no additionalContext')
  check('core delivery', count(delivered ?? ''), INJECTION_CAP)
  // core-hook.test.js pins both shells to the same literal, independent of startup delivery.
  const submit = JSON.parse(read(path.join(root, 'hooks', 'hooks.json'))).hooks.UserPromptSubmit[0].hooks[0]
  const reminder = /^\[Console\]::Write\('([^']+)'\)$/.exec(submit.commandWindows)?.[1]
  if (!reminder) fail('UserPromptSubmit must print a fixed reminder')
  check('submission reminder', count(reminder ?? ''), SUBMISSION_CAP)
  // A skill that only the user can invoke on both hosts keeps its description out of the model's context.
  let descriptions = 0
  for (const name of folders) {
    const front = /^---\n([\s\S]*?)\n---\n/.exec(read(path.join(skills, name, 'SKILL.md')))[1]
    const codex = path.join(skills, name, 'agents', 'openai.yaml')
    const direct = /^disable-model-invocation: true$/m.test(front) && fs.existsSync(codex) && /^  allow_implicit_invocation: false$/m.test(read(codex))
    if (!direct) descriptions += count(/^description: (.*)$/m.exec(front)[1])
  }
  check('descriptions', descriptions, DESCRIPTIONS_CAP)
  for (const [file, cap] of Object.entries(OTHER_CAPS)) check(file, count(read(path.join(skills, file))), cap)
  const agents = read(path.join(root, 'AGENTS.md'))
  check('AGENTS.md', count(agents), AGENTS_CAP)
  if (/\b20\d\d-\d\d-\d\d\b|\bv?\d+\.\d+\.\d+\b/.test(agents)) fail('AGENTS.md: holds a date or a version')
  // The skills contract carries the same caps: a cap cannot move here without moving there.
  const budgets = read(path.join(root, 'docs', 'specs', 'skills.md'))
  for (const [label, cap] of [['core `skills/devflow/core.md`', CAPS[CORE]], ['`hooks/core.json` `additionalContext`', INJECTION_CAP],
    ['`UserPromptSubmit` reminder', SUBMISSION_CAP], ['entry `skills/devflow/SKILL.md`', CAPS[ENTRY]], ['`references/contract.md`', CAPS[reference('contract')]], ['`references/adopt.md`', CAPS[reference('adopt')]],
    ['each of `references/review.md`, `references/deploy.md`', REVIEW_DEPLOY_CAP], ['core, entry and the four references', TOTAL_CAP],
    ['descriptions of the skills a model can pick', DESCRIPTIONS_CAP], ['project AGENTS.md', AGENTS_CAP], ['independent `skills/write-docs/SKILL.md`', OTHER_CAPS['write-docs/SKILL.md']], ['`skills/write-docs/references/readme.md`', OTHER_CAPS['write-docs/references/readme.md']], ['`skills/repo-setup/SKILL.md`', OTHER_CAPS['repo-setup/SKILL.md']],
    ['`skills/repo-setup/references/rules-and-hooks.md`', OTHER_CAPS['repo-setup/references/rules-and-hooks.md']], ['a spec, change document', DOCUMENT_LIMIT]]) {
    const row = budgets.split('\n').find(line => line.startsWith('| ' + label))
    if (!row || Number(row.split('|')[2].replace(/[^0-9]/g, '')) !== cap) fail(`docs/specs/skills.md: the budget row "${label}" is not ${cap}`)
  }
  const tracked = spawnSync('git', ['ls-files', '-z', 'docs/specs', 'docs/changes'], { cwd: root, encoding: 'utf8' })
  if (tracked.status !== 0) fail(`git ls-files failed: ${tracked.stderr}`)
  const documents = tracked.stdout.split('\0').filter(f => f.endsWith('.md'))
    .map(f => path.join(root, f)).concat(INDEPENDENT.map(name => path.join(skills, name, 'SKILL.md')))
  if (documents.length < 10) fail(`only ${documents.length} documents found to check`)
  for (const file of documents.filter(f => fs.existsSync(f))) {
    const n = count(read(file))
    const rel = path.relative(root, file).split(path.sep).join('/')
    console.log(`${rel}: ${n}, headroom ${DOCUMENT_LIMIT - 1 - n}`)
    if (n >= DOCUMENT_LIMIT) fail(`${rel}: ${n} tokens, not under ${DOCUMENT_LIMIT}`)
  }
  console.log(`documents under ${DOCUMENT_LIMIT}: ${documents.length} checked`)
} finally {
  encoder.free()
}
