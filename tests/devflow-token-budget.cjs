'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { get_encoding } = require('tiktoken')

const skill = path.join(__dirname, '..', 'skills', 'devflow')
const files = ['SKILL.md', ...fs.readdirSync(path.join(skill, 'references'))
  .filter(file => file.endsWith('.md')).sort().map(file => path.join('references', file))]
// Per-file caps for the six stage references; SKILL.md, resume and delegation share the common cap (docs/specs/documents.md).
const STAGE_CAPS = { 'references/plan.md': 300, 'references/design.md': 450, 'references/build.md': 400,
  'references/test.md': 450, 'references/deploy.md': 500, 'references/maintain.md': 300 }
const COMMON = ['SKILL.md', 'references/resume.md', 'references/delegation.md']
const COMMON_CAP = 1450
const limit = 3600
const encoder = get_encoding('o200k_base')

try {
  let total = 0
  let common = 0
  for (const file of files) {
    const text = fs.readFileSync(path.join(skill, file), 'utf8').replace(/\r\n/g, '\n')
    const count = encoder.encode(text, [], []).length
    const name = file.split(path.sep).join('/')
    const cap = STAGE_CAPS[name]
    console.log(`${file}: ${count}${cap ? `/${cap}` : ''}`)
    total += count
    if (COMMON.includes(name)) common += count
    else if (!cap || count > cap) process.exitCode = 1
    if (!cap && !COMMON.includes(name)) console.log(`${file}: no budget cap`)
  }
  // Independent skills have no cap: their description is always loaded and their body on use (#325).
  for (const name of fs.readdirSync(path.dirname(skill)).filter(n => n !== 'devflow').sort()) {
    const text = fs.readFileSync(path.join(skill, '..', name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)
    const description = front[1].match(/^description: (.*)$/m)[1]
    console.log(`${name}: description ${encoder.encode(description, [], []).length}, body ${encoder.encode(text.slice(front[0].length), [], []).length}`)
  }
  console.log(`Common: ${common}/${COMMON_CAP}`)
  console.log(`Devflow: ${total}/${limit} o200k_base tokens`)
  if (common > COMMON_CAP || total > limit) process.exitCode = 1
} finally {
  encoder.free()
}
