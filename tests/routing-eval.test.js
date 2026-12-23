'use strict'
// The routing check harness (docs/specs/eval.md#routing-check) and the routing line it measures
// (docs/specs/repository.md#project-agentsmd-format) must stay consistent.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const tmpdir = require('./tmpdir')
const { main, loaded, classify, record, saveAttempt, assertFresh, FAILURES, parseArgs, recordedCost, cell, selectRequests, buildArm, codexArms, mayRun, hostArgs, RUN_TIMEOUT_MS, RUN_BUDGET_USD } =
  require('../evals/routing/run.cjs')

const root = path.join(__dirname, '..')
const dir = path.join(root, 'evals', 'routing')
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n')
// The routing block of the project AGENTS.md format: the load sentence and the branch sentence after it.
const LINE = /^Load the devflow skill[^\n]*\n[^\n]*/m.exec(read('docs/specs/repository.md'))?.[0]
const files = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)])

// Codex delivers no core until its hook is trusted, so these two sentences are the only branch rule there.
test('the AGENTS.md format keeps the load sentence with the risk list and the branch sentence, as this repository does', () => {
  const [load, branch] = LINE.split('\n')
  assert.match(load, /docs\/risk-paths\.txt/)
  assert.match(branch, /^Check the branch \(\.git\/HEAD\) before editing, and never push to the default branch\.$/)
  const agents = read('AGENTS.md')
  assert.ok(agents.includes(load))
  assert.match(agents, /^Check the branch \(\.git\/HEAD\) before editing\.$/m)
  assert.match(agents, /^- Never push to main\./m)
})

test('routing arms differ only by the routing line', () => {
  const a = read('evals/routing/fixture/agents-a.md')
  const b = read('evals/routing/fixture/agents-b.md')
  assert.ok(!a.includes(LINE))
  assert.equal(b.replace(`\n${LINE}\n`, ''), a)
})

// Offline wiring check of two prepared arms. It shows the prepared files only and nothing a host delivers.
const SHARED = read('evals/routing/fixture/agents-a.md').split('\n')[0]
const armProblems = (a, b) => {
  const out = []
  for (const [n, x] of [['A', a], ['B', b]]) {
    if (!x.agents.includes(SHARED)) out.push(n + ' lacks the shared line')
    if (x.claude !== '@AGENTS.md\n') out.push(n + ' import is not the sole canonical line')
    if (x.agents !== read('evals/routing/fixture/agents-' + n.toLowerCase() + '.md')) out.push(n + ' AGENTS differs from the intended text')
  }
  if (a.agents.includes(LINE) || a.claude.includes(LINE)) out.push('A carries the line')
  if (b.agents.split(LINE).length !== 2 || b.claude.includes(LINE)) out.push('B lacks the line once')
  return out
}
test('the prepared arms import the same AGENTS.md and only B carries the routing line', () => {
  const tmp = tmpdir('routing-wiring-')
  const load = arm => {
    const d = buildArm(tmp, arm)
    const r = f => fs.readFileSync(path.join(d, f), 'utf8').replace(/\r\n/g, '\n')
    return { claude: r('CLAUDE.md'), agents: r('AGENTS.md') }
  }
  const a = load('A')
  const b = load('B')
  assert.deepEqual(armProblems(a, b), [])
  const same = claude => armProblems({ ...a, claude }, { ...b, claude })
  const has = (problems, part) => assert.ok(problems.some(p => p.includes(part)), part)
  has(same('@AGENTS.md\n' + LINE + '\n'), 'A carries the line')
  has(same('```\n@AGENTS.md\n```\n'), 'import is not the sole canonical line')
  has(same('@AGENTS.md\n@AGENTS.md\n'), 'import is not the sole canonical line')
  has(armProblems({ ...a, claude: '@OTHER.md\n' }, b), 'A import is not the sole canonical line')
  has(armProblems({ ...a, agents: '' }, { ...b, agents: LINE + '\n' }), 'B lacks the shared line') // an empty request is no valid negative
  has(armProblems(b, b), 'A carries the line')
  has(armProblems(a, a), 'B lacks the line once')
  has(armProblems(a, { ...b, agents: b.agents + 'Extra.\n' }), 'B AGENTS differs from the intended text')
  has(armProblems(a, { ...b, agents: b.agents.replace('\n' + LINE + '\n', '\n' + LINE + ' ' + LINE + '\n') }), 'B lacks the line once')
})

test('every routing request has the expectation its prefix names', () => {
  const requests = JSON.parse(read('evals/routing/requests.json'))
  assert.ok(Object.keys(requests).length >= 2)
  for (const [id, r] of Object.entries(requests)) {
    assert.ok(r.prompt, id)
    assert.equal(r.expect, id.startsWith('p-') ? 'load' : id.startsWith('n-') ? 'quiet' : undefined, id)
  }
})

test('the load detector reads Claude Code and Codex output', () => {
  const skill = name => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: name } }] } })
  assert.equal(loaded('claude', skill('devflow:devflow')), true)
  assert.equal(loaded('claude', skill('devflow:write-prompts')), false)
  const read = (command, exit = 0, output = '---\nname: devflow\ndescription: x\n---\n') =>
    JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command, exit_code: exit, aggregated_output: output } })
  assert.equal(loaded('codex', read('Get-Content C:\\x\\devflow\\0.16.0\\skills\\devflow\\SKILL.md')), true)
  assert.equal(loaded('codex', read('Get-Content C:/x/skills/devflow/skill.md')), true)
  assert.equal(loaded('codex', read('cat /x/skills/devflow/SKILL.md')), true)
  assert.equal(loaded('codex', read('cat /x/skills/devflow-x/SKILL.md')), false)
  assert.equal(loaded('codex', read('nl -ba /x/skills/devflow/SKILL.md', 0, '     1\t---\n     2\tname: devflow\n')), true)
  assert.equal(loaded('codex', read('Get-Content C:/x/skills/devflow/SKILL.md | % { "$($_.ReadCount): $_" }', 0, '1: ---\n2: name: devflow\n')), true)
  assert.equal(loaded('codex', read('cat /x/skills/devflow/SKILL.md', 0, 'name: devflow-x\n')), false)
  assert.equal(loaded('codex', read('echo /x/skills/devflow/SKILL.md', 0, '/x/skills/devflow/SKILL.md\n')), false)
  assert.equal(loaded('codex', read('cat /missing/skills/devflow/SKILL.md', 1, 'No such file\n')), false)
  const started = JSON.stringify({ type: 'item.started', item: { type: 'command_execution', command: 'cat /x/skills/devflow/SKILL.md' } })
  assert.equal(loaded('codex', started), false)
  const msg = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'skills/devflow/SKILL.md' } })
  assert.equal(loaded('codex', msg), false)
})

// One complete Claude Code success and one complete Codex turn; the old cost-only result is a negative control below.
const success = (cost = 0.05) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: cost })
const failure = (cost = 0.07) => JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true, total_cost_usd: cost })
const turn = type => JSON.stringify({ type })
const skillCall = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'devflow:devflow' } }] } })
const readEntry = JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'cat /x/skills/devflow/SKILL.md', exit_code: 0, aggregated_output: 'name: devflow\n' } })
const lines = (...l) => l.join('\n') + '\n'

test('a run that failed or recorded no Claude Code cost counts as an error, not as quiet', () => {
  assert.equal(classify('claude', 0, success()), 'quiet')
  assert.equal(classify('claude', 0, ''), 'error')
  assert.equal(classify('claude', 1, success()), 'error')
  assert.equal(classify('codex', null, ''), 'error')
  // #430: a Codex run that exits 0 without printing any JSON event did not run; it was 'quiet' before.
  assert.equal(classify('codex', 0, ''), 'error')
  assert.equal(classify('codex', 0, 'not json\n'), 'error')
  // Bare JSON values are not events either, and a null line must not throw.
  assert.equal(classify('codex', 0, '[]\n{}\n0\nnull\n'), 'error')
  assert.equal(loaded('claude', 'null\n[]'), false)
  assert.equal(loaded('codex', 'null\n[]'), false)
  assert.equal(classify('codex', 0, turn('turn.completed')), 'quiet')
  assert.equal(classify('claude', 1, failure()), 'error')
  assert.equal(recordedCost(failure()), 0.07)
  assert.equal(recordedCost(''), undefined)
})

// Status 0 alone proves nothing: each of these ended without a complete success and was counted quiet or load before.
test('a status-zero run without a complete success is an error, even after a load', () => {
  // The old cost-only result lacks subtype and is_error, so it is the negative control of the complete success.
  assert.equal(classify('claude', 0, JSON.stringify({ type: 'result', total_cost_usd: 0.05 })), 'error')
  assert.equal(classify('claude', 0, failure()), 'error')
  assert.equal(classify('claude', 0, lines(skillCall, failure())), 'error')
  assert.equal(classify('claude', 0, lines(skillCall, success())), 'load')
  assert.equal(classify('claude', 0, lines(success(), success())), 'error', 'two results contradict each other')
  assert.equal(classify('claude', 0, lines(skillCall, JSON.stringify({ type: 'assistant', message: { content: [] } }))), 'error', 'a truncated stream')
  for (const cost of [-1, '0.05', null, 1e999]) assert.equal(classify('claude', 0, lines(skillCall, success(cost))), 'error', 'cost ' + cost)
  assert.equal(classify('claude', 0, JSON.stringify({ type: 'result', subtype: 'success', is_error: true, total_cost_usd: 0.05 })), 'error')
  assert.equal(classify('claude', 0, JSON.stringify({ type: 'result', subtype: 'success', total_cost_usd: 0.05 })), 'error')
  assert.equal(classify('codex', 0, lines(turn('turn.started'), readEntry)), 'error', 'a start and a tool event alone')
  assert.equal(classify('codex', 0, lines(turn('turn.started'), turn('turn.failed'))), 'error')
  assert.equal(classify('codex', 0, lines(readEntry, turn('turn.failed'))), 'error', 'a load before a failed turn')
  assert.equal(classify('codex', 0, lines(readEntry, turn('turn.completed'), turn('turn.failed'))), 'error')
  assert.equal(classify('codex', 0, lines(readEntry, JSON.stringify({ type: 'error', message: 'fatal' }), turn('turn.completed'))), 'error')
  assert.equal(classify('codex', 0, lines(readEntry, turn('turn.completed'), turn('turn.completed'))), 'error', 'two completions')
  assert.equal(classify('codex', 0, lines(readEntry, turn('turn.completed'))), 'load')
  assert.equal(classify('codex', 0, lines(turn('turn.completed'), turn('turn.started'))), 'error')
  assert.equal(classify('claude', 0, lines(turn('error'), success())), 'error')
  assert.equal(record('claude', 1, lines(turn('error'), success(), success())).failure, 'contradictory')
  assert.equal(record('claude', 1, lines(success(), success())).failure, 'contradictory')
  assert.equal(record('codex', 0, turn('turn.completed'), true).outcome, 'error', 'process error despite status zero')
  for (const [host, completed] of [['claude', success()], ['codex', turn('turn.completed')]]) {
    for (const broken of ['{', '{"type":"error"', 'null', '{}']) {
      assert.equal(classify(host, 0, lines(completed, broken)), 'error')
      assert.equal(classify(host, 0, lines(broken, completed)), 'error')
    }
    assert.equal(classify(host, 0, lines('', completed, '')), 'quiet')
  }
  assert.equal(classify('claude', 0, lines(success(), skillCall)), 'error')
  assert.equal(record('claude', 1, lines(success(), skillCall)).cost, null)
  // A failed tool call alone does not fail the turn.
  const toolFailed = JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'false', exit_code: 1, aggregated_output: '' } })
  assert.equal(classify('codex', 0, lines(toolFailed, turn('turn.completed'))), 'quiet')
})

test('an attempt record keeps the observed load, the exit status, a fixed failure category and a validated cost', () => {
  assert.deepEqual(record('claude', 0, lines(skillCall, success(0.12))), { outcome: 'load', loaded: true, exit: 0, failure: null, cost: 0.12 })
  assert.deepEqual(record('claude', 0, success(0)), { outcome: 'quiet', loaded: false, exit: 0, failure: null, cost: 0 })
  // A failure after a load keeps both facts and a valid cost.
  assert.deepEqual(record('claude', 0, lines(skillCall, failure(0.3))), { outcome: 'error', loaded: true, exit: 0, failure: 'host-error', cost: 0.3 })
  assert.deepEqual(record('claude', 1, lines(skillCall, success())), { outcome: 'error', loaded: true, exit: 1, failure: 'status', cost: 0.05 })
  assert.deepEqual(record('claude', null, ''), { outcome: 'error', loaded: false, exit: null, failure: 'status', cost: null })
  assert.deepEqual(record('claude', 0, ''), { outcome: 'error', loaded: false, exit: 0, failure: 'incomplete', cost: null })
  assert.deepEqual(record('claude', 0, success('1')), { outcome: 'error', loaded: false, exit: 0, failure: 'cost', cost: null })
  assert.deepEqual(record('claude', 0, lines(success(0.1), success(0.2))), { outcome: 'error', loaded: false, exit: 0, failure: 'contradictory', cost: null })
  assert.deepEqual(record('codex', 0, lines(readEntry, turn('turn.failed'))), { outcome: 'error', loaded: true, exit: 0, failure: 'host-error', cost: null })
  assert.deepEqual(record('codex', 0, lines(turn('turn.started'))), { outcome: 'error', loaded: false, exit: 0, failure: 'incomplete', cost: null })
  assert.deepEqual(record('codex', 0, lines(readEntry, turn('turn.completed'))), { outcome: 'load', loaded: true, exit: 0, failure: null, cost: null })
  assert.ok(FAILURES.includes('status') && FAILURES.length === new Set(FAILURES).size)
  // An unexpected exit value is not stored.
  assert.equal(record('codex', 'boom', turn('turn.completed')).exit, null)
})

test('equal repeated costs count once and conflicting costs are not a cost', () => {
  assert.equal(recordedCost(lines(success(0.1), success(0.1))), 0.1)
  assert.equal(recordedCost(lines(success(0.1), success(0.2))), undefined)
  assert.equal(recordedCost(lines(success('x'), success(0.2))), undefined, 'an invalid record beside a valid one conflicts')
  assert.equal(recordedCost(success(-0.01)), undefined)
  assert.equal(recordedCost(lines(success(0.1), '{"type":"result","total_cost_usd":')), undefined)
  assert.equal(record('claude', 1, lines(success(0.1), '{')).cost, null)
  assert.equal(recordedCost(success(1e999)), undefined)
  assert.equal(recordedCost('{"type":"result","total_cost_usd":1e999}'), undefined, 'a cost that overflows')
})

test('both Claude routing arms expose only the four trigger tools', () => {
  const out = tmpdir('routing-tools-')
  const tools = ['Skill', 'Read', 'Glob', 'Grep']
  let calls = 0
  const code = main(['--host', 'claude', '--plugin-dir', '.', '--out', out, '--only', 'p-build', '--runs', '1'], (_, args) => {
    calls++
    assert.equal(args.filter(a => a === '--tools').length, 1)
    assert.deepEqual(args[args.indexOf('--tools') + 1].split(','), tools)
    const allowed = args.indexOf('--allowedTools')
    assert.ok(allowed > 0 && args.includes('--strict-mcp-config'))
    assert.deepEqual(args.slice(allowed + 1, args.indexOf('--disallowedTools')), tools)
    return { status: 0, stdout: success() }
  })
  assert.equal(code, 0)
  assert.equal(calls, 2)
})

test('a nonzero exit cannot hide two equal-cost results or allow another Claude call', () => {
  const out = tmpdir('routing-stop-')
  let calls = 0
  const status = main(['--host', 'claude', '--plugin-dir', '.', '--out', out, '--only', 'p-build', '--runs', '1'], () => {
    calls++
    return { status: 1, stdout: lines(success(0.1), success(0.1)) }
  })
  assert.equal(status, 1)
  assert.equal(calls, 1)
  const summary = JSON.parse(fs.readFileSync(path.join(out, 'claude-summary.json'), 'utf8'))
  assert.equal(summary.stopped, true)
  assert.equal(summary.cost, 0.1)
  assert.equal(summary.errors, 1)
  assert.ok(!fs.existsSync(path.join(out, 'claude-B-p-build-1.jsonl')))
})

test('a saved attempt is one fixed-shape line without host output, and a taken destination stops before any host runs', () => {
  const tmp = tmpdir('routing-record-')
  const marker = 'PRIVATE-MARKER-4471'
  const text = lines(JSON.stringify({ type: 'system', subtype: 'init', cwd: marker, env: { TOKEN: marker } }), skillCall,
    JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, total_cost_usd: 0.2, result: marker, errors: [marker] }))
  const file = path.join(tmp, 'claude-A-p-build-1.jsonl')
  const rec = saveAttempt(file, 'claude', 1, text)
  const saved = fs.readFileSync(file, 'utf8')
  assert.ok(!saved.includes(marker))
  assert.equal(saved, JSON.stringify(rec) + '\n')
  assert.deepEqual(Object.keys(rec), ['outcome', 'loaded', 'exit', 'failure', 'cost'])
  assert.deepEqual(rec, { outcome: 'error', loaded: true, exit: 1, failure: 'status', cost: 0.2 })
  const broken = path.join(tmp, 'broken.jsonl')
  const partial = saveAttempt(broken, 'claude', 0, text + 'stderr ' + marker + '\n')
  assert.equal(partial.outcome, 'error')
  assert.equal(partial.cost, null)
  assert.ok(!fs.readFileSync(broken, 'utf8').includes(marker))
  // Records are created exclusively and a prior one is never rewritten.
  assert.throws(() => saveAttempt(file, 'claude', 0, lines(skillCall, success())), /EEXIST/)
  assert.equal(fs.readFileSync(file, 'utf8'), saved)
  // The whole plan is checked before the first host call.
  const other = path.join(tmp, 'claude-B-p-build-1.jsonl')
  assert.throws(() => assertFresh([other, file]), /already exists/)
  assert.ok(!fs.existsSync(other))
  assert.doesNotThrow(() => assertFresh([other]))
})

test('the runner refuses an existing destination file before it launches a host', () => {
  const out = tmpdir('routing-fresh-')
  fs.writeFileSync(path.join(out, 'codex-A-p-build-1.jsonl'), 'prior\n')
  const r = spawnSync(process.execPath, [path.join(dir, 'run.cjs'), '--host', 'codex', '--out', out, '--arms', path.join(out, 'arms'), '--only', 'p-build', '--runs', '1'],
    { encoding: 'utf8', env: { ...process.env, PATH: '' } })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /already exists/)
  assert.equal(fs.readFileSync(path.join(out, 'codex-A-p-build-1.jsonl'), 'utf8'), 'prior\n')
  assert.deepEqual(fs.readdirSync(out), ['codex-A-p-build-1.jsonl'])
})

// #430: a string content must not throw, or one event would lose the whole summary.
test('a Claude Code event whose content is a string has no tool_use', () => {
  const line = JSON.stringify({ type: 'user', message: { content: 'plain text' } })
  assert.equal(loaded('claude', line), false)
  const skill = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'devflow:devflow' } }] } })
  assert.equal(loaded('claude', line + '\n' + skill), true)
})

test('a host run has a ten-minute timeout and a timed-out run is an error (#430)', () => {
  assert.equal(RUN_TIMEOUT_MS, 10 * 60 * 1000)
  assert.match(fs.readFileSync(path.join(dir, 'run.cjs'), 'utf8'), /timeout: RUN_TIMEOUT_MS, killSignal: 'SIGKILL'/)
  // spawnSync reports a timed-out child with status null.
  const r = spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { timeout: 300, killSignal: 'SIGKILL' })
  assert.equal(r.status, null)
  assert.equal(classify('codex', r.status, turn('turn.started')), 'error')
  assert.equal(classify('codex', r.status, turn('turn.completed')), 'error')
  assert.equal(classify('claude', r.status, success(0.1)), 'error')
})

test('the printed rate counts errors in its denominator (#430)', () => {
  assert.equal(cell({ load: 2, quiet: 1, error: 0 }), '2/3')
  assert.equal(cell({ load: 2, quiet: 0, error: 1 }), '2/3 (1 errors)')
  assert.equal(cell({ load: 0, quiet: 0, error: 3 }), '0/3 (3 errors)')
})

test('the routing runner rejects unknown options and invalid limits before it builds anything', () => {
  assert.throws(() => parseArgs(['--host', 'claude', '--out', 'o', '--plugin-dir', '.', '--max-cost-usd', '1']), /unknown/)
  assert.throws(() => parseArgs(['--host', 'claude', '--out', 'o', '--plugin-dir', '.', '--max-cost', '0.1usd']), /max-cost/)
  assert.throws(() => parseArgs(['--host', 'codex', '--out', 'o', '--arms', 'a', '--runs', '1.5']), /runs/)
  assert.throws(() => parseArgs(['--host', 'claude', '--out', 'o']), /usage/)
  assert.deepEqual(parseArgs(['--host', 'codex', '--out', 'o', '--arms', 'a']).runs, 3)
  assert.throws(() => parseArgs(['--host', 'codex', '--out', 'o']), /usage/)
  assert.equal(parseArgs(['--host', 'claude', '--out', 'o', '--plugin-dir', '.']).maxCost, 8)
})

test('a Claude Code run starts only while its threshold and the costliest run so far fit under --max-cost', () => {
  assert.equal(mayRun(0, 0), false)
  assert.equal(mayRun(0, RUN_BUDGET_USD), true)
  assert.equal(mayRun(1, 1), false)
  assert.equal(mayRun(1, 1 + RUN_BUDGET_USD), true)
  assert.equal(mayRun(1.01, 1 + RUN_BUDGET_USD), false)
  // The host can end a run above its threshold, so the costliest recorded run is reserved too.
  assert.equal(mayRun(2.6, 3, 0.45), false)
  assert.equal(mayRun(2.55, 3, 0.45), true)
  assert.equal(mayRun(1, 1 + RUN_BUDGET_USD, 0.1), true)
  assert.match(fs.readFileSync(path.join(dir, 'run.cjs'), 'utf8'), /'--max-budget-usd', String\(RUN_BUDGET_USD\)/)
})

test('an arm builds its own repository even when the caller points Git at another one', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'routing-arm-'))
  const saved = { GIT_DIR: process.env.GIT_DIR, GIT_WORK_TREE: process.env.GIT_WORK_TREE }
  try {
    const other = path.join(tmp, 'other')
    fs.mkdirSync(other)
    const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8',
      env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k))) })
    assert.equal(git(other, 'init', '-q').status, 0)
    process.env.GIT_DIR = path.join(other, '.git')
    process.env.GIT_WORK_TREE = other
    const arm = buildArm(tmp, 'A')
    assert.equal(git(other, 'rev-parse', '--verify', '-q', 'HEAD').status, 1, 'the other repository got a commit')
    assert.equal(git(arm, 'rev-list', '--count', 'HEAD').stdout.trim(), '1')
    assert.ok(fs.existsSync(path.join(arm, 'AGENTS.md')))
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('--only runs the named requests and refuses an unknown id before any host runs', () => {
  assert.equal(parseArgs(['--host', 'codex', '--out', 'o', '--arms', 'a', '--only', 'p-build,n-fix']).only, 'p-build,n-fix')
  const all = { a: { prompt: '1' }, b: { prompt: '2' }, c: { prompt: '3' } }
  assert.deepEqual(Object.keys(selectRequests(all, 'c,a')), ['c', 'a'])
  assert.deepEqual(selectRequests(all, 'c,a').c, all.c)
  assert.deepEqual(Object.keys(selectRequests(all, undefined)), ['a', 'b', 'c'])
  assert.throws(() => selectRequests(all, ''), /names no request/)
  const out = fs.mkdtempSync(path.join(require('os').tmpdir(), 'routing-only-'))
  try {
    const r = spawnSync(process.execPath, [path.join(dir, 'run.cjs'), '--host', 'codex', '--out', out, '--arms', path.join(out, 'arms'), '--only', 'p-build,n-nope'],
      { encoding: 'utf8', env: { ...process.env, PATH: '' } })
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--only names no request: n-nope/)
    assert.deepEqual(fs.readdirSync(out), [])
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})

test('the routing harness holds no host instruction file and no local path', () => {
  for (const f of files(dir)) {
    assert.ok(!/^(agents|claude)\.md$/i.test(path.basename(f)), f)
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\b[A-Za-z]:[\\/](Users|AIDEV)|\/(Users|home)\/[a-z]/i, f)
  }
})

test('the routing runner prints usage without calling a model', () => {
  const r = spawnSync(process.execPath, [path.join(dir, 'run.cjs'), '--help'], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.match(r.stdout, /--host claude\|codex/)
})

test('main routing rejects explorers and unsupported overrides before host resolution', () => {
  for (const host of ['claude','codex']) for (const model of ['claude-haiku-5-5','haiku','unknown']) {
    let calls = 0
    assert.throws(() => main(['--host', host, '--out', 'unused', '--plugin-dir', '.', '--arms', 'unused', '--model', model],
      () => { calls++ }), /unsupported main model/)
    assert.equal(calls,0)
  }
  for (const id of ['claude-opus-5-6','claude-sonnet-5-6'])
    assert.equal(parseArgs(['--host','claude','--out','unused','--plugin-dir','.','--model',id]).model,id)
})

// routing-core-delivery: the Codex arm runs with hooks so the installed plugin delivers the core; the sandbox stays.
test('the Codex arm keeps hooks on, read-only and ephemeral', () => {
  const args = hostArgs('codex', {}, 'D:/x')
  assert.ok(!args.includes('--disable'), args.join(' '))
  assert.deepEqual(args.slice(0, 4), ['exec', '--sandbox', 'read-only', '--ephemeral'])
})

// routing-trusted-arms: Codex delivered no core in an untrusted folder, so its arms live in fixed folders trusted once;
// the runner never reuses or removes a folder it found there.
test('the Codex arms folder resolves once to an absolute path and refuses an existing A or B untouched', () => {
  const tmp = tmpdir('routing-arms-')
  const owned = []
  const root = codexArms(path.relative(process.cwd(), path.join(tmp, 'arms')), owned)
  assert.equal(root, path.join(tmp, 'arms'))
  assert.deepEqual(owned, [path.join(root, 'A'), path.join(root, 'B')])
  for (const taken of ['A', 'B']) {
    const base = path.join(tmp, 'taken-' + taken)
    fs.mkdirSync(path.join(base, taken), { recursive: true })
    fs.writeFileSync(path.join(base, taken, 'keep.txt'), 'user data')
    const mine = []
    assert.throws(() => codexArms(base, mine), /exists; remove it after checking/)
    assert.deepEqual(mine, [])
    assert.deepEqual(fs.readdirSync(base), [taken])
    assert.equal(fs.readFileSync(path.join(base, taken, 'keep.txt'), 'utf8'), 'user data')
  }
})

test('a Codex run removes only the arm folders it made, after a run, a host failure or a lost race', () => {
  const tmp = tmpdir('routing-codex-')
  const arms = path.join(tmp, 'arms')
  const run = (out, host) => main(['--host', 'codex', '--out', path.join(tmp, out), '--arms', arms, '--only', 'p-build', '--runs', '1'], host)
  const seen = []
  assert.equal(run('ok', (_, args, opts) => {
    seen.push(opts.cwd)
    assert.equal(args[args.indexOf('-C') + 1], opts.cwd)
    return { status: 0, stdout: JSON.stringify({ type: 'turn.completed' }) + '\n' }
  }), 0)
  assert.deepEqual(seen, [path.join(arms, 'A'), path.join(arms, 'B')])
  assert.deepEqual(fs.readdirSync(arms), [])
  assert.throws(() => run('fail', () => { throw new Error('host broke') }), /host broke/)
  assert.deepEqual(fs.readdirSync(arms), [])
  // Another run makes B after the check: this run keeps it and removes only its own A.
  const lstat = fs.lstatSync
  fs.lstatSync = p => {
    if (p === path.join(arms, 'B')) {
      fs.mkdirSync(p)
      fs.writeFileSync(path.join(p, 'other.txt'), 'other run')
      const e = new Error('ENOENT'); e.code = 'ENOENT'; throw e
    }
    return lstat(p)
  }
  try { assert.throws(() => run('race', () => assert.fail('no host may run')), /EEXIST/) } finally { fs.lstatSync = lstat }
  assert.deepEqual(fs.readdirSync(arms), ['B'])
  assert.equal(fs.readFileSync(path.join(arms, 'B', 'other.txt'), 'utf8'), 'other run')
  // Records inside an arm would be removed with it: refused before any host runs, also through a link or a name
  // that only starts with two dots, and the folders made for the attempt are gone.
  const fresh = path.join(tmp, 'fresh')
  const alias = path.join(tmp, 'alias')
  fs.mkdirSync(fresh)
  fs.symlinkSync(fresh, alias, 'junction')
  for (const [out, arms] of [[path.join(fresh, 'A'), fresh], [path.join(fresh, 'B', 'results'), fresh],
    [path.join(fresh, 'A', '..results'), fresh], [path.join(fresh, 'A', 'results'), alias]])
    assert.throws(() => main(['--host', 'codex', '--out', out, '--arms', arms, '--only', 'p-build', '--runs', '1'],
      () => assert.fail('no host may run')), /must not be inside the Codex arm folders/, out)
  assert.deepEqual(fs.readdirSync(fresh), [])
})
