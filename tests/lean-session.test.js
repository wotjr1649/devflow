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
  // The warm-up absorbs each shell's and the dispatched node's cold start so the 15 s limit measures dispatch.
  for (const shell of shells) {
    const started = Date.now()
    const warm = spawnSync(shell, ['-NoProfile','-NonInteractive','-Command',commandWindows], {
      encoding:'utf8', input:JSON.stringify(fresh), windowsHide:true, timeout:60000,
      env:{...process.env, CLAUDE_PLUGIN_ROOT:root, NODE_OPTIONS:'', NODE_V8_COVERAGE:coverage}})
    assert.equal(warm.status,0,`shell=${path.basename(shell)} input=warm-up status=${warm.status} signal=${warm.signal} error=${warm.error?.code} elapsed=${Date.now() - started}ms stderr=${warm.stderr}`)
  }
  for (const shell of shells) for (const [dir,preload,kind] of [[root,'','root'], [root,'invalid','invalid NODE_OPTIONS'], [linked,'','junction'], [directory,'','directory']]) {
    const started = Date.now()
    const result = spawnSync(shell, ['-NoProfile','-NonInteractive','-Command',commandWindows], {
      encoding:'utf8', input:JSON.stringify(fresh), windowsHide:true, timeout:15000,
      env:{...process.env, CLAUDE_PLUGIN_ROOT:dir, NODE_OPTIONS:preload, NODE_V8_COVERAGE:coverage}})
    const elapsed = Date.now() - started
    assert.equal(result.status,0,`shell=${path.basename(shell)} input=${kind} status=${result.status} signal=${result.signal} error=${result.error?.code} elapsed=${elapsed}ms stderr=${result.stderr}`)
    assert.equal(result.stderr,'')
    assert.equal(result.stdout,preload || dir !== root ? '' : invoke(fresh))
    assert.equal(fs.existsSync(coverage),false)
  }
  const unsupported = spawnSync(commandWindows, {shell:process.env.ComSpec, windowsHide:true, timeout:10000,
    encoding:'utf8',input:JSON.stringify(fresh),env:{...process.env,CLAUDE_PLUGIN_ROOT:root}})
  assert.equal(unsupported.stdout,'')
})

const leanBody = () => fs.readFileSync(path.join(root, 'skills/devflow/references/lean.md'), 'utf8').trim()
const copies = (text, needle) => text.split(needle).length - 1
const contextOf = out => JSON.parse(out).hookSpecificOutput.additionalContext

test('duplicate dispatch is distinct from one response: the stateless handler answers each replay with its own body', () => {
  const first = invoke(fresh), second = invoke(fresh)
  // Negative control only: an artificial replay is not evidence that a host dispatched twice.
  assert.equal(first, second)
  for (const out of [first, second]) assert.equal(copies(contextOf(out), leanBody()), 1)
  assert.equal(copies(contextOf(first) + contextOf(second), leanBody()), 2)
  // Neither a repeated session nor a clear after startup is suppressed, and the handler has no write path.
  assert.equal(copies(contextOf(invoke({ ...fresh, source: 'clear' })), leanBody()), 1)
  assert.equal(copies(contextOf(invoke({ ...fresh, session_id: 'other' })), leanBody()), 1)
  const source = fs.readFileSync(path.join(root, 'hooks/lean.cjs'), 'utf8')
  assert.doesNotMatch(source, /writeFile|appendFile|createWriteStream|mkdir|rename|unlink|tmpdir|process\.env\.(?:HOME|TEMP|TMP)/)
})
test('child and ambiguous inputs stay silent on every source, compact included', () => {
  const markers = [{ agent_id: 'child' }, { agent_type: 'reviewer' }, { parent_session_id: 'p' }, { subagent_id: 's' },
    { agent_id: null }, { agent_type: '' }, { session_id: '' }, { session_id: '  ' }, { session_id: 7 },
    { hook_event_name: 'SubagentStart' }, { hook_event_name: 'sessionstart' }]
  for (const source of ['startup', 'clear', 'compact']) for (const marker of markers)
    assert.equal(invoke({ ...fresh, source, ...marker }), '', JSON.stringify({ source, marker }))
  for (const source of ['Startup', 'COMPACT', 'resume ', '', null, 7]) assert.equal(invoke({ ...fresh, source }), '')
  const { session_id, ...missing } = fresh
  assert.equal(invoke({ ...missing, source: 'compact' }), '')
})
test('a clean startup with ordinary host fields delivers one body, clear matches it and compact carries none', () => {
  const host = { cwd: 'C:/synthetic', transcript_path: 'synthetic', permission_mode: 'default', model: 'synthetic' }
  const startup = contextOf(invoke({ ...fresh, ...host }))
  assert.equal(startup, contextOf(invoke({ ...fresh, source: 'clear', ...host })))
  assert.equal(copies(startup, leanBody()), 1)
  assert.equal(copies(startup, 'Devflow lean.md loaded'), 1)
  const compact = contextOf(invoke({ ...fresh, source: 'compact', ...host }))
  assert.equal(copies(compact, leanBody()), 0)
  assert.doesNotMatch(compact, /Devflow lean\.md loaded/)
})
test('one bundled definition is declared; a second declaration is counted as a duplicate to hold', () => {
  const declared = (...configs) => configs.flatMap(config => Object.values(config.hooks || {}).flat())
    .flatMap(group => group.hooks).filter(hook => /lean\.cjs/.test(`${hook.command} ${hook.commandWindows}`)).length
  const bundled = require('../hooks/hooks.json')
  const manifests = ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json'].map(file => require(path.join(root, file)))
  assert.equal(declared(bundled, ...manifests), 1)
  // Control for the counter itself: a second registration layer must not read as a clean install.
  assert.equal(declared(bundled, bundled), 2)
  assert.equal(declared(bundled, { hooks: bundled.hooks }), 2)
})
