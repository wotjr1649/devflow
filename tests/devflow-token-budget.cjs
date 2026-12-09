'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { get_encoding } = require('tiktoken')

const skills = path.join(__dirname, '..', 'skills')
// Caps per loaded unit (docs/specs/documents.md, Size budgets; #348, #378), counted whole with frontmatter: no unit may
// grow past its size before #378.
const CAPS = { 'devflow/SKILL.md': 749, 'devflow/references/delegation.md': 377, 'devflow/references/assigned-change.md': 160,
  'devflow-plan/SKILL.md': 340, 'devflow-design/SKILL.md': 567, 'devflow-build/SKILL.md': 521, 'devflow-test/SKILL.md': 392,
  'devflow-deploy/SKILL.md': 617, 'devflow-maintain/SKILL.md': 218, 'devflow-resume/SKILL.md': 308 }
// Route manifests from a fresh session (#378): loaded files plus READ_COST per read after the entry, a fixed proxy for the
// tool round trip. Each capped route stays below its #378 baseline; variants are printed only.
const READ_COST = 50
const ROUTES = {
  'Issue Build': { files: ['devflow/SKILL.md', 'devflow-build/SKILL.md'], cap: 1490 },
  Resume: { files: ['devflow/SKILL.md', 'devflow-resume/SKILL.md'], cap: 1277 },
  'assigned Design': { files: ['devflow/SKILL.md', 'devflow/references/assigned-change.md', 'devflow-design/SKILL.md'], cap: 1536 },
  'ready-handoff Build': { files: ['devflow/SKILL.md', 'devflow-resume/SKILL.md', 'devflow-build/SKILL.md'] },
  'Issue Build with Delegation': { files: ['devflow/SKILL.md', 'devflow-build/SKILL.md', 'devflow/references/delegation.md'] },
}
// All skill descriptions: at most the #378 baseline; hosts load them at startup.
const DESCRIPTION_CAP = 499
// Text every session here loads (#378): the project AGENTS.md (its reading list a paragraph since #386) and the card's
// lifecycle line.
const AGENTS_CAP = 797
const HINT_CAP = 44
const LIFECYCLE = [...new Set(Object.keys(CAPS).map(f => f.split('/')[0]))]
// Independent skills have no body cap: their description is always loaded and their body on use (#325).
const INDEPENDENT = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const encoder = get_encoding('o200k_base')
const count = text => encoder.encode(text.replace(/\r\n/g, '\n'), [], []).length
const routeCost = texts => texts.reduce((n, t) => n + count(t), 0) + READ_COST * (texts.length - 1)
const over = (n, cap) => n > cap
const fail = message => { console.log(message); process.exitCode = 1 }
const descriptionOf = text => /^---\n[\s\S]*?^description: (.*)$/m.exec(text.replace(/\r\n/g, '\n'))[1]

try {
  // Self-check: each kind passes at its cap and fails one token over it.
  const fixture = 'Read the linked stage file whenever its stage applies.'
  for (const [kind, n] of [['file', count(fixture)], ['route', routeCost([fixture, fixture])],
    ['description sum', count(fixture) * 2]]) {
    if (over(n, n) || !over(n, n - 1)) fail(`self-check: the ${kind} cap is not enforced at its boundary`)
  }
  const folders = fs.readdirSync(skills).sort()
  for (const name of folders) if (!LIFECYCLE.includes(name) && !INDEPENDENT.includes(name)) fail(`${name}: neither a capped lifecycle skill nor an independent skill`)
  for (const name of [...LIFECYCLE, ...INDEPENDENT]) if (!folders.includes(name)) fail(`${name}: missing`)
  const texts = {}
  for (const [file, cap] of Object.entries(CAPS)) {
    const full = path.join(skills, ...file.split('/'))
    if (!fs.existsSync(full)) { fail(`${file}: missing`); continue }
    texts[file] = fs.readFileSync(full, 'utf8')
    const n = count(texts[file])
    console.log(`${file}: ${n}/${cap}`)
    if (over(n, cap)) fail(`${file}: over its cap by ${n - cap}`)
  }
  // Every Markdown file of a lifecycle skill is capped, except Design's templates, which a session reads only to start a document.
  for (const name of LIFECYCLE.filter(n => folders.includes(n))) {
    for (const rel of fs.readdirSync(path.join(skills, name), { recursive: true }).map(f => `${name}/${f.split(path.sep).join('/')}`)) {
      if (rel.endsWith('.md') && !CAPS[rel] && !rel.startsWith('devflow-design/assets/')) fail(`${rel}: no budget cap`)
    }
  }
  for (const [route, { files, cap }] of Object.entries(ROUTES)) {
    if (files.some(f => texts[f] === undefined)) { fail(`route ${route}: a file is missing`); continue }
    const n = routeCost(files.map(f => texts[f]))
    console.log(`route ${route}: ${n}${cap ? `/${cap}` : ' (not capped)'}`)
    if (cap && over(n, cap)) fail(`route ${route}: over its cap by ${n - cap}`)
  }
  let descriptions = 0
  for (const name of folders) {
    const file = path.join(skills, name, 'SKILL.md')
    if (fs.existsSync(file)) descriptions += count(descriptionOf(fs.readFileSync(file, 'utf8')))
  }
  console.log(`descriptions: ${descriptions}/${DESCRIPTION_CAP}`)
  if (over(descriptions, DESCRIPTION_CAP)) fail(`descriptions: over the cap by ${descriptions - DESCRIPTION_CAP}`)
  const agents = count(fs.readFileSync(path.join(__dirname, '..', 'AGENTS.md'), 'utf8'))
  console.log(`AGENTS.md: ${agents}/${AGENTS_CAP}`)
  if (over(agents, AGENTS_CAP)) fail(`AGENTS.md: over the cap by ${agents - AGENTS_CAP}`)
  const hint = count(require('../bin/devflow-state').SKILL_HINT)
  console.log(`card lifecycle line: ${hint}/${HINT_CAP}`)
  if (over(hint, HINT_CAP)) fail(`card lifecycle line: over the cap by ${hint - HINT_CAP}`)
  for (const name of INDEPENDENT.filter(n => folders.includes(n))) {
    const text = fs.readFileSync(path.join(skills, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)
    console.log(`${name}: description ${count(descriptionOf(text))}, body ${count(text.slice(front[0].length))}`)
  }
} finally {
  encoder.free()
}
