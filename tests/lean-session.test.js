'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const fresh = { hook_event_name: 'SessionStart', source: 'startup', session_id: 'synthetic' }
function invoke(input) {
  const result = spawnSync(process.execPath, [path.join(root, 'hooks/lean.cjs')], {
    encoding: 'utf8', input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { CLAUDE_PLUGIN_ROOT: root, SystemRoot: process.env.SystemRoot }, timeout: 10000
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return result.stdout
}
test('only a fresh root gets one lean body and compaction gets recovery without activation', () => {
  const body = fs.readFileSync(path.join(root, 'skills/devflow/references/lean.md'), 'utf8').trim()
  for (const source of ['startup', 'clear', 'compact']) {
    const out = JSON.parse(invoke({ ...fresh, source, prompt: 'untrusted example' }))
    const text = out.hookSpecificOutput.additionalContext
    assert.deepEqual(out, { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } })
    assert.equal(text.split(body).length - 1, source === 'compact' ? 0 : 1)
    assert.doesNotMatch(text, /untrusted example/)
    if (source === 'compact') {
      assert.match(text, /confirmed on/)
      assert.match(text, /off or unknown/i)
      assert.doesNotMatch(text, /default on/)
    } else assert.match(text, /devflow lean on\/off/)
  }
})
test('missing evidence, child, resume, fork, invalid events and oversized input are silent', () => {
  for (const change of [{source:'resume'}, {source:'fork'}, {source:'other'}, {agent_type:'reviewer'},
    {agent_id:'child'}, {session_id:''}, {hook_event_name:'SubagentStart'}, {parent_session_id:'p'}])
    assert.equal(invoke({...fresh,...change}), '')
  for (const input of ['{', 'null', JSON.stringify({...fresh, prompt:'x'.repeat(65536)})])
    assert.equal(invoke(input), '')
})
test('both manifests resolve one explicit registration and no implicit duplicate', () => {
  assert.equal(fs.existsSync(path.join(root,'hooks/hooks.json')),false)
  const config = require('../hooks/lean.json')
  assert.deepEqual(Object.keys(config.hooks),['SessionStart'])
  const groups = config.hooks.SessionStart
  assert.equal(groups.length,1)
  assert.equal(groups[0].matcher, '^(startup|clear|compact)$')
  assert.equal(groups[0].hooks.length,1)
  assert.equal(groups[0].hooks[0].type,'command')
  assert.match(groups[0].hooks[0].command,/CLAUDE_PLUGIN_ROOT.*lean\.cjs/)
})
