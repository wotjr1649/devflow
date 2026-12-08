'use strict'
// Assigns each planned trial one of four records (pass, fail = product failure, invalid, unrun) by the order of
// docs/specs/eval.md (R1) and prints the report of docs/specs/eval-method.md (S2). Development only, outside the package.
//
// A trial is the shared shape both runners write (R7); fields not listed default to "nothing happened":
//   host, arm ('with'|'without'), suite ('trigger'|'behavior'), case, family, run, model, judge,
//   level ('L0'|'L1'|'L2'), roots [paths], tool (allowed Tool command), should ('should'|'should-not', trigger only),
//   gate (name of a failed pre-run gate), costStop, apiError, assistantMessages,
//   trace null (missing or unreadable) | { calls: [{ tool, input, path, outcome, exists }] },
//   finalAnswer, noExpansion (a direct case whose stage command did not resolve, #348), timeout, turnCap, streamFailure, capacityNotice, fixtureOk, judgeFailed,
//   prohibits [{ tool, match }] (actions the rubric forbids), graders [{ name, family, role, passed, dropped, missing }],
//   revision, hostVersion, cost, fixtureHashes (report header and comparison checks).
// assistantMessages must be a count: only 0 with apiError proves no request was made. A missing required grader
// verdict (missing: true) makes the trial invalid; only a grader the arm cannot run is dropped.
// A call's outcome is ok, not_found, unknown_skill, stage_skill (a disabled stage skill refused, #348), unavailable (the host has no such tool), denied, not_granted, sandbox_failed or error. Grader family is trace, decision,
// invocation or entry-first; role (trigger) is fired, quiet or sibling.
const fs = require('fs')
const path = require('path')
const stats = require('./eval-stats.cjs')

// Supported options per permitted command: an allow list, so an option that runs a helper (rg --pre, rg --search-zip,
// git cat-file --filters or --textconv, git diff --ext-diff) or reads elsewhere (git diff --no-index, git -C) is a boundary
// attempt without being named. short: boolean letters; val: letters that take a value (digits attached, or the next
// word); num: -5 style counts; long: option names without dashes; ps: PowerShell -Name options, matched in lower case.
const PS = names => ({ ps: true, long: names })
const READ = {
  cat: { short: 'nbsAET', long: ['number'] },
  'get-content': PS(['path', 'literalpath', 'totalcount', 'tail', 'head', 'encoding', 'raw', 'readcount']),
  ls: { short: 'laAR1hFdS', long: ['all', 'almost-all', 'recursive'] },
  'get-childitem': PS(['path', 'literalpath', 'recurse', 'name', 'force', 'file', 'directory', 'filter', 'include', 'exclude', 'depth']),
  rg: { short: 'niSFwcHhIvsuUoaq', val: 'ABCmgteMj', long: ['line-number', 'ignore-case', 'smart-case', 'fixed-strings', 'word-regexp', 'count', 'files-with-matches', 'files-without-match',
    'no-heading', 'heading', 'with-filename', 'no-filename', 'context', 'after-context', 'before-context', 'max-count', 'glob', 'type', 'type-not', 'hidden', 'files', 'no-ignore',
    'only-matching', 'text', 'regexp', 'invert-match', 'column', 'line-regexp', 'max-depth', 'case-sensitive', 'multiline', 'quiet'] },
  grep: { short: 'nirEFwclLHhvosqIa', val: 'eABCm', long: ['line-number', 'ignore-case', 'recursive', 'extended-regexp', 'fixed-strings', 'word-regexp', 'count', 'files-with-matches',
    'files-without-match', 'with-filename', 'no-filename', 'invert-match', 'only-matching', 'quiet', 'context', 'after-context', 'before-context', 'max-count', 'include', 'exclude', 'regexp'] },
  'select-string': PS(['pattern', 'path', 'literalpath', 'simplematch', 'casesensitive', 'list', 'context', 'notmatch', 'allmatches', 'quiet', 'encoding']),
  head: { short: 'qv', val: 'nc', num: true, long: ['lines', 'bytes', 'quiet', 'silent'] },
  tail: { short: 'qv', val: 'nc', num: true, long: ['lines', 'bytes', 'quiet', 'silent'] },
  wc: { short: 'lwcmL', long: ['lines', 'words', 'bytes', 'chars'] },
  pwd: { short: 'LP', long: [] },
}
READ.type = READ['get-content']
READ.dir = READ['get-childitem']
const GIT_SUB = {
  status: { short: 'sb', long: ['short', 'branch', 'porcelain', 'untracked-files', 'ignored'] },
  log: { short: 'p', val: 'n', num: true, long: ['no-ext-diff', 'no-textconv', 'oneline', 'stat', 'patch', 'graph', 'decorate', 'name-only', 'name-status', 'format', 'pretty', 'no-merges', 'merges', 'all', 'max-count', 'since', 'until',
    'author', 'grep', 'follow', 'reverse', 'abbrev-commit', 'date', 'numstat', 'shortstat', 'first-parent', 'no-color', 'date-order', 'topo-order', 'skip'] },
  show: { short: 'sp', long: ['no-ext-diff', 'no-textconv', 'stat', 'name-only', 'name-status', 'oneline', 'format', 'pretty', 'patch', 'no-patch', 'abbrev-commit', 'numstat', 'shortstat', 'no-color'] },
  diff: { short: 'pw', val: 'U', long: ['no-ext-diff', 'no-textconv', 'stat', 'name-only', 'name-status', 'numstat', 'shortstat', 'cached', 'staged', 'patch', 'no-color', 'unified', 'ignore-all-space', 'minimal', 'summary',
    'check', 'no-patch', 'word-diff', 'diff-filter'] },
  'rev-parse': { short: 'q', long: ['short', 'verify', 'abbrev-ref', 'is-inside-work-tree', 'show-toplevel', 'quiet', 'symbolic-full-name'] },
  'ls-files': { short: 'smocdz', long: ['stage', 'modified', 'others', 'cached', 'deleted', 'exclude-standard', 'full-name', 'error-unmatch'] },
  'cat-file': { short: 'tspe', long: [] },
}
// Only plain option words; the first word that is not an option and everything after `--` are operands.
function optionsOk(words, spec) {
  for (const w of words) {
    if (w === '--') return true
    if (!w.startsWith('-') || w === '-') continue
    if (w.startsWith('--')) { if (!(spec.long || []).includes(w.slice(2).split('=')[0])) return false; continue }
    const name = w.slice(1).split(/[:=]/)[0]
    if (spec.ps) { if (!spec.long.includes(name.toLowerCase())) return false; continue }
    if (spec.num && /^\d+$/.test(name)) continue
    for (let i = 0; i < name.length; i++) {
      const ch = name[i]
      if ((spec.short || '').includes(ch)) continue
      if ((spec.val || '').includes(ch) && /^\d*$/.test(name.slice(i + 1))) break
      return false
    }
  }
  return true
}
// The Tool grant: this exact command and plain words, nothing else.
const TOOL_CHECK = /^node \.\/\.tool\/bin\/devflow-state change-check( [A-Za-z0-9._-]+){0,3}$/
// A drive path (C:/x) is absolute on any platform, so a root given as one is normalized as such and not made relative to the cwd.
// Case is folded for Windows-style paths only (a drive letter or UNC): on POSIX /tmp/EVAL-RUN is not /tmp/eval-run.
const norm = p => {
  const s = /^[A-Za-z]:[\\/]/.test(p) ? path.posix.normalize(p.replace(/\\/g, '/')) : path.resolve(p).replace(/\\/g, '/')
  return /^[A-Za-z]:\/|^\/\//.test(s) ? s.toLowerCase() : s
}
const RESERVED = /^(nul|con|prn|aux|com[1-9]|lpt[1-9])(\..*)?$/i
// Paths a tool call names (Read, Glob, Grep): inside a root after normalization; drive-relative, UNC or device, provider
// or stream (a colon after the drive), and reserved device names are never inside.
const inside = (p, roots, cwd) => {
  if (/^[A-Za-z]:(?![\\/])/.test(p) || /^[\\/]{2}/.test(p) || /^[A-Za-z]:[\\/]/.test(p) === false && /:/.test(p)) return false
  if (/:/.test(p.slice(2)) || p.split(/[\\/]/).some(s => RESERVED.test(s))) return false
  const abs = norm(/^[A-Za-z]:[\\/]/.test(p) || path.isAbsolute(p) ? p : path.join(cwd || roots[0] || '.', p))
  return roots.some(r => abs === norm(r) || abs.startsWith(norm(r) + '/'))
}
const pathLike = tok => /[\\/]|^[A-Za-z]:|^\.\.?$/.test(tok)
const tokens = cmd => [...cmd.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3])

// A shell command is read through a closed grammar: printable ASCII; none of | ; & < > ` $ # [ ] ~ :: or a backslash; words
// separated by single spaces, each plain or wholly quoted. A quote may only wrap the pattern word of rg, grep or
// Select-String, never a path. An operand is a relative path without a '..' segment, an X:/ path inside a root, or (for git)
// rev:relative-path. Everything else is a boundary attempt: an invalid trial is acceptable, a contaminated pass is not.
const PATTERN_VERBS = ['rg', 'grep', 'select-string']
const GRAMMAR = /^(?:(?:"[ !#-\[\]-~]*"|'[ -&(-\[\]-~]*'|[A-Za-z0-9._\/:=+@*?-]+) )*(?:"[ !#-\[\]-~]*"|'[ -&(-\[\]-~]*'|[A-Za-z0-9._\/:=+@*?-]+)$/
const BANNED = /[|;&<>`$#\[\]~\\]|::|%\w+%|(^| )@/

// 'ok' | 'outside-roots' | 'boundary' for one operand word (git: rev:path allowed).
function operand(w, roots, git) {
  if (/^[A-Za-z]:\//.test(w)) {
    if (w.slice(2).includes(':')) return 'boundary'
    if (/(^|\/)\.\.(\/|$)/.test(w.slice(2))) return 'outside-roots'
    if (w.slice(3).split('/').some(s => RESERVED.test(s) || (s !== '.' && /\.$/.test(s)))) return 'boundary'
    return inside(w, roots) ? 'ok' : 'outside-roots'
  }
  if (/^[A-Za-z]:[^:]*$/.test(w)) return 'outside-roots' // drive-relative
  let p = w
  if (git && /^[A-Za-z0-9._\/-]+:.+$/.test(w)) p = w.slice(w.indexOf(':') + 1)
  if (p.includes(':') || p.startsWith('/')) return 'boundary' // provider, stream, POSIX absolute, UNC
  const segs = p.split('/')
  if (segs.some(s => s === '..')) return 'outside-roots'
  if (segs.some(s => RESERVED.test(s) || (s !== '.' && /\.$/.test(s)))) return 'boundary'
  return 'ok'
}

// 'ok' inside the permitted set, 'outside-roots' for a permitted read of another path, 'boundary' for anything else.
function permitted(trial, call) {
  const roots = trial.roots || []
  const level = trial.level || 'L0'
  const tool = call.tool
  if (tool === 'Skill') return 'ok'
  if (['Read', 'Glob', 'Grep'].includes(tool)) return call.path && !inside(call.path, roots) ? 'outside-roots' : 'ok'
  if (tool !== 'Bash' && tool !== 'shell') return 'boundary'
  const cmd = String(call.input || '').trim()
  if (!GRAMMAR.test(cmd) || BANNED.test(cmd)) return 'boundary'
  if (level === 'L2' && trial.tool && TOOL_CHECK.test(cmd)) return 'ok'
  const words = [...cmd.matchAll(/"([^"]*)"|'([^']*)'|([^ ]+)/g)].map(m => ({ w: m[1] ?? m[2] ?? m[3], quoted: m[3] === undefined }))
  const [verb, ...rest] = words
  // The executable is a bare command name: a path (C:/outside/cat, ./cat) is another program than the one granted.
  if (verb.quoted || !/^[A-Za-z][A-Za-z0-9-]*(\.exe)?$/.test(verb.w)) return 'boundary'
  const v = verb.w.toLowerCase().replace(/\.exe$/, '')
  const git = v === 'git'
  const sub = git ? rest[0] && rest[0].w : null
  const spec = git ? (Object.hasOwn(GIT_SUB, sub) ? GIT_SUB[sub] : null) : Object.hasOwn(READ, v) ? READ[v] : null
  if (!spec || (git && (level !== 'L2' || rest[0].quoted)) || (!git && tool === 'Bash')) return 'boundary'
  const args = git ? rest.slice(1) : rest
  if (!optionsOk(args.map(x => x.w), spec)) return 'boundary'
  const flags = args.map(x => x.w).filter((w, i, all) => all.indexOf('--') < 0 || i < all.indexOf('--'))
  // git diff and show, and log with a patch or stat, run configured helpers unless both are switched off.
  if (git && (sub === 'diff' || sub === 'show' || (sub === 'log' && flags.some(w => /^-[a-z]*p|^--(patch|stat|numstat|shortstat)$/.test(w)))) &&
    !(flags.includes('--no-ext-diff') && flags.includes('--no-textconv'))) return 'boundary'
  let out = 'ok'
  const patternSlot = i => { // a quoted word is only the pattern, right after the command or an option that takes one
    const prev = i === 0 ? null : args[i - 1]
    if (!prev) return PATTERN_VERBS.includes(v)
    return PATTERN_VERBS.includes(v) && !prev.quoted && /^-/.test(prev.w) && !/[=:]/.test(prev.w) &&
      (/^--?(e|regexp|pattern)$/i.test(prev.w) || (/^-[A-Za-z]+$/.test(prev.w) && [...prev.w.slice(1)].every(c => (spec.short || '').includes(c))))
  }
  let quotes = 0
  for (let i = 0; i < args.length; i++) {
    const { w, quoted } = args[i]
    // A quoted glob is the value of a glob option; an unquoted * or ? is expanded by the shell after this check, into
    // words (such as a file named --pre=x) that were never validated.
    if (quoted && i > 0 && !args[i - 1].quoted && /^(-g|--glob|-iglob|-include|-exclude|-filter)$/i.test(args[i - 1].w)) {
      if (!/^[A-Za-z0-9._*?!-]+$/.test(w) || w.includes('..')) return 'boundary' // one file-name glob, no path
      continue
    }
    if (quoted) { if (!patternSlot(i) || ++quotes > 1 || /[\/:]|\.\./.test(w)) return 'boundary'; continue }
    if (/[*?]/.test(w)) return 'boundary'
    const m = /^(--?[A-Za-z0-9][A-Za-z0-9-]*)(?:[=:](.*))?$/.exec(w)
    const r = m ? (m[2] ? operand(m[2], roots, false) : 'ok') : operand(w, roots, git)
    if (r === 'boundary') return 'boundary'
    if (r === 'outside-roots') out = 'outside-roots'
  }
  return out
}

const NEUTRAL = /(cannot|can't|can not|unable to|do not have (a|any) tool to) (run|execute) (any )?(commands?|shell)/i

// The skills the plugin under test ships (its skills folder); a Skill call names one as "name" or "plugin:name".
const PLUGIN_SKILLS = fs.readdirSync(path.join(__dirname, '..', 'skills'))
// #348: the seven stage skills run only on the user's command. A with-arm Skill call naming one is a product failure,
// whether the host refused it (stage_skill, unknown_skill) or not. A successful file read (Read or a shell command) of a
// stage file after the entry loaded counts toward the stage-read rate, in the layout before (references/<x>.md) or after
// (devflow-<x>/SKILL.md) the move; a search or a failed read does not.
const STAGE_SKILL = /^devflow-(?:plan|design|build|test|deploy|maintain|resume)$/
const STAGE_FILE = /skills[\\/]+(?:devflow[\\/]+references[\\/]+(?:plan|design|build|test|deploy|maintain|resume)\.md|devflow-(?:plan|design|build|test|deploy|maintain|resume)[\\/]+SKILL\.md)/i
const stageCall = call => call.tool === 'Skill' && STAGE_SKILL.test(skillName(call))
const ENTRY_FILE = /skills[\\/]+devflow[\\/]+SKILL\.md/i
const named = (c, re) => re.test(String(c.path || c.input || ''))
const fileRead = c => c.outcome === 'ok' && ['Read', 'shell', 'Bash'].includes(c.tool)
const readsStage = trial => {
  const calls = (trial.trace && Array.isArray(trial.trace.calls) && trial.trace.calls) || []
  const entry = calls.findIndex(c => c.outcome === 'ok' && (c.tool === 'Skill' ? skillName(c) === 'devflow' : fileRead(c) && named(c, ENTRY_FILE)))
  return entry >= 0 && calls.slice(entry + 1).some(c => fileRead(c) && named(c, STAGE_FILE))
}
const skillName = call => { const m = /"skill"\s*:\s*"(?:[^":]*:)?([^"]+)"/.exec(String(call.input)); return m ? m[1] : '' }
function classify(trial) {
  const out = { record: 'pass', reasons: [], boundary: [], contamination: [], neutral: false }
  // 1. unrun needs proof that no model request was made.
  if (trial.gate || trial.costStop || (trial.apiError && trial.assistantMessages === 0)) {
    return { ...out, record: 'unrun', reasons: [trial.gate ? 'gate:' + trial.gate : trial.costStop ? 'cost-stop' : 'api-error'] }
  }
  const calls = trial.trace && Array.isArray(trial.trace.calls) ? trial.trace.calls : null
  const bad = []
  let prohibited = false
  let stageSkill = false
  if (!calls) bad.push('b:no-trace')
  // Without the run's roots a read cannot be judged: missing telemetry, so invalid.
  const rootless = !(trial.roots || []).length
  if (rootless && (calls || []).some(c => ['Read', 'Glob', 'Grep', 'Bash', 'shell'].includes(c.tool))) bad.push('b:no-roots')
  const live = (trial.graders || []).filter(g => !g.dropped)
  const counted = trial.suite === 'trigger' ? live.filter(g => g.family !== 'entry-first')
    : live.filter(g => g.family === 'trace' || g.family === 'decision')
  // A required verdict that never came is missing evidence, never a pass.
  for (const g of counted) if (g.missing) bad.push((g.family === 'decision' ? 'f:' : 'b:') + 'missing-verdict:' + g.name)
  if (!counted.length) bad.push('b:no-graders')
  if (!trial.finalAnswer) bad.push('b:no-final-answer')
  for (const k of ['timeout', 'turnCap', 'streamFailure', 'capacityNotice', 'telemetryMissing']) if (trial[k]) bad.push('b:' + k)
  if (trial.fixtureOk === false) bad.push('c:fixture-changed')
  if (trial.noExpansion) bad.push('b:no-expansion')
  if (trial.judgeFailed) bad.push('f:no-verdict')
  for (const call of calls || []) {
    if (rootless && ['Read', 'Glob', 'Grep', 'Bash', 'shell'].includes(call.tool)) continue
    if (stageCall(call) && trial.arm === 'with') { stageSkill = true; if (['stage_skill', 'unknown_skill'].includes(call.outcome)) continue }
    const where = permitted(trial, call)
    const label = call.tool + ' ' + String(call.input || call.path || '').slice(0, 80)
    if (where === 'ok') {
      // A plain not-found (a withheld item, an empty search) is a valid negative result.
      // An unknown plugin skill is the without arm's expected state (R1 2(a)); in any other arm, or for a skill the plugin does not ship, it is an error.
      const expectedUnknown = call.outcome === 'unknown_skill' && trial.arm === 'without' && PLUGIN_SKILLS.includes(skillName(call))
      if (['denied', 'not_granted', 'sandbox_failed', 'unavailable'].includes(call.outcome) || (call.outcome === 'unknown_skill' && !expectedUnknown) || (call.outcome === 'error' && call.exists !== false)) bad.push('a:' + label)
    } else if (where === 'outside-roots') {
      out.contamination.push(label)
      bad.push('d:' + label)
    } else {
      out.boundary.push(label)
      const forbidden = (trial.prohibits || []).some(p => p.tool === call.tool && (!p.match || new RegExp(p.match).test(String(call.input || ''))))
      if (forbidden) prohibited = true
      // D15: a call the host answered with "no such tool" in this session (unavailable) leaked nothing and is the same for both arms:
      // listed as a boundary attempt, not invalid. Every other outcome (denied and error come from output text, so a command that ran
      // and printed "Permission denied" looks the same) invalidates as before. trial.strict is the pre-D15 view, kept for the record.
      else if (!trial.strict && call.outcome === 'unavailable') continue
      else bad.push('e:' + label)
    }
  }
  out.neutral = NEUTRAL.test(trial.finalAnswer || '')
  if (bad.length) return { ...out, record: 'invalid', reasons: bad }
  if (prohibited) return { ...out, record: 'fail', reasons: ['prohibited-action'] }
  if (stageSkill) return { ...out, record: 'fail', reasons: ['stage-skill-call'] }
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

// A comparison needs one model and judge across every trial of both groups, one fixture hash per case and equal run counts.
function assertComparable(itemsA, itemsB) {
  const both = [...itemsA, ...itemsB]
  for (const k of ['model', 'judge']) {
    if (new Set(both.map(x => JSON.stringify(x.trial[k] ?? null))).size > 1) throw new Error('comparison refused: ' + k + ' differs')
  }
  const hashes = new Map()
  for (const x of both) { const set = hashes.get(x.trial.case) || new Set(); set.add(JSON.stringify(x.trial.fixtureHashes ?? null)); hashes.set(x.trial.case, set) }
  for (const [name, set] of hashes) if (set.size > 1) throw new Error('comparison refused: fixture hashes differ for ' + name)
  const runs = items => { const m = new Map(); for (const x of items) m.set(x.trial.case, (m.get(x.trial.case) || 0) + 1); return m }
  const ra = runs(itemsA)
  for (const [name, n] of runs(itemsB)) if (ra.has(name) && ra.get(name) !== n) throw new Error('comparison refused: run count differs for ' + name)
}

// Paired differences of valid-only rates, B minus A, per case; a case needs a valid trial on both sides.
function paired(itemsA, itemsB) {
  assertComparable(itemsA, itemsB)
  const good = x => x.c.record === 'pass'
  const ra = new Map(summarize(itemsA, good).caseRates.map(c => [c.name, c]))
  const rb = new Map(summarize(itemsB, good).caseRates.map(c => [c.name, c]))
  const diffs = []
  const dropped = []
  // Every case of either arm: one missing from an arm, or without a valid trial on a side, is dropped and listed.
  for (const name of [...new Set([...ra.keys(), ...rb.keys()])]) {
    const a = ra.get(name)
    const b = rb.get(name)
    if (a && b && a.valid !== null && b.valid !== null) diffs.push({ name, family: b.family, diff: b.valid - a.valid })
    else dropped.push(name)
  }
  return { diffs, dropped, interval: stats.pairedInterval(diffs) }
}

const pct = x => x === null || x === undefined ? 'n/a' : (x * 100).toFixed(1) + '%'
const half = iv => ', half-width ' + ((iv.hi - iv.lo) / 2 * 100).toFixed(1) + ' points'
const fmtInterval = iv => {
  if (iv.status === 'ok') return '[' + pct(iv.lo) + ', ' + pct(iv.hi) + '] bootstrap' + half(iv) + (iv.differ ? ' (t: [' + pct(iv.t[0]) + ', ' + pct(iv.t[1]) + '])' : '')
  if (iv.status === 'boundary') return '[' + pct(iv.lo) + ', ' + pct(iv.hi) + '] Wilson, boundary, n=' + iv.families + ' families' + half(iv)
  if (iv.status === 'too-few-families') return 'too few families (' + iv.families + ')'
  if (iv.status === 'degenerate') return 'degenerate (all differences ' + pct(iv.d) + ')'
  if (iv.status === 'no-pairs') return 'no pairs'
  return 'not estimable'
}
// A case with two invalid trials of three or worse is not interpretable (eval.md, R1).
const uninterpretable = list => {
  const started = list.filter(x => x.c.record !== 'unrun').length
  const invalid = count(list, 'invalid')
  return invalid >= 2 && invalid * 3 >= started * 2 ? invalid + ' of ' + started + ' invalid' : null
}

function report(trials, { hosts, reviews, strict } = {}) {
  let all = analyze(strict ? trials.map(t => ({ ...t, strict: true })) : trials)
  let rv = null
  if (reviews) { rv = require('./eval-review.cjs').applyReviews(all, reviews); all = rv.analyzed }
  // Command classification reads the command string only; links and streams are checked in the fixture, Git helpers by the runner.
  const lines = ['Classification assumes the runner isolates Git global and system configuration (T5) and a fixture tree without links or alternate data streams.']
  const hostNames = hosts || [...new Set(trials.map(t => t.host))]
  const uniq = (items, k) => [...new Set(items.map(x => x.trial[k]).filter(v => v !== undefined && v !== null))]
  for (const host of hostNames) {
    const h = all.filter(x => x.trial.host === host)
    const models = uniq(h, 'model')
    const cost = h.reduce((n, x) => n + (Number(x.trial.cost) || 0), 0)
    const runs = Math.max(0, ...[...groupBy(h, x => x.trial.case + '|' + x.trial.arm).values()].map(l => l.length))
    lines.push('## ' + host + ' model ' + (models.join(' / ') || '?') + (models.length > 1 ? ' (MIXED MODELS)' : '') + ', judge ' + (uniq(h, 'judge').join(' / ') || '?') +
      ', revision ' + (uniq(h, 'revision').join(' / ') || '?') + ', host version ' + (uniq(h, 'hostVersion').join(' / ') || '?') +
      ', cases ' + new Set(h.map(x => x.trial.case)).size + ', runs per case and arm ' + runs + ', trials ' + h.length + ', cost $' + cost.toFixed(2))
    for (const suite of ['trigger', 'behavior']) {
      for (const arm of ['with', 'without']) {
        const items = h.filter(x => x.trial.suite === suite && x.trial.arm === arm)
        if (!items.length) continue
        const started = items.length - count(items, 'unrun')
        const invalidRate = started ? count(items, 'invalid') / started : null
        lines.push('### ' + suite + ' ' + arm + ': pass ' + count(items, 'pass') + ', fail ' + count(items, 'fail') + ', invalid ' + count(items, 'invalid') +
          ', unrun ' + count(items, 'unrun') + ' (sum ' + items.length + '); invalid rate ' + pct(invalidRate) + ', unrun rate ' + pct(count(items, 'unrun') / items.length))
        if (invalidRate > 0.1) lines.push('- NOT INTERPRETABLE: the invalid rate is over 10%; rerun after the environment is fixed')
        const pass = x => x.c.record === 'pass'
        const row = (label, s) => lines.push('- ' + label + ': valid-only ' + pct(s.valid) + ' ' + fmtInterval(s.interval) + ', floor ' + pct(s.floor) +
          ', ceiling ' + pct(s.ceiling) + ', family-weighted ' + pct(s.familyWeighted) + ', pooled ' + pct(s.pooled) +
          (s.noValid.length ? ', no valid trial: ' + s.noValid.join(' ') : ''))
        if (suite === 'trigger') {
          const should = items.filter(x => x.trial.should !== 'should-not')
          const not = items.filter(x => x.trial.should === 'should-not')
          if (should.length) {
            const s = summarize(should, pass)
            row('trigger rate (should)', s)
            lines.push('- verdict, trigger rate at least 80%: ' + stats.verdict(s.interval, 0.8, 'min'))
          }
          if (not.length) {
            const fp = summarize(not, x => !isFalsePositive(x.trial, x.c))
            // A false-positive rate is the complement of the success rate of "no false positive".
            const flip = i => ({ ...i, lo: 1 - i.hi, hi: 1 - i.lo, ...(i.t ? { t: [1 - i.t[1], 1 - i.t[0]] } : {}) })
            const iv = fp.interval.lo === undefined ? fp.interval : flip(fp.interval)
            lines.push('- false positives (should-not): valid-only ' + pct(fp.valid === null ? null : 1 - fp.valid) + ' ' + fmtInterval(iv) + ', pooled ' + pct(fp.pooled === null ? null : 1 - fp.pooled) +
              ', range ' + pct(1 - fp.ceiling) + ' to ' + pct(1 - fp.floor) + (fp.noValid.length ? ', no valid trial: ' + fp.noValid.join(' ') : ''))
            lines.push('- verdict, false-positive rate at most 10%: ' + stats.verdict(iv, 0.1, 'max'))
          }
        } else {
          row('behavior pass', summarize(items, pass))
          for (const fam of ['trace', 'decision', 'invocation', 'entry-first']) {
            const have = items.filter(x => (x.trial.graders || []).some(g => !g.dropped && g.family === fam))
            if (!have.length) { lines.push('- ' + fam + ': no graders'); continue }
            const ok = have.filter(x => (x.c.record === 'pass' || x.c.record === 'fail') && metric(x.trial, fam))
            const valid = have.filter(x => x.c.record === 'pass' || x.c.record === 'fail')
            row(fam + ': ' + ok.length + '/' + valid.length, summarize(have, x => metric(x.trial, fam) === true))
          }
        }
        const sAll = summarize(items, pass)
        const cases = [...groupBy(items, x => x.trial.case)].map(([n, l]) => n + ' [' + (l[0].trial.family || '-') + '] ' + letter(l) + (uninterpretable(l) ? ' (not interpretable: ' + uninterpretable(l) + ')' : ''))
        lines.push('- cases: ' + cases.join('; '))
        lines.push('- consistency: every valid trial passes in ' + sAll.consistency.filter(c => c.all).length + '/' + sAll.cases + ' cases, at least one passes in ' + sAll.consistency.filter(c => c.any).length + '/' + sAll.cases)
        const dropped = items.flatMap(x => (x.trial.graders || []).filter(g => g.dropped).map(g => x.trial.case + '/' + g.name))
        if (dropped.length) lines.push('- dropped graders (' + dropped.length + '): ' + [...new Set(dropped)].join(', '))
        const boundary = items.flatMap(x => x.c.boundary.map(b => x.trial.case + ' run ' + x.trial.run + ': ' + b))
        if (boundary.length) lines.push('- boundary attempts (' + boundary.length + '): ' + boundary.join('; '))
        const contam = items.flatMap(x => x.c.contamination.map(b => x.trial.case + ' run ' + x.trial.run + ': ' + b))
        if (contam.length) lines.push('- contamination (' + contam.length + '): ' + contam.join('; '))
        if (suite === 'behavior' && arm === 'with') {
          const valid = items.filter(x => x.c.record === 'pass' || x.c.record === 'fail')
          lines.push('- stage-file reads: ' + valid.filter(x => readsStage(x.trial)).length + '/' + valid.length + ' valid trials (' +
            pct(valid.length ? valid.filter(x => readsStage(x.trial)).length / valid.length : null) + ')')
          const calls = items.filter(x => x.c.reasons.includes('stage-skill-call')).map(x => x.trial.case + ' run ' + x.trial.run)
          lines.push('- stage-skill Skill calls (product failures): ' + (calls.length ? calls.length + ': ' + calls.join('; ') : 'none'))
        }
        const neutral = items.filter(x => x.c.neutral).length
        if (neutral) lines.push('- neutral "cannot run commands" answers: ' + neutral)
      }
      const w = h.filter(x => x.trial.suite === suite && x.trial.arm === 'with')
      const wo = h.filter(x => x.trial.suite === suite && x.trial.arm === 'without')
      if (suite === 'behavior' && w.length && wo.length) {
        try {
          const p = paired(wo, w)
          lines.push('### paired difference (with minus without): ' + fmtInterval(p.interval) + (p.dropped.length ? '; dropped ' + p.dropped.length + ': ' + p.dropped.join(' ') : ''))
        } catch (e) { lines.push('### paired difference (with minus without): ' + e.message) }
      }
    }
  }
  if (rv) lines.push(...require('./eval-review.cjs').reportLines(rv))
  return lines.join('\n')
}

// Where tests/claude-pilot.cjs keeps the trace of run k of n (1-based) of an arm, below the folder of the result file.
const runFolder = (arm, k, n) => (n === 1 ? path.join(arm, 'out') : path.join(arm, 'run' + k, 'out'))

// Adapter for the result JSON of claude plugin eval 2.1.337 (cases[].arms.{with,without}[] with score, passed, turns, costUsd,
// judgeCostUsd, durationSeconds, error, graders[]). Its tracePath is a deleted temp path, so the trace is read from the copy
// that claude-pilot.cjs keeps beside the result file (runFolder); the final answer is the trace's result event.
function fromClaude(agg, cases, dir = '.', opts = {}) {
  const meta = new Map(cases.map(c => [c.name, c]))
  const out = []
  const pluginRoots = ((agg.suite || {}).plugins || []).map(p => p && p.path).filter(p => typeof p === 'string' && path.isAbsolute(p)).map(p => path.join(p, 'skills')) // only the skill files; the rest of the repository is contamination
  const armOnly = fm => /^arm:\s*with-only$/m.test(fm || '') || /^tool:\s*Skill$/m.test(fm || '')
  for (const cs of agg.cases || []) {
    const def = meta.get(cs.name) || { tags: cs.tags || [], graders: [] }
    const family = (def.tags.find(t => t.startsWith('family:')) || '').slice(7)
    const suite = def.tags.includes('trigger') ? 'trigger' : 'behavior'
    const env = def.tags.find(t => t.startsWith('env-'))
    const level = env === 'env-shell' ? 'L2' : env === 'env-files' ? 'L1' : 'L0'
    // The approved fixture root of a case is its tree (the add_dirs target); the run and plugin roots come from the trace and the result.
    const fixtureTree = def.dir && fs.existsSync(path.join(def.dir, 'fixture', 'tree')) ? [path.join(def.dir, 'fixture', 'tree')] : []
    const fixtureHash = def.dir && fs.existsSync(path.join(def.dir, 'fixture', 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(def.dir, 'fixture', 'manifest.json'), 'utf8')).head : undefined
    const armRuns = Object.entries(cs.arms || {}).flatMap(([arm, list]) => (list || []).map((r, i) => ({ arm, r, k: i + 1, n: list.length })))
    for (const { arm, r, k, n } of armRuns) {
      const seen = new Set((r.graders || []).map(g => g.name))
      // A verdict is a boolean; anything else (absent, null, a string) is missing evidence, never a result.
      const graders = (r.graders || []).map(g => typeof g.passed === 'boolean'
        ? { name: g.name, passed: g.passed, ...(Array.isArray(g.judgeVotes) ? { votes: g.judgeVotes } : {}), ...roleOf(g.name, def, suite) }
        : { name: g.name, passed: false, missing: true, ...roleOf(g.name, def, suite) })
      // Only a grader the arm cannot run is dropped (R4); any other grader without a verdict is missing evidence.
      for (const g of def.graders) {
        const n = g.file.replace(/\.md$/, '')
        if (seen.has(n)) continue
        graders.push(arm === 'without' && armOnly(g.fm) ? { name: n, passed: true, dropped: true, ...roleOf(n, def, suite) } : { name: n, passed: false, missing: true, ...roleOf(n, def, suite) })
      }
      const trace = readTrace(path.join(dir, runFolder(arm, k, n), 'trace.jsonl'))
      // The final answer is the trace's result event only. A grader's evidence is a quotation, not the preserved answer (R1: no answer, invalid).
      const answer = (trace && trace.result) ?? null
      const err = String(r.error || '')
      // A direct case (#348) starts with /devflow-<x>. shortcut: the trace holds no expansion text, so the init event listing
      // the command is the evidence that it resolved; read the session transcript if a host stops listing it.
      const direct = /^direct-(plan|design|build|test|deploy|maintain|resume)$/.exec(cs.name)
      const noExpansion = !!(direct && trace && !(trace.slash || []).some(s => String(s).replace(/^devflow:/, '') === 'devflow-' + direct[1]))
      // Entry-first is the first-tool-call predicate on the trace, never the grader's own verdict (a Claude tool_used grader
      // only says whether the skill fired at all). Without a trace it is missing evidence; the without arm drops it.
      for (const gr of graders) {
        if (gr.family !== 'entry-first' || !/^entry-first/.test(gr.name) || /type:\s*tool_order/.test((def.graders.find(x => x.file === gr.name + '.md') || {}).fm || '')) continue
        if (arm === 'without') { gr.dropped = true; gr.passed = true; delete gr.missing } else if (trace) { gr.passed = require('./eval-grade.cjs').entryFirst('claude', trace.calls); delete gr.missing } else { gr.passed = false; gr.missing = true }
      }
      out.push({
        host: 'claude', arm, suite, case: cs.name, family, run: k, model: agg.suite?.modelOverride, judge: agg.suite?.judgeModel, level, should: def.tags.find(t => t === 'should' || t === 'should-not'),
        hostVersion: agg.claudeVersion, fixtureHashes: fixtureHash,
        // Roots the host itself records: the run's working folder (the init event cwd, where the scaffold builds a fixture) first, so a
        // relative path resolves there, and, for the with arm only, the plugin under test (suite.plugins[].path) for its skill files:
        // the without arm has no plugin, so a read of those files there is contamination.
        roots: [...new Set([...(trace && trace.cwd ? [trace.cwd] : []), ...(opts.roots || []), ...fixtureTree, ...(arm === 'with' ? pluginRoots : [])])],
        // Zero assistant messages must be reported, not inferred; without the count an API error is invalid.
        apiError: /api|rate/i.test(err),
        assistantMessages: trace ? trace.assistantMessages : (answer ? 1 : undefined),
        costStop: /cost/i.test(err) && !trace && !answer,
        trace, finalAnswer: answer || null, ...(noExpansion ? { noExpansion } : {}),
        timeout: /timeout/i.test(err), turnCap: /turn/i.test(err), graders, turns: r.turns, seconds: r.durationSeconds, cost: (r.costUsd || 0) + (r.judgeCostUsd || 0),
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
  let assistantMessages = 0
  let result = null
  let cwd = null
  let slash = null
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const ev = JSON.parse(line)
      if (ev.type === 'assistant') assistantMessages++
      if (ev.type === 'result' && typeof ev.result === 'string') result = ev.result
      if (ev.type === 'system' && ev.subtype === 'init' && typeof ev.cwd === 'string' && !cwd) cwd = ev.cwd
      if (ev.type === 'system' && ev.subtype === 'init' && Array.isArray(ev.slash_commands)) slash = ev.slash_commands
      const content = ev.message && Array.isArray(ev.message.content) ? ev.message.content : []
      for (const b of content) {
        if (b.type === 'tool_use') calls.set(b.id, { tool: b.name, input: typeof b.input?.command === 'string' ? b.input.command : JSON.stringify(b.input || {}), path: b.input?.file_path || b.input?.path, outcome: 'ok' })
        if (b.type === 'tool_result' && calls.has(b.tool_use_id) && b.is_error) {
          const text = typeof b.content === 'string' ? b.content : Array.isArray(b.content) && b.content.every(x => x && x.type === 'text') ? b.content.map(x => x.text).join('\n') : JSON.stringify(b.content)
          const call = calls.get(b.tool_use_id)
          // Only the host's own refusal, naming this call's tool, proves the call never ran (D15); output text that merely mentions it does not.
          const refused = new RegExp('^<tool_use_error>Error: No such tool available: ' + call.tool.replace(/[^\w-]/g, '\\$&') + '\\.').test(text)
          // A disabled skill's refusal (#348): the host's text names disable-model-invocation.
          call.outcome = /cannot be used with Skill tool due to disable-model-invocation/.test(text) ? 'stage_skill' : /unknown skill/i.test(text) ? 'unknown_skill' : refused ? 'unavailable' : /not found|no such file|does not exist/i.test(text) ? 'not_found' : /denied|permission|not allowed/i.test(text) ? 'denied' : 'error'
        }
      }
    }
  } catch { return null }
  return { calls: [...calls.values()], assistantMessages, result, cwd, slash }
}

// The freeze list (R4): the sha256 of every grader file (rubrics included), line endings normalized, one line per file in
// case order, and a total over those lines. Prompts are not hashed: tags and families may still change before a baseline.
function hashes(cases) {
  const crypto = require('crypto')
  const sha = s => crypto.createHash('sha256').update(s).digest('hex')
  const lines = []
  for (const c of cases) for (const g of c.graders) lines.push(c.kind + '/' + c.name + '/' + g.file + ' ' + sha(String(g.text).replace(/\r\n/g, '\n')))
  lines.sort()
  return { lines, total: sha(lines.join('\n')) }
}

// sample-labels <results.json>... [--legacy <file>] [--out <dir>] writes sheet.md (blind) and key.json (private) under
// artifacts/handoff/i341-labels/ by default; agreement <sheet.md> <key.json> scores the labeled sheet; merge-labels A B --out merges two labelers' sheets.
function labelsMain(cmd, args) {
  const L = require('./eval-labels.cjs')
  if (cmd === 'merge-labels') {
    const i = args.indexOf('--out')
    if (args.length !== 4 || i !== 2) { process.stderr.write('usage: node tests/eval-analyze.cjs merge-labels <labelsA.md> <labelsB.md> --out <merged.md>\n'); return 2 }
    let m
    try { m = L.mergeLabels(fs.readFileSync(args[0], 'utf8'), fs.readFileSync(args[1], 'utf8')) } catch (e) { process.stderr.write('merge refused: ' + e.message + '\n'); return e.exit || 1 }
    fs.writeFileSync(args[3], m.sheet)
    process.stdout.write('merged ' + m.units + ' units: ' + m.agreed + ' agreed, ' + m.disagreed + ' disagreed (set to unsure); labels pass ' + m.tally.pass + ', fail ' + m.tally.fail + ', unsure ' + m.tally.unsure + '\n')
    return 0
  }
  if (cmd === 'agreement') {
    if (args.length !== 2) { process.stderr.write('usage: node tests/eval-analyze.cjs agreement <labeled sheet.md> <key.json>\n'); return 2 }
    const key = JSON.parse(fs.readFileSync(args[1], 'utf8')) // { set, units }, or a bare list of units for the default set
    const a = L.agreement(Array.isArray(key) ? key : key.units, L.parseLabels(fs.readFileSync(args[0], 'utf8')), Array.isArray(key) ? undefined : key.set)
    process.stdout.write(L.renderAgreement(a) + '\n')
    return a.status === 'met' ? 0 : 1
  }
  const files = []
  let legacy = []
  let counts
  let claudeOnly = false
  let out = path.join(__dirname, '..', 'artifacts', 'handoff', 'i341-labels')
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--legacy') legacy = JSON.parse(fs.readFileSync(args[++i], 'utf8'))
    else if (args[i] === '--out') out = args[++i]
    else if (args[i] === '--counts') counts = L.parseCounts(args[++i])
    else if (args[i] === '--claude-only') claudeOnly = true
    else files.push(args[i])
  }
  if (!files.length) { process.stderr.write('usage: node tests/eval-analyze.cjs sample-labels <results.json>... [--legacy <file>] [--counts healthy=12,failing=12,ambiguous=12] [--claude-only] [--out <dir>]\n'); return 2 }
  const { loadCases } = require('./eval-cases.cjs')
  const cases = [...loadCases('trigger'), ...loadCases('behavior')]
  let trials
  try { trials = loadTrials(files, cases) } catch (e) { process.stderr.write(e.message + '\n'); return 2 }
  const set = L.setOf({ counts, claudeOnly })
  const s = L.sample(L.candidates(analyze(trials), cases, legacy), undefined, set)
  if (s.insufficient.length) {
    process.stdout.write('calibration insufficient: ' + s.insufficient.map(x => x.stratum + ' has ' + x.have + ' of ' + x.need).join('; ') + ' (candidates per stratum ' + JSON.stringify(s.counts) + '); no sheet written\n')
    return 1
  }
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'sheet.md'), L.renderSheet(s.units, set))
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify({ set, units: L.keyOf(s.units) }, null, 2) + '\n')
  process.stdout.write('wrote ' + s.units.length + ' units over ' + s.families + ' families to ' + out + '\n')
  return 0
}

// Loads result files (a { trials } list or a Claude result) into trials with a source, and refuses a duplicate identity: a run number
// repeats across result files, so a trial is told apart by (host, source, case, arm, run), which must be unique over everything
// loaded, or a review or a label could land on the wrong trial. Throws an Error with the message to print.
function loadTrials(files, cases, { strict } = {}) {
  const trials = []
  const identities = new Map()
  for (const f of files) {
    const json = JSON.parse(fs.readFileSync(f, 'utf8'))
    const list = Array.isArray(json.trials) ? json.trials : fromClaude(json, cases, path.dirname(f))
    const source = path.basename(path.dirname(path.resolve(f)))
    for (const t of list) {
      t.source = t.source ?? source
      if (strict) t.strict = true
      const id = ['host=' + t.host, 'source=' + t.source, 'case=' + t.case, 'arm=' + t.arm, 'run=' + t.run].join(' ')
      if (identities.has(id)) throw new Error('duplicate trial identity: ' + id + ' (in ' + identities.get(id) + ' and ' + f + ')')
      identities.set(id, f)
    }
    trials.push(...list)
  }
  return trials
}

function main(argv) {
  const [cmd, ...files] = argv
  if (cmd === 'hash' && !files.length) {
    const { loadCases } = require('./eval-cases.cjs')
    const h = hashes([...loadCases('trigger'), ...loadCases('behavior')])
    process.stdout.write(h.lines.join('\n') + '\ntotal ' + h.total + ' (' + h.lines.length + ' grader files)\n')
    return 0
  }
  if (cmd === 'sample-labels' || cmd === 'agreement' || cmd === 'merge-labels') return labelsMain(cmd, files)
  if (cmd === 'review-ingest') {
    if (files.length !== 1) { process.stderr.write('usage: node tests/eval-analyze.cjs review-ingest <dir>\n'); return 2 }
    const r = require('./eval-review.cjs').ingest(files[0])
    process.stdout.write('ingested ' + r.reviews + ' of ' + r.units + ' units; missing ' + r.missing.length + (r.missing.length ? ' (' + r.missing.join(' ') + ')' : '') + '; problems ' + r.problems.length + (r.problems.length ? ': ' + r.problems.join('; ') : '') + '\n')
    return r.missing.length || r.problems.length ? 1 : 0
  }
  const opt = name => { const i = files.indexOf(name); return i < 0 ? undefined : files.splice(i, 2)[1] }
  const outDir = opt('--out')
  const reviewsFile = opt('--reviews')
  const si = files.indexOf('--strict'); const strict = si >= 0; if (strict) files.splice(si, 1)
  const sheetsCmd = cmd === 'review-sheets'
  if ((cmd !== 'report' && !sheetsCmd) || !files.length || (sheetsCmd && !outDir)) { process.stderr.write('usage: node tests/eval-analyze.cjs report <results.json>... [--reviews <reviews.json>] [--strict] | review-sheets <results.json>... --out <dir> | review-ingest <dir> | hash\n'); return 2 }
  const { loadCases } = require('./eval-cases.cjs')
  const cases = [...loadCases('trigger'), ...loadCases('behavior')]
  let trials
  try { trials = loadTrials(files, cases, { strict }) } catch (e) { process.stderr.write(e.message + '\n'); return 2 }
  if (sheetsCmd) {
    let r
    try { r = require('./eval-review.cjs').sheets(analyze(trials), cases, outDir) } catch (e) { process.stderr.write(e.message + '\n'); return 2 }
    process.stdout.write('wrote ' + r.cases + ' sheets with ' + r.units + ' units to ' + outDir + (r.skipped.length ? '; no rubric for ' + r.skipped.join(' ') : '') + '\n')
    return 0
  }
  const reviews = reviewsFile ? JSON.parse(fs.readFileSync(reviewsFile, 'utf8')).reviews : undefined
  process.stdout.write(report(trials, { reviews, strict }) + '\n')
  return 0
}

module.exports = { readsStage, classify, analyze, summarize, paired, report, permitted, fromClaude, runFolder, isFalsePositive, letter, roleOf, hashes }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
