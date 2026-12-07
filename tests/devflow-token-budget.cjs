'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { get_encoding } = require('tiktoken')

const skills = path.join(__dirname, '..', 'skills')
// Caps per loaded unit (docs/specs/documents.md, Size budgets; #348): the entry SKILL.md, its Delegation reference and each
// stage skill, counted whole with frontmatter. No total: the units load separately, so a sum measures nothing in context.
const CAPS = { 'devflow/SKILL.md': 1000, 'devflow/references/delegation.md': 500, 'devflow-plan/SKILL.md': 1000,
  'devflow-design/SKILL.md': 1000, 'devflow-build/SKILL.md': 1000, 'devflow-test/SKILL.md': 1000,
  'devflow-deploy/SKILL.md': 1000, 'devflow-maintain/SKILL.md': 1000, 'devflow-resume/SKILL.md': 1000 }
const LIFECYCLE = [...new Set(Object.keys(CAPS).map(f => f.split('/')[0]))]
// Independent skills have no cap: their description is always loaded and their body on use (#325).
const INDEPENDENT = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const encoder = get_encoding('o200k_base')
const count = text => encoder.encode(text.replace(/\r\n/g, '\n'), [], []).length
const fail = message => { console.log(message); process.exitCode = 1 }

try {
  const folders = fs.readdirSync(skills).sort()
  for (const name of folders) if (!LIFECYCLE.includes(name) && !INDEPENDENT.includes(name)) fail(`${name}: neither a capped lifecycle skill nor an independent skill`)
  for (const name of [...LIFECYCLE, ...INDEPENDENT]) if (!folders.includes(name)) fail(`${name}: missing`)
  for (const [file, cap] of Object.entries(CAPS)) {
    const full = path.join(skills, ...file.split('/'))
    if (!fs.existsSync(full)) { fail(`${file}: missing`); continue }
    const n = count(fs.readFileSync(full, 'utf8'))
    console.log(`${file}: ${n}/${cap}`)
    if (n > cap) process.exitCode = 1
  }
  // Every Markdown file of a lifecycle skill is capped, except Design's templates, which a session reads only to start a document.
  for (const name of LIFECYCLE.filter(n => folders.includes(n))) {
    for (const rel of fs.readdirSync(path.join(skills, name), { recursive: true }).map(f => `${name}/${f.split(path.sep).join('/')}`)) {
      if (rel.endsWith('.md') && !CAPS[rel] && !rel.startsWith('devflow-design/assets/')) fail(`${rel}: no budget cap`)
    }
  }
  for (const name of INDEPENDENT.filter(n => folders.includes(n))) {
    const text = fs.readFileSync(path.join(skills, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)
    const description = front[1].match(/^description: (.*)$/m)[1]
    console.log(`${name}: description ${count(description)}, body ${count(text.slice(front[0].length))}`)
  }
} finally {
  encoder.free()
}
