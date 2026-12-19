'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { get_encoding } = require('tiktoken')

const skills = path.join(__dirname, '..', 'skills')
// Caps of docs/specs/skills.md (Budgets) and spec rule 7 of docs/archive/i407-workflow-redesign/spec.md, counted whole with
// frontmatter, LF line endings, limits inclusive.
const stageLimits = { plan: 400, design: 461, build: 500, test: 463, deploy: 500, maintain: 263 }
const STAGES = Object.keys(stageLimits).map(stage => `devflow-${stage}/SKILL.md`)
const ENTRY = 'devflow/SKILL.md'
// The entry is at 533: 505 for the one link to devflow-lean and 28 for the default-branch definition and request exception (docs/specs/skills.md, Budgets); the later entry rewrite lowers it.
const CAPS = {
  [ENTRY]: 533,
  ...Object.fromEntries(Object.entries(stageLimits).map(([stage, n]) => [`devflow-${stage}/SKILL.md`, n])),
  'devflow/references/delegation.md': 400, 'devflow/references/diagnosis.md': 350,
  'devflow/references/recovery.md': 180, 'devflow-lean/SKILL.md': 205,
}
// The text the hook builds at startup (and clear) and at compact, counted whole (spec rule 9).
const STARTUP_CAP = 200
const COMPACT_CAP = 200
// A session loads the entry and the one stage file its request needs.
const ROUTE_CAP = 1300
const LEAN = 'devflow-lean/SKILL.md'
// Discovery differs by host. Keep the all-skill ceiling and measure the implicit subset separately.
const IMPLICIT_CAP = 250
const ROUTING_CAP = 112
const DESCRIPTION_CAP = 499
// Each spec, active change document and independent SKILL.md stays under this (#429).
const DOCUMENT_LIMIT = 5000
// The project AGENTS.md, which every session here loads.
const AGENTS_CAP = 390
const LIFECYCLE = [...new Set(Object.keys(CAPS).map(f => f.split('/')[0]))]
const independentLimits = { 'agent-instruction-design': 437, 'decision-interview': 429, 'write-prompts': 500 }
const INDEPENDENT = Object.keys(independentLimits)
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
  for (const cap of [...Object.values(CAPS), ...Object.values(independentLimits), IMPLICIT_CAP, ROUTING_CAP, AGENTS_CAP, STARTUP_CAP, COMPACT_CAP]) {
    if (over(cap, cap) || !over(cap + 1, cap)) fail(`self-check: boundary ${cap}`)
  }
  const folders = fs.readdirSync(skills).sort()
  for (const name of folders) if (!LIFECYCLE.includes(name) && !INDEPENDENT.includes(name)) fail(`${name}: neither a capped lifecycle skill nor an independent skill`)
  for (const name of [...LIFECYCLE, ...INDEPENDENT]) if (!folders.includes(name)) fail(`${name}: missing`)
  const sizes = {}
  for (const [file, cap] of Object.entries(CAPS)) {
    const full = path.join(skills, ...file.split('/'))
    if (!fs.existsSync(full)) { fail(`${file}: missing`); continue }
    const n = sizes[file] = count(fs.readFileSync(full, 'utf8'))
    console.log(`${file}: ${n}/${cap}`)
    if (over(n, cap)) fail(`${file}: over its cap by ${n - cap}`)
  }
  // Every Markdown file of a lifecycle skill is capped, except Design's templates, which a session reads only to start a document.
  for (const name of LIFECYCLE.filter(n => folders.includes(n))) {
    for (const rel of fs.readdirSync(path.join(skills, name), { recursive: true }).map(f => `${name}/${f.split(path.sep).join('/')}`)) {
      if (rel.endsWith('.md') && !CAPS[rel] && !rel.startsWith('devflow-design/assets/')) fail(`${rel}: no budget cap`)
    }
  }
  for (const stage of STAGES) {
    if (sizes[ENTRY] === undefined || sizes[stage] === undefined) continue
    const n = sizes[ENTRY] + sizes[stage]
    console.log(`entry + ${stage}: ${n}/${ROUTE_CAP}`)
    if (over(n, ROUTE_CAP)) fail(`entry + ${stage}: over the cap by ${n - ROUTE_CAP}`)
    if (sizes[LEAN] !== undefined) {
      const combined = n + sizes[LEAN]
      console.log(`entry + ${stage} + lean skill: ${combined}/${ROUTE_CAP}`)
      if (over(combined, ROUTE_CAP)) fail(`entry + ${stage} + lean skill: over the cap by ${combined - ROUTE_CAP}`)
    }
  }
  // The built outputs, from the hook's own code. hash8 is frozen, so the measured output is the output (spec rule 9).
  const { context } = require('../hooks/lean.cjs')
  const event = source => ({ hook_event_name: 'SessionStart', source, session_id: 'budget' })
  const injected = { startup: context(event('startup')), compact: context(event('compact')) }
  if (typeof injected.startup !== 'string' || typeof injected.compact !== 'string') fail('the hook builds no startup or compact text')
  const startup = count(injected.startup ?? ''), compact = count(injected.compact ?? '')
  console.log(`startup injection: ${startup}/${STARTUP_CAP}, compact injection: ${compact}/${COMPACT_CAP}`)
  if (over(startup, STARTUP_CAP)) fail(`startup injection: over its cap by ${startup - STARTUP_CAP}`)
  if (over(compact, COMPACT_CAP)) fail(`compact injection: over its cap by ${compact - COMPACT_CAP}`)
  for (const stage of STAGES) {
    if (sizes[ENTRY] === undefined || sizes[stage] === undefined) continue
    const session = sizes[ENTRY] + sizes[stage] + startup
    console.log(`entry + ${stage} + startup: ${session}/${ROUTE_CAP}`)
    if (over(session, ROUTE_CAP)) fail(`entry + ${stage} + startup: over the cap by ${session - ROUTE_CAP}`)
  }
  // The skills contract carries the same caps: a cap cannot move here without moving there (AC8).
  const budgets = fs.readFileSync(path.join(__dirname, '..', 'docs', 'specs', 'skills.md'), 'utf8')
  for (const [label, cap] of [['entry `skills/devflow/SKILL.md`', CAPS[ENTRY]], ['`devflow-lean/SKILL.md`', CAPS[LEAN]], ['startup injection', STARTUP_CAP], ['compact injection', COMPACT_CAP]]) {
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
    if (INDEPENDENT.includes(name) && over(count(text), independentLimits[name]))
      fail(`${name}: over its cap by ${count(text) - independentLimits[name]}`)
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
    if (over(n, DOCUMENT_LIMIT - 1)) fail(`${path.relative(path.join(__dirname, '..'), file)}: ${n} tokens, not under ${DOCUMENT_LIMIT}`)
  }
  console.log(`documents under ${DOCUMENT_LIMIT}: ${documents.length} checked`)
} finally {
  encoder.free()
}
