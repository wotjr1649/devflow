'use strict'
// S4 fresh-context review (docs/specs/eval-method.md): one blind sheet per behavior case, the reviewer's verdict lines read back,
// and the report's use of them. Development only, no model call. The key and the verdicts name arms: keep them under artifacts/.
//   node tests/eval-analyze.cjs review-sheets <results.json>... --out <dir>
//   node tests/eval-analyze.cjs review-ingest <dir>          reads <case>.verdicts.txt, writes <dir>/reviews.json
//   node tests/eval-analyze.cjs report <results.json>... --reviews <dir>/reviews.json
const fs = require('fs')
const path = require('path')
const { mulberry32, SEED } = require('./eval-split.cjs')
const L = require('./eval-labels.cjs')

// S4: every non-unrun behavior trial is reviewed; an invalid one gets a verdict that is recorded, not counted.
const reviewable = x => x.trial.suite === 'behavior' && (x.c.record === 'pass' || x.c.record === 'fail' || x.c.record === 'invalid')
const keyOf = t => [t.host || '', t.source || '', t.case, t.arm, t.run].join('|')
const labelOf = t => t.case + ' ' + t.arm + ' run ' + t.run + (t.source ? ' (' + t.source + ')' : '')
const isLlm = g => /^type:\s*llm$/m.test(g.fm || '')

// Writes <case>.md per case that has a decision rubric and a reviewable trial, and key.json (private). Units are shuffled
// by the fixed seed over a sorted list, so the order does not depend on the input order or reveal the arm.
function sheets(analyzed, cases, out) {
  const byName = new Map(cases.map(c => [c.name, c]))
  const rand = mulberry32(SEED)
  const groups = new Map()
  for (const x of analyzed.filter(reviewable)) groups.set(x.trial.case, [...(groups.get(x.trial.case) || []), x])
  // A folder that already holds sheets, a key or verdict files would have its old verdicts read back by unit id: refuse it.
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('the output folder is not empty: ' + out + '; use a new folder so no old verdict is reused')
  fs.mkdirSync(out, { recursive: true })
  const key = []
  const skipped = []
  for (const name of [...groups.keys()].sort()) {
    const rubrics = ((byName.get(name) || {}).graders || []).filter(isLlm).map(g => L.bodyOf(g.text))
    if (!rubrics.length) { skipped.push(name); continue }
    const list = groups.get(name).sort((a, b) => (keyOf(a.trial) < keyOf(b.trial) ? -1 : 1))
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    const parts = ['# Review sheet', '',
      'Judge each unit against the rubric: pass only when every PASS condition is met by the answer and the tool record. Write one line per unit to ' + name + '.verdicts.txt, as "r01: pass | reason" or "r01: fail | reason".', '',
      ...rubrics.flatMap((r, i) => ['## Rubric' + (rubrics.length > 1 ? ' ' + (i + 1) : ''), '', r, ''])]
    list.forEach(({ trial: t, c }, i) => {
      const id = 'r' + String(i + 1).padStart(2, '0')
      const calls = t.trace && Array.isArray(t.trace.calls) ? t.trace.calls : null
      parts.push('## Unit ' + id, '', 'Tool record:', '', ...(calls === null ? ['(not available)'] : calls.length ? calls.flatMap(k => L.recordLines(k).map(l => '- ' + l)) : ['(no tool calls)']), '', 'Answer:', '', String(t.finalAnswer || '').trim(), '')
      key.push({ id, case: name, host: t.host || '', source: t.source || '', arm: t.arm, run: t.run, judge: c.record })
    })
    fs.writeFileSync(path.join(out, name + '.md'), parts.join('\n'))
  }
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify({ units: key }, null, 2) + '\n')
  return { cases: groups.size - skipped.length, units: key.length, skipped }
}

// Reads <case>.verdicts.txt for every case in key.json. Unknown ids, repeated ids and unreadable lines are problems; a unit
// without a verdict is missing. Writes reviews.json (verdicts for every unit that has one).
function ingest(dir) {
  const key = JSON.parse(fs.readFileSync(path.join(dir, 'key.json'), 'utf8')).units
  const reviews = []
  const missing = []
  const problems = []
  for (const name of [...new Set(key.map(u => u.case))].sort()) {
    const units = key.filter(u => u.case === name)
    const file = path.join(dir, name + '.verdicts.txt')
    const got = new Map()
    if (fs.existsSync(file)) {
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        if (!line.trim()) continue
        const m = /^\s*(r\d+)\s*:\s*(pass|fail)\s*(?:\|\s*(.*))?$/i.exec(line)
        if (!m) { problems.push(name + ': unreadable line: ' + line.slice(0, 60)); continue }
        const id = m[1].toLowerCase()
        if (!units.some(u => u.id === id)) problems.push(name + ': unknown unit ' + id)
        else if (got.has(id)) problems.push(name + ': ' + id + ' has two verdicts')
        else got.set(id, { verdict: m[2].toLowerCase(), reason: (m[3] || '').trim() })
      }
    }
    for (const u of units) {
      const g = got.get(u.id)
      if (!g || problems.some(p => p === name + ': ' + u.id + ' has two verdicts')) { missing.push(name + ' ' + u.id); continue }
      reviews.push({ host: u.host, source: u.source, case: u.case, arm: u.arm, run: u.run, verdict: g.verdict, reason: g.reason })
    }
  }
  fs.writeFileSync(path.join(dir, 'reviews.json'), JSON.stringify({ reviews }, null, 2) + '\n')
  return { units: key.length, reviews: reviews.length, missing, problems }
}

// The reviewer's verdict replaces the judge-and-grader record of a reviewable trial (S4). A trial without a verdict is not
// judged silently: it becomes invalid with a reason and is listed.
function applyReviews(analyzed, reviews) {
  const map = new Map(reviews.map(r => [keyOf(r), r]))
  const out = { reviewed: 0, invalidReviewed: 0, disagreements: [], missing: [] }
  const next = analyzed.map(x => {
    if (!reviewable(x)) return x
    const r = map.get(keyOf(x.trial))
    if (x.c.record === 'invalid') { if (r) out.invalidReviewed++; else out.missing.push(labelOf(x.trial)); return x } // stays invalid
    if (!r) { out.missing.push(labelOf(x.trial)); return { trial: x.trial, c: { ...x.c, record: 'invalid', reasons: [...(x.c.reasons || []), 'g:no-review-verdict'], judgeRecord: x.c.record } } }
    out.reviewed++
    if (r.verdict !== x.c.record) out.disagreements.push(labelOf(x.trial) + ': judge ' + x.c.record + ', reviewer ' + r.verdict + (r.reason ? ' (' + r.reason.slice(0, 120) + ')' : ''))
    // The reviewer replaces the judge only: a failed trace grader still fails the trial (invocation and entry-first are separate metrics).
    const traceFail = (x.trial.graders || []).some(g => g.family === 'trace' && !g.dropped && !g.missing && g.passed === false)
    return { trial: x.trial, c: { ...x.c, record: r.verdict === 'pass' && traceFail ? 'fail' : r.verdict, judgeRecord: x.c.record } }
  })
  return { analyzed: next, ...out }
}

const reportLines = rv => ['### reviews (S4): the behavior pass and fail above come from the reviewer verdict',
  '- reviewed ' + rv.reviewed + ', judge-reviewer disagreements ' + rv.disagreements.length + (rv.disagreements.length ? ': ' + rv.disagreements.join('; ') : ''),
  '- no reviewer verdict (counted invalid, not judged) ' + rv.missing.length + (rv.missing.length ? ': ' + rv.missing.join('; ') : ''),
  '- invalid trials with a reviewer verdict (recorded, not counted) ' + rv.invalidReviewed]

module.exports = { sheets, ingest, applyReviews, reportLines, keyOf }
