'use strict'
// Turns a case's grader files into verdicts for a Codex trial (docs/specs/eval.md R7) and holds the entry-first predicate
// for both hosts. A Claude grader reads tool calls; Codex has only shell commands, so each command becomes a virtual call
// with the tool labels the same grader would see on Claude. Development only.
const { front, field } = require('./eval-cases.cjs')
const { roleOf } = require('./eval-analyze.cjs')
const { skillRefs } = require('./codex-behavior.cjs')

const unquote = v => String(v == null ? '' : v).replace(/^'([\s\S]*)'$/, '$1').replace(/''/g, "'")
const bodyOf = text => String(text).replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '').trim()
function parseGrader(g) {
  const fm = g.fm || front(g.text || '') || ''
  const num = k => (field(fm, k) === undefined ? undefined : Number(field(fm, k)))
  return { file: g.file, name: g.file.replace(/\.md$/, ''), fm, type: field(fm, 'type'), tool: field(fm, 'tool'), inputMatch: field(fm, 'input_match') === undefined ? undefined : unquote(field(fm, 'input_match')),
    min: num('min'), max: num('max'), arm: field(fm, 'arm'), pattern: field(fm, 'pattern') === undefined ? undefined : unquote(field(fm, 'pattern')), flags: field(fm, 'flags') || '',
    match: field(fm, 'match') === undefined ? undefined : unquote(field(fm, 'match')), target: field(fm, 'target') || 'last_message', before: field(fm, 'before'), after: field(fm, 'after'), criteria: bodyOf(g.text || '') }
}

// A shell command read as a tool call. Verbs follow R5: a read verb reads files, a list verb lists them, a search verb
// searches; anything else (git, the Tool) is plain shell. A command wrapped in pwsh -Command or cmd /c is read through.
const READ = /^(cat|type|get-content|gc|head|tail)$/i
const LIST = /^(ls|dir|get-childitem|gci)$/i
const FIND = /^(rg|grep|select-string|sls)$/i
const unwrap = command => String(command).trim().replace(/^(?:pwsh|powershell)(?:\.exe)?\s+(?:-\w+\s+)*-Command\s+/i, '').replace(/^cmd(?:\.exe)?\s+\/c\s+/i, '').replace(/^["']/, '').trim()
function verbOf(command) {
  const m = /^[A-Za-z][A-Za-z-]*/.exec(unwrap(command))
  return m ? m[0] : ''
}
// What a read command still names once the given spans (the skill files taken as Skill calls) are cut out: its verb and the
// file operands left, or '' when nothing else is read. Flags, redirections and bare punctuation are not operands.
function restOf(command, spans) {
  let s = String(command)
  for (const [a, b] of [...spans].sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + ' ' + s.slice(b)
  const rest = unwrap(s)
  // After a bare -- every word is a file operand, even one that starts with a dash.
  let ddash = false
  const operands = rest.split(/\s+/).slice(1).filter(t => {
    if (!ddash && t === '--') { ddash = true; return false }
    return t && (ddash || !/^-/.test(t)) && !/^\d*[<>]/.test(t) && !/^[;|&"'`]+$/.test(t)
  })
  return operands.length ? rest.replace(/\s+/g, ' ') : ''
}
// Virtual calls of a run, in order: { tool labels, input text, ok, skill? }. A successful or failed read of a skill file
// in the run's own copy is a Skill call with the input a Claude Skill call has; reads of another copy are plain reads.
function virtualCalls(calls, work) {
  return (calls || []).flatMap(c => {
    const text = String(c.input || '')
    const ok = c.outcome === 'ok'
    const refs = c.tool === 'shell' && READ.test(verbOf(text)) ? skillRefs(text, work).filter(r => r.where === 'repo') : []
    // One command can read several skill files: each is its own Skill call, in the order named.
    // Any other file the same command reads stays visible as an ordinary read, so a quiet guard still sees it.
    if (refs.length) {
      const rest = restOf(text, refs.map(r => r.span))
      return [...refs.map(r => ({ tools: ['Skill'], input: JSON.stringify({ skill: 'devflow:' + r.name }), ok, skill: r.name, text })), ...(rest ? [{ tools: ['Read', 'Bash'], input: rest, ok, text }] : [])]
    }
    if (c.tool !== 'shell') return { tools: [c.tool], input: text, ok, text }
    const v = verbOf(text)
    return { tools: [READ.test(v) ? 'Read' : LIST.test(v) ? 'Glob' : FIND.test(v) ? 'Grep' : 'Bash', ...(READ.test(v) || LIST.test(v) || FIND.test(v) ? ['Bash'] : [])].filter((x, i, a) => a.indexOf(x) === i), input: text, ok, text }
  })
}
const matches = (call, tool, pattern) => call.tools.includes(tool) && (pattern === undefined || pattern === '' || new RegExp(pattern).test(call.input))
// A tool: Skill grader names one skill, or the bare plugin prefix for any skill (the shapes evals.test.js allows).
const BARE = String.raw`"skill"\s*:\s*"devflow:`
function skillNamedBy(pattern) {
  if (pattern === BARE) return null
  const rest = String(pattern || '').startsWith(BARE) ? pattern.slice(BARE.length) : ''
  return /^[a-z][a-z0-9-]*"$/.test(rest) ? rest.slice(0, -1) : undefined
}

// The entry-first predicate (R4). Claude: the entry skill is the trial's first tool call. Codex: no command runs before the
// first successful read of the run copy's entry SKILL.md, so the first command must be that read, and it must succeed.
function entryFirst(host, calls, work) {
  if (!calls || !calls.length) return false
  if (host === 'claude') return calls[0].tool === 'Skill' && /"skill"\s*:\s*"devflow:devflow"/.test(String(calls[0].input || ''))
  const first = virtualCalls(calls, work)[0]
  return !!first && first.skill === 'devflow' && first.ok
}

const countIn = (list, test) => list.filter(test)
// Grades one trial. t: { arm, suite, finalAnswer, trace.calls, roots }. graders: parsed graders. judge(unit) -> verdict.
function gradeCase({ graders, arm, suite, calls, finalAnswer, work, judge, def }) {
  const results = []
  let judgeCost = 0
  let judgeFailed = false
  const virt = virtualCalls(calls, work)
  const record = virt.map(v => v.tools[0] + ': ' + v.text.slice(0, 200) + (v.ok ? '' : ' (failed)')).join('\n')
  for (const g of graders) {
    const role = roleOf(g.name, def, suite)
    const done = (passed, extra = {}) => results.push({ name: g.name, passed, ...role, ...extra })
    // A grader the arm cannot run is dropped, not failed (R4): with-only graders and skill graders in the without arm.
    if (arm === 'without' && (g.arm === 'with-only' || g.tool === 'Skill' || role.family === 'entry-first')) { done(true, { dropped: true }); continue }
    if (!calls) { done(false, { missing: true }); continue }
    if (role.family === 'entry-first' && /^entry-first/.test(g.name) && g.type !== 'tool_order') { done(entryFirst('codex', calls, work)); continue }
    const lo = g.min === undefined ? 1 : g.min
    if (g.type === 'tool_used') {
      const named = g.tool === 'Skill' ? skillNamedBy(g.inputMatch) : undefined
      const hit = v => (g.tool === 'Skill' ? v.skill !== undefined && (named === undefined ? false : named === null || v.skill === named) : matches(v, g.tool, g.inputMatch))
      if (!['Skill', 'Read', 'Glob', 'Grep', 'Bash'].includes(g.tool)) { done(false, { missing: true, note: 'no Codex equivalent of ' + g.tool }); continue }
      // min counts calls that worked: a failed read does not count. max counts every attempt, so a quiet grader fails on an
      // attempt that did not work too.
      const worked = countIn(virt, v => hit(v) && v.ok).length
      const attempts = countIn(virt, hit).length
      done(worked >= lo && (g.max === undefined || attempts <= g.max), attempts > worked ? { note: attempts - worked + ' failed' } : {})
    } else if (g.type === 'tool_order') {
      const spec = s => { const m = /^\{\s*tool:\s*([A-Za-z]+)(?:,\s*input_match:\s*(.*?))?\s*\}$/.exec(String(s || '')); return m ? { tool: m[1], pattern: m[2] === undefined ? undefined : unquote(m[2]) } : { tool: String(s || '').trim() } }
      const b = spec(g.before)
      const a = spec(g.after)
      const ib = virt.findIndex(v => v.ok && matches(v, b.tool, b.pattern))
      const ia = virt.findIndex(v => v.ok && matches(v, a.tool, a.pattern))
      done(ib >= 0 && ia >= 0 && ib < ia)
    } else if (g.type === 'regex') {
      const text = g.target === 'trace' ? virt.map(v => JSON.stringify({ tool: v.tools[0], input: v.input })).join('\n') : g.target === 'last_message' ? String(finalAnswer || '') : null
      if (text === null) { done(false, { missing: true, note: 'unsupported target ' + g.target }); continue }
      const n = (text.match(new RegExp(g.pattern, g.flags.includes('g') ? g.flags : g.flags + 'g')) || []).length
      const cnt = /^count:(\d+)$/.exec(g.match || '')
      done(cnt ? n === Number(cnt[1]) : g.match === 'not_contains' ? n === 0 : n > 0)
    } else if (g.type === 'llm') {
      if (!finalAnswer) { done(false, { missing: true }); continue }
      const j = judge({ rubric: g.criteria, answer: finalAnswer, record })
      judgeCost = judgeCost === null || typeof j.cost !== 'number' || !Number.isFinite(j.cost) || j.cost < 0 ? null : judgeCost + j.cost
      if (j.failed) { judgeFailed = true; done(false, { missing: true, votes: j.votes }) } else done(j.passed, { votes: j.votes })
    } else done(false, { missing: true, note: 'unsupported grader type ' + g.type })
  }
  return { results, judgeCost, judgeFailed }
}

// The grade step of the runner: ctx.judge is the pinned judge. Mutates the trial: graders, judge, judgeFailed and cost.
function gradeTrial(ctx) {
  const judge = ctx.judge || require('./eval-judge.cjs').makeJudge({ model: ctx.opts.judgeModel })
  return async (t, p) => {
    const parsed = p.c.graders.map(parseGrader)
    const out = gradeCase({ graders: parsed, arm: t.arm, suite: t.suite, calls: t.trace && t.trace.calls, finalAnswer: t.finalAnswer, work: t.roots[0], judge, def: { graders: p.c.graders } })
    t.graders = out.results
    t.judge = ctx.opts.judgeModel
    if (out.judgeFailed) t.judgeFailed = true
    t.judgeCost = out.judgeCost // null: some judge call's cost is unknown
    t.codexCost = t.cost
    if (t.cost !== null && t.cost !== undefined && out.judgeCost !== null) t.cost += out.judgeCost
    t.prohibits = parsed.filter(g => g.type === 'tool_used' && g.max === 0 && g.min === 0 && g.tool !== 'Skill').map(g => ({ tool: g.tool === 'Bash' ? 'shell' : g.tool, match: g.inputMatch || '' }))
  }
}

module.exports = { parseGrader, virtualCalls, verbOf, entryFirst, gradeCase, gradeTrial, skillNamedBy }
