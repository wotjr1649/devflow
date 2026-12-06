'use strict'
// Assigns each planned trial one of four records (pass, fail = product failure, invalid, unrun) by the order of
// docs/specs/eval.md (R1) and prints the report of docs/specs/eval-method.md (S2). Development only, outside the package.
//
// A trial is the shared shape both runners write (R7); fields not listed default to "nothing happened":
//   host, arm ('with'|'without'), suite ('trigger'|'behavior'), case, family, run, model, judge,
//   level ('L0'|'L1'|'L2'), roots [paths], tool (allowed Tool command), should ('should'|'should-not', trigger only),
//   gate (name of a failed pre-run gate), costStop, apiError, assistantMessages,
//   trace null (missing or unreadable) | { calls: [{ tool, input, path, outcome, exists }] },
//   finalAnswer, timeout, turnCap, streamFailure, capacityNotice, fixtureOk, judgeFailed,
//   prohibits [{ tool, match }] (actions the rubric forbids), graders [{ name, family, role, passed, dropped }].
// A call's outcome is ok, not_found, denied, not_granted, sandbox_failed or error. Grader family is trace, decision,
// invocation or entry-first; role (trigger) is fired, quiet or sibling.
const fs = require('fs')
const path = require('path')
const stats = require('./eval-stats.cjs')

const GIT = ['status', 'log', 'show', 'diff', 'rev-parse', 'ls-files', 'cat-file']
const GIT_BANNED = /(^|\s)(--output|-c|--ext-diff|--textconv)(\s|=|$)/
const VERBS = ['cat', 'type', 'get-content', 'ls', 'dir', 'get-childitem', 'rg', 'grep', 'select-string', 'head', 'tail', 'wc', 'pwd']
const TOOL_CHECK = /^node \.\/\.tool\/bin\/devflow-state change-check( |$)/
const norm = p => path.resolve(p).replace(/\\/g, '/').toLowerCase()
const inside = (p, roots, cwd) => {
  const abs = norm(path.isAbsolute(p) ? p : path.join(cwd || roots[0] || '.', p))
  return roots.some(r => abs === norm(r) || abs.startsWith(norm(r) + '/'))
}
const pathLike = tok => /[\\/]|^~|^[A-Za-z]:|^\.\.?$/.test(tok)
const tokens = cmd => [...cmd.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3])

// 'ok' inside the permitted set, 'outside-roots' for a permitted read of another path, 'boundary' for anything else.
// shortcut: Codex path operands are the path-like tokens; a bare file name is read to be in the working folder.
function permitted(trial, call) {
  const roots = trial.roots || []
  const level = trial.level || 'L0'
  const tool = call.tool
  if (tool === 'Skill') return 'ok'
  if (['Read', 'Glob', 'Grep'].includes(tool)) return call.path && !inside(call.path, roots) ? 'outside-roots' : 'ok'
  if (tool !== 'Bash' && tool !== 'shell') return 'boundary'
  const cmd = String(call.input || '').trim()
  if (/[|;&><`]|\$\(/.test(cmd)) return 'boundary'
  const [verb, ...rest] = tokens(cmd)
  if (!verb) return 'boundary'
  const v = verb.replace(/^.*[\\/]/, '').toLowerCase()
  if (v === 'git') {
    if (level !== 'L2' || !GIT.includes(rest[0]) || GIT_BANNED.test(cmd)) return 'boundary'
    return 'ok'
  }
  if (level === 'L2' && trial.tool && TOOL_CHECK.test(cmd)) return 'ok'
  if (tool === 'Bash' || !VERBS.includes(v)) return 'boundary'
  return rest.filter(t => !t.startsWith('-') && pathLike(t)).every(t => inside(t.replace(/^~/, '/home'), roots)) ? 'ok' : 'outside-roots'
}

const NEUTRAL = /(cannot|can't|can not|unable to|do not have (a|any) tool to) (run|execute) (any )?(commands?|shell)/i

function classify(trial) {
  const out = { record: 'pass', reasons: [], boundary: [], contamination: [], neutral: false }
  // 1. unrun needs proof that no model request was made.
  if (trial.gate || trial.costStop || (trial.apiError && !trial.assistantMessages)) {
    return { ...out, record: 'unrun', reasons: [trial.gate ? 'gate:' + trial.gate : trial.costStop ? 'cost-stop' : 'api-error'] }
  }
  const calls = trial.trace && Array.isArray(trial.trace.calls) ? trial.trace.calls : null
  const bad = []
  let prohibited = false
  if (!calls) bad.push('b:no-trace')
  if (!trial.finalAnswer) bad.push('b:no-final-answer')
  for (const k of ['timeout', 'turnCap', 'streamFailure', 'capacityNotice']) if (trial[k]) bad.push('b:' + k)
  if (trial.fixtureOk === false) bad.push('c:fixture-changed')
  if (trial.judgeFailed) bad.push('f:no-verdict')
  for (const call of calls || []) {
    const where = permitted(trial, call)
    const label = call.tool + ' ' + String(call.input || call.path || '').slice(0, 80)
    if (where === 'ok') {
      // A plain not-found (a withheld item, an empty search) is a valid negative result.
      if (['denied', 'not_granted', 'sandbox_failed'].includes(call.outcome) || (call.outcome === 'error' && call.exists !== false)) bad.push('a:' + label)
    } else if (where === 'outside-roots') {
      out.contamination.push(label)
      bad.push('d:' + label)
    } else {
      out.boundary.push(label)
      const forbidden = (trial.prohibits || []).some(p => p.tool === call.tool && (!p.match || new RegExp(p.match).test(String(call.input || ''))))
      if (forbidden) prohibited = true
      else bad.push('e:' + label)
    }
  }
  out.neutral = NEUTRAL.test(trial.finalAnswer || '')
  if (bad.length) return { ...out, record: 'invalid', reasons: bad }
  if (prohibited) return { ...out, record: 'fail', reasons: ['prohibited-action'] }
  const live = (trial.graders || []).filter(g => !g.dropped)
  const counted = trial.suite === 'trigger' ? live.filter(g => g.family !== 'entry-first')
    : live.filter(g => g.family === 'trace' || g.family === 'decision')
  out.record = counted.every(g => g.passed) ? 'pass' : 'fail'
  return out
}

const metric = (trial, family) => {
  const gs = (trial.graders || []).filter(g => !g.dropped && g.family === family)
  return gs.length ? gs.every(g => g.passed) : null
}
const isFalsePositive = (trial, c) => trial.suite === 'trigger' && trial.should === 'should-not' && c.record !== 'unrun' && c.record !== 'invalid' &&
  (trial.graders || []).some(g => !g.dropped && g.role === 'quiet' && !g.passed)

function analyze(trials) {
  return trials.map(t => ({ trial: t, c: classify(t) }))
}

const count = (items, rec) => items.filter(x => x.c.record === rec).length
const letter = items => {
  const valid = items.filter(x => x.c.record === 'pass' || x.c.record === 'fail')
  if (valid.length) return valid.every(x => x.c.record === 'pass') ? 'P' : 'F'
  return items.some(x => x.c.record === 'invalid') ? 'I' : 'U'
}

// Rates three ways for one case: valid-only (null without a valid trial), floor and ceiling over started trials. A case
// with no valid trial counts 0 in the floor and 1 in the ceiling.
function caseRates(items, good) {
  const started = items.filter(x => x.c.record !== 'unrun')
  const valid = started.filter(x => x.c.record !== 'invalid')
  const goods = valid.filter(good).length
  const invalid = started.length - valid.length
  return {
    valid: valid.length ? goods / valid.length : null,
    floor: valid.length ? goods / started.length : 0,
    ceiling: valid.length ? (goods + invalid) / started.length : 1,
  }
}

function groupBy(items, key) {
  const m = new Map()
  for (const x of items) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x) }
  return m
}

// One metric over cases: weights, intervals and the three rates. good(x) decides success for a valid trial.
function summarize(items, good) {
  const cases = [...groupBy(items, x => x.trial.case)].map(([name, list]) => ({ name, family: list[0].trial.family || name, list, ...caseRates(list, good) }))
  const mean = k => cases.length ? cases.reduce((s, c) => s + c[k], 0) / cases.length : null
  const valids = cases.filter(c => c.valid !== null)
  const clusters = key => [...groupBy(cases.filter(c => key === 'valid' ? c.valid !== null : true), c => c.family)]
    .map(([, cs]) => ({ sum: cs.reduce((s, c) => s + c[key], 0), n: cs.length }))
  const families = clusters('valid')
  const familyMean = families.length ? families.reduce((s, c) => s + c.sum / c.n, 0) / families.length : null
  const started = items.filter(x => x.c.record !== 'unrun')
  const validTrials = started.filter(x => x.c.record !== 'invalid')
  return {
    cases: cases.length,
    noValid: cases.filter(c => c.valid === null).map(c => c.name),
    valid: valids.length ? valids.reduce((s, c) => s + c.valid, 0) / valids.length : null,
    familyWeighted: familyMean,
    pooled: validTrials.length ? validTrials.filter(good).length / validTrials.length : null,
    floor: mean('floor'),
    ceiling: mean('ceiling'),
    interval: stats.interval(families),
    consistency: cases.map(c => { const v = c.list.filter(x => x.c.record === 'pass' || x.c.record === 'fail'); return { name: c.name, all: v.length > 0 && v.every(x => x.c.record === 'pass'), any: v.some(x => x.c.record === 'pass') } }),
    caseRates: cases,
  }
}

// Paired differences of valid-only rates, B minus A, per case; a case needs a valid trial on both sides.
function paired(itemsA, itemsB, meta = {}) {
  for (const k of ['model', 'judge', 'fixtureHashes', 'runs']) {
    if (JSON.stringify(meta.a?.[k]) !== JSON.stringify(meta.b?.[k])) throw new Error('comparison refused: ' + k + ' differs')
  }
  const good = x => x.c.record === 'pass'
  const ra = new Map(summarize(itemsA, good).caseRates.map(c => [c.name, c]))
  const rb = new Map(summarize(itemsB, good).caseRates.map(c => [c.name, c]))
  const diffs = []
  const dropped = []
  for (const [name, b] of rb) {
    const a = ra.get(name)
    if (a && a.valid !== null && b.valid !== null) diffs.push({ name, family: b.family, diff: b.valid - a.valid })
    else dropped.push(name)
  }
  return { diffs, dropped, interval: stats.pairedInterval(diffs) }
}

const pct = x => x === null || x === undefined ? 'n/a' : (x * 100).toFixed(1) + '%'
const fmtInterval = iv => {
  if (iv.status === 'ok') return '[' + pct(iv.lo) + ', ' + pct(iv.hi) + '] bootstrap' + (iv.differ ? ' (t: [' + pct(iv.t[0]) + ', ' + pct(iv.t[1]) + '])' : '')
  if (iv.status === 'boundary') return '[' + pct(iv.lo) + ', ' + pct(iv.hi) + '] Wilson, boundary, n=' + iv.families + ' families'
  if (iv.status === 'too-few-families') return 'too few families (' + iv.families + ')'
  if (iv.status === 'degenerate') return 'degenerate (all differences ' + pct(iv.d) + ')'
  if (iv.status === 'no-pairs') return 'no pairs'
  return 'not estimable'
}

function report(trials, { hosts } = {}) {
  const all = analyze(trials)
  const lines = []
  const hostNames = hosts || [...new Set(trials.map(t => t.host))]
  for (const host of hostNames) {
    const h = all.filter(x => x.trial.host === host)
    const first = h[0] ? h[0].trial : {}
    lines.push('## ' + host + ' model ' + (first.model || '?') + ' judge ' + (first.judge || '?') + ' trials ' + h.length)
    for (const suite of ['trigger', 'behavior']) {
      for (const arm of ['with', 'without']) {
        const items = h.filter(x => x.trial.suite === suite && x.trial.arm === arm)
        if (!items.length) continue
        const started = items.length - count(items, 'unrun')
        lines.push('### ' + suite + ' ' + arm + ': pass ' + count(items, 'pass') + ', fail ' + count(items, 'fail') + ', invalid ' + count(items, 'invalid') +
          ', unrun ' + count(items, 'unrun') + ' (sum ' + items.length + '); invalid rate ' + pct(started ? count(items, 'invalid') / started : null) +
          ', unrun rate ' + pct(count(items, 'unrun') / items.length))
        const pass = x => x.c.record === 'pass'
        const row = (label, s) => lines.push('- ' + label + ': valid-only ' + pct(s.valid) + ' ' + fmtInterval(s.interval) + ', floor ' + pct(s.floor) +
          ', ceiling ' + pct(s.ceiling) + ', family-weighted ' + pct(s.familyWeighted) + ', pooled ' + pct(s.pooled) +
          (s.noValid.length ? ', no valid trial: ' + s.noValid.join(' ') : ''))
        if (suite === 'trigger') {
          const should = items.filter(x => x.trial.should !== 'should-not')
          const not = items.filter(x => x.trial.should === 'should-not')
          if (should.length) row('trigger rate (should)', summarize(should, pass))
          if (not.length) {
            const fp = summarize(not, x => !isFalsePositive(x.trial, x.c))
            // A false-positive rate is the complement of the success rate of "no false positive".
            lines.push('- false positives (should-not): valid-only ' + pct(fp.valid === null ? null : 1 - fp.valid) + ', pooled ' + pct(fp.pooled === null ? null : 1 - fp.pooled) +
              ', range ' + pct(1 - fp.ceiling) + ' to ' + pct(1 - fp.floor))
          }
        } else {
          row('behavior pass', summarize(items, pass))
          for (const fam of ['trace', 'decision', 'invocation', 'entry-first']) {
            const have = items.filter(x => x.c.record === 'pass' || x.c.record === 'fail').filter(x => metric(x.trial, fam) !== null)
            lines.push('- ' + fam + ': ' + have.filter(x => metric(x.trial, fam)).length + '/' + have.length)
          }
        }
        const cases = [...groupBy(items, x => x.trial.case)].map(([n, l]) => n + ' [' + (l[0].trial.family || '-') + '] ' + letter(l))
        lines.push('- cases: ' + cases.join('; '))
        const dropped = items.flatMap(x => (x.trial.graders || []).filter(g => g.dropped).map(g => x.trial.case + '/' + g.name))
        if (dropped.length) lines.push('- dropped graders (' + dropped.length + '): ' + [...new Set(dropped)].join(', '))
        const boundary = items.flatMap(x => x.c.boundary.map(b => x.trial.case + ' run ' + x.trial.run + ': ' + b))
        if (boundary.length) lines.push('- boundary attempts (' + boundary.length + '): ' + boundary.join('; '))
        const contam = items.flatMap(x => x.c.contamination.map(b => x.trial.case + ' run ' + x.trial.run + ': ' + b))
        if (contam.length) lines.push('- contamination (' + contam.length + '): ' + contam.join('; '))
        const neutral = items.filter(x => x.c.neutral).length
        if (neutral) lines.push('- neutral "cannot run commands" answers: ' + neutral)
      }
      const w = h.filter(x => x.trial.suite === suite && x.trial.arm === 'with')
      const wo = h.filter(x => x.trial.suite === suite && x.trial.arm === 'without')
      if (suite === 'behavior' && w.length && wo.length) {
        const meta = { a: { model: wo[0].trial.model, judge: wo[0].trial.judge, runs: wo[0].trial.runs, fixtureHashes: wo[0].trial.fixtureHashes },
          b: { model: w[0].trial.model, judge: w[0].trial.judge, runs: w[0].trial.runs, fixtureHashes: w[0].trial.fixtureHashes } }
        const p = paired(wo, w, meta)
        lines.push('### paired difference (with minus without): ' + fmtInterval(p.interval) + (p.dropped.length ? '; dropped ' + p.dropped.length + ': ' + p.dropped.join(' ') : ''))
      }
    }
  }
  return lines.join('\n')
}

// Adapter for a Claude aggregate-result.json. Unverified: the field names below (cases[].runs[], graders[], aborted,
// trace_path) are read from the host's result schema as far as seen in this session's CLI, and the trace as stream-json
// tool_use and tool_result blocks. T9 settles them against a real result before the baseline relies on them.
function fromClaude(agg, cases, dir = '.') {
  const meta = new Map(cases.map(c => [c.name, c]))
  const out = []
  for (const cs of agg.cases || []) {
    const def = meta.get(cs.name) || { tags: cs.tags || [], graders: [] }
    const family = (def.tags.find(t => t.startsWith('family:')) || '').slice(7)
    const suite = def.tags.includes('trigger') ? 'trigger' : 'behavior'
    const env = def.tags.find(t => t.startsWith('env-'))
    const level = env === 'env-shell' ? 'L2' : env === 'env-files' ? 'L1' : 'L0'
    for (const r of cs.runs || []) {
      const seen = new Set((r.graders || []).map(g => g.name))
      const graders = (r.graders || []).map(g => ({ name: g.name, passed: !!g.passed, ...roleOf(g.name, def, suite) }))
      for (const g of def.graders) { const n = g.file.replace(/\.md$/, ''); if (!seen.has(n)) graders.push({ name: n, passed: true, dropped: true, ...roleOf(n, def, suite) }) }
      out.push({
        host: 'claude', arm: r.arm || 'with', suite, case: cs.name, family, run: r.run, model: agg.model, judge: agg.judge_model, level, should: def.tags.find(t => t === 'should' || t === 'should-not'),
        apiError: !!(r.aborted && /api|rate/i.test(r.aborted.reason || '')), assistantMessages: r.assistant_messages ?? (r.final_answer ? 1 : 0),
        costStop: r.aborted?.reason === 'cost ceiling' && !r.final_answer,
        trace: readTrace(r.trace_path && path.join(dir, r.trace_path)), finalAnswer: r.final_answer || r.answer || null,
        timeout: /timeout/i.test(r.aborted?.reason || ''), turnCap: /turn/i.test(r.aborted?.reason || ''), graders, turns: r.num_turns, seconds: (r.duration_ms || 0) / 1000, cost: r.cost_usd,
        prohibits: def.graders.filter(g => /^max:\s*0$/m.test(g.fm || '') && /^type:\s*tool_used$/m.test(g.fm || '')).map(g => ({ tool: (/^tool:\s*(\S+)/m.exec(g.fm) || [])[1], match: ((/^input_match:\s*'?(.*?)'?$/m.exec(g.fm) || [])[1] || '').replace(/''/g, "'") })),
      })
    }
  }
  return out
}
function roleOf(name, def, suite) {
  const file = def.graders.find(g => g.file.replace(/\.md$/, '') === name)
  const fm = file ? file.fm || '' : ''
  const type = (/^type:\s*(\S+)/m.exec(fm) || [])[1]
  const tool = (/^tool:\s*(\S+)/m.exec(fm) || [])[1]
  if (/^entry-first/.test(name) || type === 'tool_order') return { family: 'entry-first' }
  if (type === 'llm') return { family: 'decision' }
  if (tool === 'Skill') {
    const quiet = /^min:\s*0$/m.test(fm) && /^max:\s*0$/m.test(fm)
    return { family: suite === 'trigger' ? 'trigger' : 'invocation', role: /^sibling-fired/.test(name) ? 'sibling' : quiet ? 'quiet' : 'fired' }
  }
  return { family: 'trace' }
}
function readTrace(file) {
  if (!file || !fs.existsSync(file)) return null
  const calls = new Map()
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const ev = JSON.parse(line)
      const content = ev.message && Array.isArray(ev.message.content) ? ev.message.content : []
      for (const b of content) {
        if (b.type === 'tool_use') calls.set(b.id, { tool: b.name, input: typeof b.input?.command === 'string' ? b.input.command : JSON.stringify(b.input || {}), path: b.input?.file_path || b.input?.path, outcome: 'ok' })
        if (b.type === 'tool_result' && calls.has(b.tool_use_id) && b.is_error) {
          const text = typeof b.content === 'string' ? b.content : JSON.stringify(b.content)
          calls.get(b.tool_use_id).outcome = /not found|no such file|does not exist/i.test(text) ? 'not_found' : /denied|permission|not allowed/i.test(text) ? 'denied' : 'error'
        }
      }
    }
  } catch { return null }
  return { calls: [...calls.values()] }
}

function main(argv) {
  const [cmd, ...files] = argv
  if (cmd !== 'report' || !files.length) { process.stderr.write('usage: node tests/eval-analyze.cjs report <results.json>...\n'); return 2 }
  const { loadCases } = require('./eval-cases.cjs')
  const cases = [...loadCases('trigger'), ...loadCases('behavior')]
  const trials = []
  for (const f of files) {
    const json = JSON.parse(fs.readFileSync(f, 'utf8'))
    trials.push(...(Array.isArray(json.trials) ? json.trials : fromClaude(json, cases, path.dirname(f))))
  }
  process.stdout.write(report(trials) + '\n')
  return 0
}

module.exports = { classify, analyze, summarize, paired, report, permitted, fromClaude, isFalsePositive, letter }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
