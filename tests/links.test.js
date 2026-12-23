'use strict'
// Every relative Markdown link in the tracked files resolves to a file and, when it names one, to a heading anchor as
// GitHub renders it. A moved file or a renamed heading otherwise fails silently: the agent reading the link gets nothing.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.join(__dirname, '..')

// GitHub's heading anchor: lowercase, drop every character that is not a letter, mark, number, connector, space or
// hyphen, then turn each space into a hyphen; a repeated anchor gets -1, -2 and so on.
function slug(heading) {
  return heading.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-')
}

// Lines outside fenced code blocks; fenced lines become empty so neither their links nor their headings count.
function unfenced(text) {
  const out = []
  let fence = null
  for (const line of text.split('\n')) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)
    if (marker) {
      if (!fence) fence = marker[1][0]
      else if (marker[1][0] === fence) fence = null
      out.push('')
    } else out.push(fence ? '' : line)
  }
  return out
}

// Inline code spans are emptied so their brackets are not read as links.
const prose = text => unfenced(text).map(line => line.replace(/`[^`]*`/g, '``'))

const anchors = file => anchorsOf(fs.readFileSync(file, 'utf8'))
function anchorsOf(text) {
  const seen = new Map()
  const result = new Set()
  for (const line of unfenced(text)) {
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line)
    if (!m) continue
    // A heading keeps the text of its code spans and links; only the markup goes.
    const text = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '')
    const base = slug(text)
    const n = seen.get(base) || 0
    seen.set(base, n + 1)
    result.add(n ? `${base}-${n}` : base)
  }
  return result
}

function links(file) {
  const found = []
  prose(fs.readFileSync(file, 'utf8')).forEach((line, i) => {
    for (const m of line.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
      const target = m[1]
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue
      found.push({ line: i + 1, target })
    }
  })
  return found
}

// Archived change folders sit at the depth of active ones, so their links are checked too (#422). The documents are frozen
// and cite contracts as they were, so their links into docs/specs/, docs/design/ and skills/, which keep changing, are not.
const tracked = execFileSync('git', ['ls-files', '-z', '--', '*.md'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean)

test('GitHub heading anchors follow the observed slugs', () => {
  // Observed on github.com for headings in this repository (2026-11-01).
  assert.equal(slug('M0의 적용과 마무리'), 'm0의-적용과-마무리')
  assert.equal(slug('.devflow.json'), 'devflowjson')
  assert.equal(slug('프로젝트 AGENTS.md 형식'), '프로젝트-agentsmd-형식')
  assert.equal(slug('통합과 CI'), '통합과-ci')
  assert.equal(slug('Issue 폴더'), 'issue-폴더')
})

test('every relative link in tracked Markdown resolves to a file and heading', () => {
  const broken = []
  let checked = 0
  for (const rel of tracked) {
    const file = path.join(root, rel)
    for (const { line, target } of links(file)) {
      checked++
      const [raw, fragment] = target.split('#')
      if (rel.startsWith('docs/archive/') && /(^|\/)(specs|design|skills)\//.test(raw)) continue
      // A leading slash is the repository root on GitHub, not the file system root.
      const base = raw.startsWith('/') ? root : path.dirname(file)
      const dest = raw ? path.join(base, decodeURIComponent(raw)) : file
      const where = `${rel}:${line} -> ${target}`
      if (!fs.existsSync(dest)) { broken.push(`${where} (no such file)`); continue }
      if (fragment !== undefined && fs.statSync(dest).isFile() && dest.endsWith('.md')
        && !anchors(dest).has(decodeURIComponent(fragment))) broken.push(`${where} (no such heading)`)
    }
  }
  assert.ok(checked > 100, `expected the repository's links, found ${checked}`)
  assert.deepEqual(broken, [], `broken links; fix the link or the heading it names:\n${broken.join('\n')}`)
})

// A plugin install has the helper and the Codex manifest but no docs/, so what they cite is an immutable GitHub URL
// (#326): a bare docs/…md citation in a shipped message cannot be opened by a plugin user.
const PINNED = /https:\/\/github\.com\/wotjr1649\/devflow\/blob\/([0-9a-f]{40})\/([\w./-]+\.md)(?:#([\w-]+))?/g
const SHIPPED_CODE = execFileSync('git', ['ls-files', '-z', '--', 'skills/*.cjs', 'skills/*.js'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean)
// Comments may name the source tree; only code and strings ship as messages.
const code = file => fs.readFileSync(path.join(root, file), 'utf8').split('\n').map(line => line.replace(/(^|\s)\/\/\s.*$/, '')).join('\n')
const codexManifest = () => JSON.parse(fs.readFileSync(path.join(root, '.codex-plugin', 'plugin.json'), 'utf8'))

test('shipped helper messages and the Codex policy links cite docs by immutable GitHub URL (#326)', () => {
  assert.ok(SHIPPED_CODE.includes('skills/devflow/scripts/devflow-check.cjs'), SHIPPED_CODE.join())
  const bare = SHIPPED_CODE.flatMap(file => [...code(file).replace(PINNED, '').matchAll(/docs\/[\w./-]+\.md/g)].map(m => `${file}: ${m[0]}`))
  assert.deepEqual(bare, [], 'cite these by an immutable GitHub URL or inline the text')
  const { privacyPolicyURL, termsOfServiceURL } = codexManifest().interface
  assert.match(privacyPolicyURL, /\/blob\/[0-9a-f]{40}\/docs\/policies\.md#privacy-and-data-handling$/)
  assert.match(termsOfServiceURL, /\/blob\/[0-9a-f]{40}\/docs\/policies\.md#terms-of-use$/)
})

const shallow = () => execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim() === 'true'
test('pinned links name a revision holding their heading, and the policy links the current policy (#326)',
  { skip: shallow() && 'a shallow clone lacks the pinned revisions; CI fetches full history' }, () => {
    const { privacyPolicyURL, termsOfServiceURL } = codexManifest().interface
    const urls = [...SHIPPED_CODE.flatMap(file => [...code(file).matchAll(PINNED)]),
      ...[privacyPolicyURL, termsOfServiceURL].flatMap(url => [...url.matchAll(PINNED)])]
    assert.ok(urls.length >= 2, 'both policy links')
    const lf = s => s.replace(/\r\n/g, '\n')
    for (const [url, sha, file, fragment] of urls) {
      const text = execFileSync('git', ['show', `${sha}:${file}`], { cwd: root, encoding: 'utf8' })
      if (fragment) assert.ok(anchorsOf(text).has(fragment), `${url}: no such heading at that revision`)
      // The policy a user agrees to is the one this source ships with.
      if (file === 'docs/policies.md') assert.equal(lf(text), lf(fs.readFileSync(path.join(root, file), 'utf8')), `${url} is not the current policy`)
    }
  })

test('the source archive preserves the shared project instruction import', () => {
  const archive = execFileSync('git', ['archive', '--format=tar', '--worktree-attributes', 'HEAD',
    '--', 'AGENTS.md', 'CLAUDE.md'], { cwd: root })
  const entries = new Map()
  for (let offset = 0; offset + 512 <= archive.length; ) {
    const header = archive.subarray(offset, offset + 512)
    const name = header.subarray(0, 100).toString('utf8').split('\0')[0]
    if (!name) break
    const size = Number.parseInt(header.subarray(124, 136).toString('ascii'), 8)
    assert.ok(Number.isSafeInteger(size) && size >= 0, name)
    const start = offset + 512
    entries.set(name, archive.subarray(start, start + size).toString('utf8'))
    offset = start + Math.ceil(size / 512) * 512
  }
  assert.equal(entries.get('CLAUDE.md')?.trim(), '@AGENTS.md')
  assert.ok(entries.get('AGENTS.md')?.trim(), 'the archive import target must be present')
})
