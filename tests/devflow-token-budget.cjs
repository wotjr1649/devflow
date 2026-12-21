'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { get_encoding } = require('tiktoken')

const skills = path.join(__dirname, '..', 'skills')
// Caps of docs/specs/skills.md (Budgets), counted whole with frontmatter, LF line endings, limits inclusive. Stage and
// independent skills have no per-file cap; only the route total below bounds a stage file.
const STAGES = ['plan', 'design', 'build', 'test', 'deploy', 'maintain'].map(stage => `devflow-${stage}/SKILL.md`)
const CORE = 'devflow/core.md'
const ENTRY = 'devflow/SKILL.md'
const CAPS = {
  [CORE]: 550, [ENTRY]: 1000,
  'devflow/references/approval.md': 600, 'devflow/references/branching.md': 600,
  'devflow/references/delegation.md': 600, 'devflow/references/diagnosis.md': 600,
}
// The text hooks/core.json delivers at startup, clear and compact, counted whole: at most the core cap (core-entry-split spec rule 7).
const INJECTION_CAP = CAPS[CORE]
const ROUTE_CAP = 2500
// A route counts the core, the entry and one stage once each; a reference counts only against its own cap.
const routeSize = (sizes, stage) => sizes[CORE] + sizes[ENTRY] + sizes[stage]
// Discovery differs by host. Keep the all-skill ceiling and measure the implicit subset separately.
const IMPLICIT_CAP = 250
const ROUTING_CAP = 112
const DESCRIPTION_CAP = 499
// Each spec, active change document and independent SKILL.md stays under this (#429).
const DOCUMENT_LIMIT = 5000
// The project AGENTS.md, which every session here loads.
const AGENTS_CAP = 390
const LIFECYCLE = [...new Set([...Object.keys(CAPS), ...STAGES].map(f => f.split('/')[0]))]
const INDEPENDENT = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const encoder = get_encoding('o200k_base')
const count = text => encoder.encode(text.replace(/\r\n/g, '\n'), [], []).length
const over = (n, cap) => n > cap
const fail = message => { console.log(message); process.exitCode = 1 }
const descriptionOf = text => /^---\n[\s\S]*?^description: (.*)$/m.exec(text.replace(/\r\n/g, '\n'))[1]

try {
  // Self-check: each kind passes at its cap and fails one token over it.
  const fixture = 'Read the linked stage file whenever its stage applies.'
  for (const [kind, n] of [['file', count(fixture)], ['route', count(fixture) * 2], ['description sum', count(fixture) * 2]]) {
    if (over(n, n) || !over(n, n - 1)) fail(`self-check: the ${kind} cap is not enforced at its boundary`)
  }
  for (const cap of [...Object.values(CAPS), ROUTE_CAP, IMPLICIT_CAP, ROUTING_CAP, AGENTS_CAP, INJECTION_CAP]) {
    if (over(cap, cap) || !over(cap + 1, cap)) fail(`self-check: boundary ${cap}`)
  }
  if (routeSize({ [CORE]: 2, [ENTRY]: 3, 'devflow/references/approval.md': 5, stage: 7 }, 'stage') !== 12) fail('self-check: a route file is missed or charged twice')
  const folders = fs.readdirSync(skills).sort()
  for (const name of folders) if (!LIFECYCLE.includes(name) && !INDEPENDENT.includes(name)) fail(`${name}: neither a capped lifecycle skill nor an independent skill`)
  for (const name of [...LIFECYCLE, ...INDEPENDENT]) if (!folders.includes(name)) fail(`${name}: missing`)
  const sizes = {}, texts = {}
  for (const stage of STAGES) {
    const full = path.join(skills, ...stage.split('/'))
    if (!fs.existsSync(full)) { fail(`${stage}: missing`); continue }
    texts[stage] = fs.readFileSync(full, 'utf8')
    sizes[stage] = count(texts[stage])
    console.log(`${stage}: ${sizes[stage]}`)
  }
  for (const [file, cap] of Object.entries(CAPS)) {
    const full = path.join(skills, ...file.split('/'))
    if (!fs.existsSync(full)) { fail(`${file}: missing`); continue }
    const n = sizes[file] = count(fs.readFileSync(full, 'utf8'))
    console.log(`${file}: ${n}/${cap}`)
    if (over(n, cap)) fail(`${file}: over its cap by ${n - cap}`)
  }
  // Stage files have a route limit instead of a per-file cap.
  for (const name of ['devflow'].filter(n => folders.includes(n))) {
    for (const rel of fs.readdirSync(path.join(skills, name), { recursive: true }).map(f => `${name}/${f.split(path.sep).join('/')}`)) {
      if (rel.endsWith('.md') && !CAPS[rel]) fail(`${rel}: no budget cap`)
    }
  }
  // The delivery file, as the hook prints it: one JSON object whose additionalContext is the header and the core body.
  const delivered = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'hooks', 'core.json'), 'utf8')).hookSpecificOutput?.additionalContext
  if (typeof delivered !== 'string') fail('hooks/core.json carries no additionalContext')
  const injection = count(delivered ?? '')
  console.log(`core delivery: ${injection}/${INJECTION_CAP}`)
  if (over(injection, INJECTION_CAP)) fail(`core delivery: over its cap by ${injection - INJECTION_CAP}`)
  let largest = 0
  for (const stage of STAGES) {
    if (sizes[stage] === undefined) continue
    const n = routeSize(sizes, stage)
    largest = Math.max(largest, n)
    console.log(`${stage} route: ${n}/${ROUTE_CAP}`)
    if (over(n, ROUTE_CAP)) fail(`${stage} route: over the cap by ${n - ROUTE_CAP}`)
  }
  console.log(`largest route: ${largest}/${ROUTE_CAP}`)
  // The skills contract carries the same caps: a cap cannot move here without moving there (AC8).
  const budgets = fs.readFileSync(path.join(__dirname, '..', 'docs', 'specs', 'skills.md'), 'utf8')
  for (const [label, cap] of [
    ['core `skills/devflow/core.md`', CAPS[CORE]], ['entry `skills/devflow/SKILL.md`', CAPS[ENTRY]],
    ['`references/approval.md`', CAPS['devflow/references/approval.md']], ['`references/branching.md`', CAPS['devflow/references/branching.md']],
    ['`hooks/core.json` `additionalContext`', INJECTION_CAP], ['core, entry and one stage', ROUTE_CAP],
  ]) {
    const row = budgets.split('\n').find(line => line.startsWith('| ' + label))
    if (!row || Number(row.split('|')[2].replace(/[^0-9]/g, '')) !== cap) fail(`docs/specs/skills.md: the budget row "${label}" is not ${cap}`)
  }
  let descriptions = 0, implicit = 0
  for (const name of folders) {
    const file = path.join(skills, name, 'SKILL.md')
    if (!fs.existsSync(file)) continue
    const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
    const description = count(descriptionOf(text))
    descriptions += description
    if (name === 'devflow' || INDEPENDENT.includes(name)) implicit += description
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)
    console.log(`${name}: description ${description}, body ${count(text.slice(front[0].length))}, whole ${count(text)}`)
  }
  console.log(`implicit descriptions: ${implicit}/${IMPLICIT_CAP}`)
  if (over(implicit, IMPLICIT_CAP)) fail('implicit descriptions: over cap')
  console.log(`descriptions: ${descriptions}/${DESCRIPTION_CAP}`)
  if (over(descriptions, DESCRIPTION_CAP)) fail(`descriptions: over the cap by ${descriptions - DESCRIPTION_CAP}`)
  const agents = count(fs.readFileSync(path.join(__dirname, '..', 'AGENTS.md'), 'utf8'))
  console.log(`AGENTS.md: ${agents}/${AGENTS_CAP}`)
  if (over(agents, AGENTS_CAP)) fail(`AGENTS.md: over the cap by ${agents - AGENTS_CAP}`)
  // The routing fixture: arm B is arm A plus the routing line.
  const arm = f => count(fs.readFileSync(path.join(__dirname, '..', 'evals', 'routing', 'fixture', f), 'utf8'))
  const a = arm('agents-a.md'), b = arm('agents-b.md')
  console.log(`routing fixture: A ${a}, B ${b}, increment ${b - a}`)
  if (over(b - a, ROUTING_CAP)) fail(`routing increment: over its cap by ${b - a - ROUTING_CAP}`)
  const tracked = require('node:child_process').spawnSync('git', ['ls-files', '-z', 'docs/specs', 'docs/changes'],
    { cwd: path.join(__dirname, '..'), encoding: 'utf8' })
  if (tracked.status !== 0) fail(`git ls-files failed: ${tracked.stderr}`)
  const documents = tracked.stdout.split('\0').filter(f => f.endsWith('.md'))
    .map(f => path.join(__dirname, '..', f)).concat(INDEPENDENT.map(name => path.join(skills, name, 'SKILL.md')))
  if (documents.length < 10) fail(`only ${documents.length} documents found to check`)
  if (!over(count('x '.repeat(DOCUMENT_LIMIT)), DOCUMENT_LIMIT - 1)) fail('self-check: the document limit is not enforced')
  for (const file of documents.filter(f => fs.existsSync(f))) {
    const n = count(fs.readFileSync(file, 'utf8'))
    console.log(`${path.relative(path.join(__dirname, '..'), file).split(path.sep).join('/')}: ${n}, headroom ${DOCUMENT_LIMIT - 1 - n}`)
    if (over(n, DOCUMENT_LIMIT - 1)) fail(`${path.relative(path.join(__dirname, '..'), file)}: ${n} tokens, not under ${DOCUMENT_LIMIT}`)
  }
  console.log(`documents under ${DOCUMENT_LIMIT}: ${documents.length} checked`)
} finally {
  encoder.free()
}
