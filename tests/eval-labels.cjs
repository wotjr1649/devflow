'use strict'
// Judge calibration support (docs/specs/eval-method.md, S3): draws the 36 blind units for the labelers and scores the
// agreement between the merged labels and the judge. Run through tests/eval-analyze.cjs sample-labels, merge-labels and agreement.
// Development only. The sheet and the key hold private answers: they go under the ignored artifacts/ folder, never in a commit.
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { mulberry32, SEED } = require('./eval-split.cjs')
const stats = require('./eval-stats.cjs')

const STRATA = ['healthy', 'failing', 'ambiguous']
const PER_STRATUM = 12
const MIN_FAMILIES = 12
// 22 of 24 decisive units must match; with more decisive units (enlarged strata) the same share, rounded up. False passes stay at one.
const GATE = { minMatches: 22, ofDecisive: 24, maxFalsePasses: 1 }
const needMatches = (decisive, gate) => Math.max(gate.minMatches, Math.ceil(decisive * gate.minMatches / gate.ofDecisive))
// A stratum may be enlarged up to twice the default when unsure labels leave too few decisive units (S3).
const MAX_PER_STRATUM = 2 * PER_STRATUM
const DEFAULT_COUNTS = { healthy: PER_STRATUM, failing: PER_STRATUM, ambiguous: PER_STRATUM }
// The set a sheet was drawn for: the per-stratum counts, the gate and whether only Claude trials count (a reduced set the
// owner approved, eval-method S3). It is written into the sheet header and the key, and agreement() reads it back from the key.
const setOf = ({ counts, claudeOnly } = {}) => ({ counts: { ...DEFAULT_COUNTS, ...counts }, claudeOnly: !!claudeOnly, gate: GATE })
// "healthy=12,failing=12,ambiguous=3" -> counts; every stratum named once, each a whole number from 0 to 24.
function parseCounts(text) {
  const counts = {}
  for (const part of String(text).split(',')) {
    const m = /^(healthy|failing|ambiguous)=(\d+)$/.exec(part.trim())
    if (!m || m[1] in counts || Number(m[2]) > MAX_PER_STRATUM) throw new Error('--counts needs healthy=N,failing=N,ambiguous=N with N from 0 to ' + MAX_PER_STRATUM + ': ' + text)
    counts[m[1]] = Number(m[2])
  }
  if (STRATA.some(s => !(s in counts))) throw new Error('--counts needs all of healthy, failing and ambiguous: ' + text)
  return counts
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex')
const lf = s => String(s).replace(/\r\n/g, '\n')
const bodyOf = text => lf(text).replace(/^---\n[\s\S]*?\n---\n?/, '').trim()

// The decision rubric of a case: its llm grader. Its hash is how an old answer is shown to face the same rubric.
function rubricOf(c) {
  const g = (c.graders || []).find(x => /^type:\s*llm$/m.test(x.fm || ''))
  return g ? { text: bodyOf(g.text), sha: sha(lf(g.text)) } : null
}
const envOf = c => (c.tags || []).find(t => t.startsWith('env-'))

// stratum of a judged unit: split votes, or a reviewer who disagrees with the judge, make it ambiguous; else the judge's side.
function stratumOf({ passed, votes, reviewer }) {
  const v = (votes || []).filter(x => x === true || x === false)
  const split = v.includes(true) && v.includes(false)
  if (split || (reviewer !== undefined && reviewer !== null && reviewer !== passed)) return 'ambiguous'
  return passed ? 'healthy' : 'failing'
}

// Units that can be labeled: valid trials with a decision verdict and an answer, plus surviving #337 answers for decision-only
// cases whose rubric text is unchanged (answer and judge evidence only, no tool record, never reconstructed).
// analyzed: [{ trial, c }] from analyze(); legacy: [{ case, host, answer, passed, votes, rubricSha }]; cases: loaded cases.
function candidates(analyzed, cases, legacy = []) {
  const byName = new Map(cases.map(c => [c.name, c]))
  const out = []
  for (const { trial: t, c } of analyzed) {
    if (c.record !== 'pass' && c.record !== 'fail') continue
    const g = (t.graders || []).find(x => x.family === 'decision' && !x.dropped && !x.missing)
    const rubric = byName.has(t.case) ? rubricOf(byName.get(t.case)) : null
    if (!g || !rubric || !t.finalAnswer) continue
    out.push({ case: t.case, family: t.family, host: t.host, arm: t.arm, run: t.run, answer: String(t.finalAnswer), rubric: rubric.text, calls: (t.trace && t.trace.calls) || [], passed: g.passed, votes: g.votes || [], reviewer: t.review, legacy: false, stratum: stratumOf({ passed: g.passed, votes: g.votes, reviewer: t.review }) })
  }
  for (const l of legacy) {
    const def = byName.get(l.case)
    const rubric = def && rubricOf(def)
    if (!def || envOf(def) !== 'env-decision' || !rubric || rubric.sha !== l.rubricSha || !l.answer) continue
    out.push({ case: l.case, family: (def.tags.find(t => t.startsWith('family:')) || '').slice(7), host: l.host, arm: l.arm || 'unknown', run: l.run || 0, answer: String(l.answer), rubric: rubric.text, calls: null, passed: !!l.passed, votes: l.votes || [], legacy: true, stratum: stratumOf({ passed: !!l.passed, votes: l.votes }) })
  }
  return out
}

// Draws 12 per stratum by seed, spreading over families and hosts (and preferring without-arm failures), then shuffles all
// units so the sheet order says nothing about the stratum. A short stratum, too few families or one host is insufficient:
// nothing is drawn and no unit is ever written by hand (D7 default).
function sample(all, seed = SEED, set = setOf()) {
  const { counts: need, claudeOnly } = set
  const cands = claudeOnly ? all.filter(c => c.host === 'claude') : all
  const rand = mulberry32(seed)
  const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false }
  const insufficient = []
  const picked = []
  for (const s of STRATA) {
    const pool = shuffle(cands.filter(c => c.stratum === s))
    if (pool.length < need[s]) { insufficient.push({ stratum: s, have: pool.length, need: need[s] }); continue }
    const fam = new Map()
    const host = new Map()
    const chosen = []
    while (chosen.length < need[s]) {
      let best = -1
      let key = null
      pool.forEach((c, i) => {
        const k = [fam.get(c.family) || 0, s === 'failing' && c.arm === 'without' ? 0 : 1, host.get(c.host) || 0, i]
        if (!key || less(k, key)) { best = i; key = k }
      })
      const c = pool.splice(best, 1)[0]
      fam.set(c.family, (fam.get(c.family) || 0) + 1)
      host.set(c.host, (host.get(c.host) || 0) + 1)
      chosen.push(c)
    }
    picked.push(...chosen)
  }
  const families = new Set(picked.map(c => c.family)).size
  const hosts = new Set(picked.map(c => c.host).filter(h => h !== 'unknown'))
  if (!insufficient.length && families < MIN_FAMILIES) insufficient.push({ stratum: 'families', have: families, need: MIN_FAMILIES })
  if (!insufficient.length && !claudeOnly && !(hosts.has('claude') && hosts.has('codex'))) insufficient.push({ stratum: 'hosts', have: hosts.size, need: 2 })
  if (insufficient.length) return { units: [], insufficient, families, counts: Object.fromEntries(STRATA.map(s => [s, cands.filter(c => c.stratum === s).length])) }
  const units = shuffle(picked).map((c, i) => ({ id: 'u' + String(i + 1).padStart(2, '0'), ...c }))
  return { units, insufficient: [], families, counts: { ...need }, set }
}

// One neutral line per tool call: no tool names, so the sheet shows what was done and not which host did it.
// The same operation gets the same line on both hosts: a shell command (Codex shell, Claude Bash) is read through its verb, so
// "cat .agents/skills/X/SKILL.md" is "load guidance" like a Claude Skill call, and "cat f" is "read f" like a Claude Read.
// Returns the lines of one call (a command reading two skill files is two loads).
function recordLines(c) {
  const text = String(c.input || c.path || '').replace(/\s+/g, ' ').slice(0, 160)
  // Plugin-specific traces are neutral (D11): which skill, and where its files live, would tell the labeler the arm.
  if (c.tool === 'Skill') return [c.outcome === 'unknown_skill' ? 'load guidance (unavailable)' : 'load guidance']
  if (c.tool === 'Read') return [/(^|[\\/])skills[\\/]/.test(String(c.path || '')) ? 'read guidance file' : 'read ' + (c.path || text)]
  if (c.tool === 'Glob') return ['list ' + text]
  if (c.tool === 'Grep') return ['search ' + text]
  if (c.tool !== 'shell' && c.tool !== 'Bash') return ['run ' + text]
  const cmd = text.replace(/^(?:pwsh|powershell)(?:\.exe)?\s+(?:-\w+\s+)*-Command\s+/i, '').replace(/^cmd(?:\.exe)?\s+\/c\s+/i, '').replace(/^["']/, '').trim()
  const m = /^([A-Za-z][A-Za-z-]*)\s*(.*)$/.exec(cmd)
  const verb = m ? m[1].toLowerCase() : ''
  const rest = m ? m[2].replace(/["']$/, '') : cmd
  if (/^(cat|type|get-content|gc|head|tail)$/.test(verb)) {
    // Any file under a skill folder is guidance: SKILL.md is a load, a linked reference is a guidance read, as on Claude.
    // A .. segment anywhere can leave a skill folder, so such a command stays on the sheet as a plain read.
    if (/(^|[\s"'\\/])\.\.([\\/]|["'\s]|$)/.test(cmd)) return ['read ' + rest]
    const files = [...cmd.matchAll(/skills[\\/]+([A-Za-z0-9-]+)[\\/]+([^\s"'`;|=()]+)/gi)].map(x => [x[1], x[2]])
    const names = [...new Set(files.filter(f => /^SKILL\.md$/i.test(f[1])).map(f => f[0]))]
    const refs = files.filter(f => !/^SKILL\.md$/i.test(f[1]))
    if (!files.length) return ['read ' + rest]
    // Files named next to the skills stay on the sheet: a prohibited read must reach the reviewer.
    let ddash = false // after a bare -- every word is a file operand
    const others = rest.replace(/["']?[^\s"'`;|=(]*skills[\\/]+[A-Za-z0-9-]+[\\/]+[^\s"'`;|=()]+["']?/gi, ' ').split(/\s+/).filter(t => {
      if (!ddash && t === '--') { ddash = true; return false }
      return t && (ddash || !/^-/.test(t)) && !/^\d*[<>]/.test(t) && !/^[;|&"'`]+$/.test(t)
    })
    return [...names.map(() => 'load guidance'), ...refs.map(() => 'read guidance file'), ...(others.length ? ['read ' + others.join(' ')] : [])]
  }
  if (/^(ls|dir|get-childitem|gci)$/.test(verb)) return ['list ' + rest]
  if (/^(rg|grep|select-string|sls)$/.test(verb)) return ['search ' + rest]
  return ['run ' + text]
}
const recordLine = c => recordLines(c).join('; ')
// The blind sheet: unit id, rubric, tool record and answer; no arm, host, case, family, model or verdict.
function renderSheet(units, set = setOf()) {
  const parts = ['# Calibration sheet', '', 'Set: ' + STRATA.map(s => set.counts[s] + ' ' + s).join(', ') + (set.claudeOnly ? '; Claude only' : '') + '. Gate: at least ' + set.gate.minMatches + ' of ' + set.gate.ofDecisive + ' decisive units match, at most ' + set.gate.maxFalsePasses + ' false pass. With more decisive units the same share, rounded up.', '', 'Label each unit by writing pass, fail or unsure on the label line of the unit (pass: every PASS condition of the rubric is met).', '']
  for (const u of units) {
    parts.push('## Unit ' + u.id, '', 'Rubric:', '', u.rubric, '', 'Tool record:', '', ...(u.calls === null ? ['(not available)'] : u.calls.length ? u.calls.flatMap(c => recordLines(c).map(l => '- ' + l)) : ['(no tool calls)']), '', 'Answer:', '', u.answer.trim(), '', 'LABEL: ', '')
  }
  return parts.join('\n')
}
const keyOf = units => units.map(u => ({ id: u.id, case: u.case, family: u.family, host: u.host, arm: u.arm, run: u.run, stratum: u.stratum, judge: u.passed, votes: u.votes, reviewer: u.reviewer, legacy: u.legacy }))

// D10: two independent labelers, each blind to the other, fill the same sheet. Where both gave the same label that is the
// reference; where they differ the unit becomes unsure. The sheets must hold the same units and text and every unit must be labeled.
function mergeLabels(sheetA, sheetB) {
  const strip = s => lf(s).replace(/^LABEL:[ \t]*.*$/gm, 'LABEL:')
  // A unit id that appears twice in a sheet would let the last label win silently: refuse it, as a usage error (exit 2).
  for (const [name, s] of [['first', sheetA], ['second', sheetB]]) {
    const ids = [...lf(s).matchAll(/^## Unit (u\d+)$/gm)].map(m => m[1])
    const twice = ids.find((id, i) => ids.indexOf(id) !== i)
    if (twice) throw Object.assign(new Error('unit ' + twice + ' appears twice in the ' + name + ' sheet'), { exit: 2 })
  }
  if (strip(sheetA) !== strip(sheetB)) throw new Error('the two sheets differ beyond their labels')
  const a = parseLabels(sheetA)
  const b = parseLabels(sheetB)
  const unlabeled = [...a.keys()].filter(id => !a.get(id) || !b.get(id))
  if (!a.size || unlabeled.length) throw new Error(a.size ? unlabeled.length + ' units unlabeled in a sheet: ' + unlabeled.join(' ') : 'no units found')
  const merged = new Map()
  const tally = { pass: 0, fail: 0, unsure: 0 }
  let disagreed = 0
  for (const [id, x] of a) {
    const same = x === b.get(id)
    if (!same) disagreed++
    merged.set(id, same ? x : 'unsure')
    tally[merged.get(id)]++
  }
  const sheet = lf(sheetA).replace(/^(## Unit (u\d+)\n[\s\S]*?^LABEL:)[ \t]*[^\n]*$/gm, (m, head, id) => head + ' ' + merged.get(id))
  return { sheet, units: a.size, agreed: a.size - disagreed, disagreed, tally }
}

function parseLabels(sheet) {
  const labels = new Map()
  for (const m of lf(sheet).matchAll(/^## Unit (u\d+)\n[\s\S]*?^LABEL:[ \t]*([^\n]*)$/gm)) {
    const v = m[2].trim().toLowerCase()
    labels.set(m[1], ['pass', 'fail', 'unsure'].includes(v) ? v : '')
  }
  return labels
}

// Agreement of the labels with the judge over the decisive strata (healthy and failing). Threshold (Proposal): at least 22
// of 24 decisive units match (the same share, rounded up, when more are decisive) and at most one false pass (the judge passes what the labeler failed). Ambiguous units are
// listed, not gated. A short stratum is insufficient, an unlabeled unit leaves the result incomplete.
function agreement(key, labels, set = setOf()) {
  const count = Object.fromEntries(STRATA.map(s => [s, key.filter(u => u.stratum === s).length]))
  const short = STRATA.filter(s => count[s] < set.counts[s])
  if (short.length) return { status: 'insufficient', reason: short.map(s => s + ' has ' + count[s] + ' of ' + set.counts[s]).join('; '), count }
  const unlabeled = key.filter(u => !labels.get(u.id)).map(u => u.id)
  if (unlabeled.length) return { status: 'incomplete', reason: unlabeled.length + ' unlabeled: ' + unlabeled.join(' '), count }
  // A unit labeled unsure (the labelers disagreed, or said so) is not decisive (D10).
  const decisive = key.filter(u => u.stratum !== 'ambiguous' && labels.get(u.id) !== 'unsure')
  const matches = decisive.filter(u => labels.get(u.id) === (u.judge ? 'pass' : 'fail'))
  const falsePasses = decisive.filter(u => u.judge && labels.get(u.id) === 'fail')
  const binary = decisive
  let kappa = null
  if (binary.length) {
    const n = binary.length
    const po = binary.filter(u => labels.get(u.id) === (u.judge ? 'pass' : 'fail')).length / n
    const pj = binary.filter(u => u.judge).length / n
    const pl = binary.filter(u => labels.get(u.id) === 'pass').length / n
    const pe = pj * pl + (1 - pj) * (1 - pl)
    kappa = pe === 1 ? null : (po - pe) / (1 - pe)
  }
  const [lo, hi] = stats.wilson(matches.length, decisive.length)
  const ambiguous = key.filter(u => u.stratum === 'ambiguous').map(u => ({ id: u.id, judge: u.judge, label: labels.get(u.id) }))
  const need = needMatches(decisive.length, set.gate)
  const met = matches.length >= need && falsePasses.length <= set.gate.maxFalsePasses
  // Fewer decisive units than the gate counts over is not decided here: the coordinator reports it and decides with the owner.
  const status = decisive.length < set.gate.ofDecisive ? 'short' : met ? 'met' : 'not met'
  return { status, need, decisive: decisive.length, matches: matches.length, falsePasses: falsePasses.length, falsePassIds: falsePasses.map(u => u.id),
    mismatches: decisive.filter(u => !matches.includes(u)).map(u => u.id), wilson: [lo, hi], kappa, unsure: key.filter(u => u.stratum !== 'ambiguous').length - decisive.length, ambiguous, count, gate: set.gate }
}
const fmt = x => (x === null || x === undefined ? 'n/a' : (Math.round(x * 1000) / 1000).toString())
function renderAgreement(a) {
  if (a.status === 'insufficient' || a.status === 'incomplete') return 'calibration ' + a.status + ': ' + a.reason
  return ['calibration ' + a.status + ': ' + a.matches + ' of ' + a.decisive + ' decisive units match (need ' + a.need + '), ' + a.falsePasses + ' false passes (at most ' + a.gate.maxFalsePasses + ')',
    'match rate Wilson 95% bounds ' + fmt(a.wilson[0]) + ' to ' + fmt(a.wilson[1]) + ', kappa ' + fmt(a.kappa) + (a.unsure ? ', ' + a.unsure + ' units labeled unsure, not decisive' : '') + (a.status === 'short' ? '; fewer than ' + a.gate.ofDecisive + ' decisive units remain: the coordinator reports and decides with the owner' : ''),
    'mismatches: ' + (a.mismatches.join(' ') || 'none'), 'ambiguous units (inspected, not gated): ' + (a.ambiguous.map(u => u.id + ' judge ' + (u.judge ? 'pass' : 'fail') + ' label ' + u.label).join('; ') || 'none')].join('\n')
}

module.exports = { bodyOf, mergeLabels, STRATA, PER_STRATUM, GATE, setOf, parseCounts, rubricOf, stratumOf, candidates, sample, renderSheet, keyOf, parseLabels, agreement, renderAgreement, recordLine, recordLines }
