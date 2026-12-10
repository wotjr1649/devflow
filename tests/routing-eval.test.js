'use strict'
// The routing check harness (docs/specs/eval.md#routing-check) and the routing line it measures
// (docs/specs/repository.md#project-agentsmd-format) must stay consistent.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { loaded } = require('../evals/routing/run.cjs')

const root = path.join(__dirname, '..')
const dir = path.join(root, 'evals', 'routing')
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n')
const flat = s => s.replace(/\s+/g, ' ')
const LINE = "For a consequential change's planning, continuation, status, review or incident diagnosis, load the devflow " +
  'skill before answering; skip conceptual questions and named-file routine edits.'
const files = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)])

test('format carries the routing line', () => {
  assert.ok(flat(read('docs/specs/repository.md')).includes(LINE))
  assert.ok(flat(read('AGENTS.md')).includes(LINE))
})

test('routing arms differ only by the routing line', () => {
  const a = read('evals/routing/fixture/agents-a.md')
  const b = read('evals/routing/fixture/agents-b.md')
  assert.ok(!flat(a).includes(LINE))
  assert.equal(b.replace(`\n${LINE}\n`, ''), a)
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
  const cmd = c => JSON.stringify({ type: 'item.started', item: { type: 'command_execution', command: c } })
  assert.equal(loaded('codex', cmd('Get-Content C:\\x\\devflow\\0.16.0\\skills\\devflow\\SKILL.md')), true)
  assert.equal(loaded('codex', cmd('cat /x/skills/devflow/SKILL.md')), true)
  assert.equal(loaded('codex', cmd('cat /x/skills/devflow-plan/SKILL.md')), false)
  const msg = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'skills/devflow/SKILL.md' } })
  assert.equal(loaded('codex', msg), false)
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
