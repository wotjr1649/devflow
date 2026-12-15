'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const fresh = { hook_event_name: 'SessionStart', source: 'startup', session_id: 'synthetic' }
function invoke(input, pluginRoot = root) {
  const result = spawnSync(process.execPath, [path.join(root, 'hooks/lean.cjs')], {
    encoding: 'utf8', input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { CLAUDE_PLUGIN_ROOT: pluginRoot, SystemRoot: process.env.SystemRoot }, timeout: 10000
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
    } else {
      assert.match(text, /devflow lean on\/off/)
      assert.match(text, /lean\.md loaded/i)
    }
  }
})
test('missing evidence, child, resume, fork, invalid events and oversized input are silent', () => {
  for (const change of [{source:'resume'}, {source:'fork'}, {source:'other'}, {agent_type:'reviewer'},
    {agent_id:'child'}, {session_id:''}, {hook_event_name:'SubagentStart'}, {parent_session_id:'p'}])
    assert.equal(invoke({...fresh,...change}), '')
  for (const input of ['{', 'null', JSON.stringify({...fresh, prompt:'x'.repeat(65536)})])
    assert.equal(invoke(input), '')
})
test('a missing, relative or different host root never supplies advice', () => {
  for (const value of ['', '.', path.dirname(root)]) assert.equal(invoke(fresh, value), '')
})
test('both hosts discover one Windows launcher with no project or profile lookup', () => {
  const config = require('../hooks/hooks.json')
  assert.deepEqual(Object.keys(config.hooks),['SessionStart'])
  const [group] = config.hooks.SessionStart
  assert.equal(config.hooks.SessionStart.length,1)
  assert.equal(group.matcher,'^(startup|clear|compact)$')
  assert.equal(group.hooks.length,1)
  const [{type,command,commandWindows,timeout}] = group.hooks
  assert.equal(type,'command')
  assert.equal(timeout,10)
  const platform = 'case "$(/usr/bin/uname -s 2>/dev/null)" in MSYS*|MINGW*) exec /c/'
  assert.ok(command.startsWith(platform))
  // Git Bash and the Windows dispatcher need different quoting for the same launch policy.
  const bash = command.split(" -Command '")[1].split("' ;; esac")[0]
  assert.equal(bash.replaceAll('"', "''"), commandWindows.split(" -Command '")[1]?.slice(0,-1))
  for (const cmd of [command,commandWindows]) {
    assert.match(cmd, /Windows\/System32\/WindowsPowerShell\/v1\.0\/powershell\.exe'? -NoLogo -NoProfile -NonInteractive /)
    assert.match(cmd, /CLAUDE_PLUGIN_ROOT/)
    assert.match(cmd, /lean\.cjs/)
    assert.match(cmd, /NODE_OPTIONS/)
    assert.match(cmd, /C:\\Program Files\\nodejs\\node\.exe/)
    assert.match(cmd, /GetFullPath.*DriveType\]::Fixed.*GetAttributes.*ReparsePoint.*ProcessStartInfo/)
    assert.match(cmd, /EnvironmentVariables\.Clear\(/)
    assert.match(cmd, /WorkingDirectory=\[IO.Path\]::GetDirectoryName/)
    assert.doesNotMatch(cmd.replace(platform,''), /ExecutionPolicy|Bypass|node |\$\(/i)
  }
  if (process.platform !== 'win32') {
    for (const value of [root, 'C:/example']) {
      const probe = command.replace(/exec \/c\/Windows.* ;; esac/, 'exec /bin/echo unexpected ;; esac')
      assert.notEqual(probe, command)
      const result = spawnSync('/bin/sh', ['-c',probe], {env:{CLAUDE_PLUGIN_ROOT:value}, encoding:'utf8', timeout:5000})
      assert.equal(result.status,0)
      assert.equal(result.stdout + result.stderr,'')
    }
    return
  }
})

test('Windows dispatch drops inherited runtime state and refuses linked roots', t => {
  if (process.platform !== 'win32' || !fs.existsSync('C:/Program Files/nodejs/node.exe'))
    return t.skip('requires the supported Windows Node installation')
  const tmp = require('./tmpdir')('lean host ')
  const linked = path.join(tmp, 'linked')
  fs.symlinkSync(root, linked, 'junction')
  const directory = path.join(tmp, 'directory')
  fs.mkdirSync(path.join(directory, 'hooks', 'lean.cjs'), {recursive:true})
  const coverage = path.join(tmp, 'coverage')
  const {commandWindows} = require('../hooks/hooks.json').hooks.SessionStart[0].hooks[0]
  // Codex dispatches via PowerShell. Testing cmd.exe alone misses expansion in the outer shell.
  const shells = ['C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe']
  const pwsh = 'C:/Program Files/PowerShell/7/pwsh.exe'
  if (fs.existsSync(pwsh)) shells.push(pwsh)
  for (const shell of shells) for (const [dir,preload] of [[root,''], [root,'invalid'], [linked,''], [directory,'']]) {
    const result = spawnSync(shell, ['-NoProfile','-NonInteractive','-Command',commandWindows], {
      encoding:'utf8', input:JSON.stringify(fresh), windowsHide:true, timeout:15000,
      env:{...process.env, CLAUDE_PLUGIN_ROOT:dir, NODE_OPTIONS:preload, NODE_V8_COVERAGE:coverage}})
    assert.equal(result.status,0,result.stderr)
    assert.equal(result.stderr,'')
    assert.equal(result.stdout,preload || dir !== root ? '' : invoke(fresh))
    assert.equal(fs.existsSync(coverage),false)
  }
  const unsupported = spawnSync(commandWindows, {shell:process.env.ComSpec, windowsHide:true, timeout:10000,
    encoding:'utf8',input:JSON.stringify(fresh),env:{...process.env,CLAUDE_PLUGIN_ROOT:root}})
  assert.equal(unsupported.stdout,'')
})
