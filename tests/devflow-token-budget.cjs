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
const REFERENCES = ['contract', 'review', 'deploy'].map(name => `devflow/references/${name}.md`)
const CAPS = { [CORE]: 600, [ENTRY]: 450, ...Object.fromEntries(REFERENCES.map(file => [file, 450])) }
// The text hooks/core.json delivers at startup, clear and compact, counted whole.
const INJECTION_CAP = 600
const TOTAL_CAP = 2300
const DESCRIPTIONS_CAP = 250
const AGENTS_CAP = 390
// Each spec, active change document and independent SKILL.md stays under this (#429).
const DOCUMENT_LIMIT = 5000
const INDEPENDENT = ['decision-interview', 'repo-instructions', 'write-prompts']
const encoder = get_encoding('o200k_base')
const count = text => encoder.encode(text.replace(/\r\n/g, '\n'), [], []).length
const over = (n, cap) => n > cap
const fail = message => { console.log(message); process.exitCode = 1 }
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const check = (label, n, cap) => {
  console.log(`${label}: ${n}/${cap}`)
  if (over(n, cap)) fail(`${label}: over its cap by ${n - cap}`)
}

try {
  if (over(1, 1) || !over(2, 1) || !over(count('x '.repeat(DOCUMENT_LIMIT)), DOCUMENT_LIMIT - 1)) fail('self-check: a limit is not enforced at its boundary')
  // No devflow-<stage> skill ships, and no reference lacks a cap.
  const folders = fs.readdirSync(skills).sort()
  for (const name of folders) if (name !== 'devflow' && !INDEPENDENT.includes(name)) fail(`${name}: neither devflow nor an independent skill`)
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
  let descriptions = 0
  for (const name of folders) descriptions += count(/^---\n[\s\S]*?^description: (.*)$/m.exec(read(path.join(skills, name, 'SKILL.md')))[1])
  check('descriptions', descriptions, DESCRIPTIONS_CAP)
  const agents = read(path.join(root, 'AGENTS.md'))
  check('AGENTS.md', count(agents), AGENTS_CAP)
  if (/\b20\d\d-\d\d-\d\d\b|\bv?\d+\.\d+\.\d+\b/.test(agents)) fail('AGENTS.md: holds a date or a version')
  // The skills contract carries the same caps: a cap cannot move here without moving there.
  const budgets = read(path.join(root, 'docs', 'specs', 'skills.md'))
  for (const [label, cap] of [['core `skills/devflow/core.md`', CAPS[CORE]], ['`hooks/core.json` `additionalContext`', INJECTION_CAP],
    ['entry `skills/devflow/SKILL.md`', CAPS[ENTRY]], ['each of `references/contract.md`', 450], ['core, entry and the three references', TOTAL_CAP],
    ['all skill descriptions', DESCRIPTIONS_CAP], ['project AGENTS.md', AGENTS_CAP], ['a spec, change document', DOCUMENT_LIMIT]]) {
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
    if (over(n, DOCUMENT_LIMIT - 1)) fail(`${rel}: ${n} tokens, not under ${DOCUMENT_LIMIT}`)
  }
  console.log(`documents under ${DOCUMENT_LIMIT}: ${documents.length} checked`)
} finally {
  encoder.free()
}
