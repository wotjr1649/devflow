'use strict'
// Reads eval cases (evals/<kind>/<name>/prompt.md plus graders/*.md): front matter, tags and graders. Development only.
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const front = text => { const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text); return m ? m[1] : null }
const field = (fm, key) => { const m = new RegExp('^' + key + ':[ \\t]*(.*)$', 'm').exec(fm); return m ? m[1].trim() : undefined }
const tagsOf = fm => (field(fm || '', 'tags') || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean)

function loadCases(kind, base = path.join(root, 'evals')) {
  const dir = path.join(base, kind)
  return fs.readdirSync(dir).sort().map(name => {
    const cdir = path.join(dir, name)
    const prompt = fs.readFileSync(path.join(cdir, 'prompt.md'), 'utf8')
    const gdir = path.join(cdir, 'graders')
    const graders = fs.existsSync(gdir) ? fs.readdirSync(gdir).sort().map(file => {
      const text = fs.readFileSync(path.join(gdir, file), 'utf8')
      return { file, fm: front(text), text }
    }) : []
    const fm = front(prompt)
    return { kind, name, dir: cdir, prompt, fm, tags: tagsOf(fm), graders }
  })
}
const familyOf = c => (c.tags.filter(t => t.startsWith('family:'))[0] || '').slice('family:'.length)

module.exports = { root, front, field, tagsOf, loadCases, familyOf }
