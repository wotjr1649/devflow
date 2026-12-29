'use strict'
// Core delivery (core-entry-split spec rule 2; always-on-core AC5-AC6): hooks/core.json is generated from skills/devflow/core.md, and one hook
// command prints it byte for byte through every supported shell or prints nothing.
const test = require('node:test')
const { describe } = test
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')
const { spawn, spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')

const root = path.resolve(__dirname, '..')
const win = process.platform === 'win32'
const sha = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex')
const coreText = () => fs.readFileSync(path.join(root, 'skills/devflow/core.md'), 'utf8')
const deliveryFile = () => fs.readFileSync(path.join(root, 'hooks/core.json'), 'utf8')
const { render } = require('../scripts/build-core-hook.cjs')

test('core.json matches the generator: header names the body hash, ASCII, no trailing newline (AC1)', () => {
  const text = coreText()
  const delivered = deliveryFile()
  assert.equal(delivered, render(text), 'run node scripts/build-core-hook.cjs')
  const body = text.trim()
  const out = JSON.parse(delivered)
  assert.deepEqual(out, { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: out.hookSpecificOutput.additionalContext } })
  assert.equal(out.hookSpecificOutput.additionalContext, 'devflow core ' + sha(body).slice(0, 8) + '\n' + body)
  assert.deepEqual(delivered.match(/[^\x20-\x7e]/g) ?? [], [])
  assert.equal(delivered, JSON.stringify(out))
  assert.ok(!delivered.endsWith('\n'))
})

test('the generator rejects CR, non-ASCII and empty text, and one body byte changes the hash', () => {
  const good = '# x\n\nBody line.\n'
  assert.doesNotThrow(() => render(good))
  for (const bad of [good.replace(/\n/g, '\r\n'), good.replace('Body', 'B\u00f6dy'), '', '\n\n'])
    assert.throws(() => render(bad), JSON.stringify(bad))
  const header = text => JSON.parse(render(text)).hookSpecificOutput.additionalContext.split('\n')[0]
  assert.notEqual(header(good), header(good.replace('Body', 'Bady')))
})

const config = require('../hooks/hooks.json')
const group = config.hooks.SessionStart[0]
const { type, command, commandWindows, timeout } = group.hooks[0]
const PWSH = 'C:\\Program Files\\PowerShell\\7\\pwsh.exe'
const PREAMBLE = "echo --% >/dev/null ; : ' | Out-Null\n<#'\n"
const PWSH_LAUNCH = '& $p -NoLogo -NoProfile -NonInteractive -Command'
const INLINE_BODY = '$deliver={'
const split = () => {
  const at = command.indexOf('\n#>\n')
  return { sh: command.slice(PREAMBLE.length, at), ps: command.slice(at + 4) }
}

test('one SessionStart group with the matcher, timeout and a command both shell families parse (AC5, AC6)', () => {
  assert.deepEqual(Object.keys(config.hooks), ['SessionStart', 'PreToolUse', 'UserPromptSubmit'])
  assert.equal(config.hooks.SessionStart.length, 1)
  assert.equal(group.hooks.length, 1)
  assert.equal(type, 'command')
  assert.equal(timeout, 10)
  assert.equal(group.matcher, '^(startup|clear|compact)$')
  const matcher = new RegExp(group.matcher)
  for (const source of ['startup', 'clear', 'compact']) assert.ok(matcher.test(source), source)
  for (const source of ['resume', 'fork', 'other', 'startupx', '']) assert.ok(!matcher.test(source), source)
  assert.ok(command.startsWith(PREAMBLE), 'shared preamble')
  const { sh, ps } = split()
  assert.ok(sh.endsWith('\nexit 0'), 'the sh part ends in exit 0')
  assert.ok(!sh.includes('#>'), 'nothing in the sh part closes the PowerShell comment')
  for (const text of [command, commandWindows]) assert.ok(!text.includes('\r') && !/[^\x00-\x7f]/.test(text))
})

test('the hook starts only the host shell, /bin/cat, /usr/bin/uname and the fixed PowerShell 7, reads no input and uses no PATH lookup (AC6)', () => {
  const { sh, ps } = split()
  assert.match(sh, /exec \/bin\/cat -- core\.json\nexit 0$/)
  assert.deepEqual(sh.match(/\/(?:usr\/)?bin\/\w+/g).sort(), ['/bin/cat', '/usr/bin/uname'])
  assert.match(sh, /unset CDPATH\ncd -- /)
  // Git Bash is started with an argument list that collapses a pair of backslashes, so the sh part holds none.
  assert.doesNotMatch(sh, /\\\\/)
  assert.match(sh, /\[ "\$\(pwd -P\)" = "\$\(pwd -L\)" \]/)
  assert.deepEqual(ps.match(/[A-Za-z]:\\[^']+\.exe/g), [PWSH])
  assert.deepEqual(ps.match(/& \$\w+/g), ['& $p'], 'one launch, by variable holding the fixed path')
  for (const text of [command, commandWindows]) {
    assert.doesNotMatch(text, /\b(?:node|bash|python\d?|perl|git|curl|cmd|powershell\.exe)\b/i)
    assert.doesNotMatch(text, /ExecutionPolicy|Bypass|Invoke-Expression|\biex\b|Start-Process|\$input|\[Console\]::In|ReadLine|\bread\b|cat -(?:\s|$)/i)
  }
  // The checks run only inside PowerShell 7: the outer shell, which may be Windows PowerShell 5.1, just launches it.
  const outer = ps.replace(/-Command '.*'\}/s, '')
  assert.doesNotMatch(outer, /GetFullPath|ReparsePoint|ReadAllText|Console/)
  assert.match(ps, /-NoLogo -NoProfile -NonInteractive -Command '/)
  assert.match(ps, /GetAttributes.*ReparsePoint.*\[Console\]::Out\.Write\(/)
  const originalBody = ps.match(/-Command '((?:''|[^'])*)'\}\nexit 0$/)[1].replaceAll("''", "'")
  const windowsBody = commandWindows.match(/\$deliver=\{([^\n]+)\}\n/)[1]
  assert.equal(windowsBody, originalBody, 'the Windows branches use the original delivery body')
  assert.deepEqual(commandWindows.match(/[A-Za-z]:\\[^']+\.exe/g), [PWSH])
  assert.deepEqual(commandWindows.match(/& \$\w+/g), ['& $deliver', '& $p'])
  assert.ok(commandWindows.includes(PWSH_LAUNCH + ' ($deliver.ToString())'))
})

const submit = config.hooks.UserPromptSubmit?.[0]?.hooks?.[0]
const route = 'For merge decisions, rollout, service health, symptoms or recovery, load the devflow skill, read its core once if absent, then read Deploy, even on supplied facts. Skip concepts and wording alone.'

test('one prompt hook reuses the operational scope without inspecting a prompt or blocking it', () => {
  assert.ok(submit, 'missing UserPromptSubmit registration')
  const { command, commandWindows, ...options } = submit
  assert.deepEqual(config.hooks.UserPromptSubmit, [{ hooks: [submit] }])
  assert.deepEqual(options, { type: 'command', timeout: 10 })
  assert.ok(command.startsWith(PREAMBLE) && command.endsWith('\n#>\n' + commandWindows))
  // A physical-path check after cd would already have followed a link to its target.
  const sh = command.slice(PREAMBLE.length, command.indexOf('\n#>\n'))
  assert.doesNotMatch(sh, /\bcd\b/)
  for (const [test, name] of [['d', '$dir'], ['e', '$dir/core.json'], ['f', '$dir/$f']]) {
    assert.ok(sh.includes('[ ! -L "' + name + '" ] && [ ' + (test === 'e' ? '! ' : '') + '-' + test + ' "' + name + '" ]'), name)
  }
  assert.ok(coreText().includes(route.split('skill,')[0] + 'skill then read Deploy, even on supplied facts.'))
  for (const text of [command, commandWindows]) {
    assert.doesNotMatch(text.replaceAll(route, ''), /\$input|\[Console\]::In|ReadLine|\bread\b|\b(?:node|git|curl|cmd|bash|python)\b|exit [1-9]|CLAUDE_ENV_FILE|Set-Content|WriteAll|AppendAll/i)
    assert.doesNotMatch(text, /[^\x00-\x7f]|\r/)
  }
})

const SAMPLE = '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"sample\\nline"}}'
// The long form: Git Bash keeps an 8.3 short name in pwd -L but expands it in pwd -P, and the hook then fails closed.
const base = fs.realpathSync.native(tmpdir('core hook '))
const place = (...parts) => path.join(base, ...parts)
const put = (dir, text = SAMPLE) => { fs.mkdirSync(path.join(dir, 'hooks'), { recursive: true }); fs.writeFileSync(path.join(dir, 'hooks', 'core.json'), text) }
const link = (target, at, kind = 'dir') => {
  try { fs.symlinkSync(target, at, win && kind === 'dir' ? 'junction' : kind); return true } catch (error) {
    if (error.code === 'EPERM' || error.code === 'EACCES') return false
    throw error
  }
}
const good = place('good'); put(good)
const relative = place('relative'); put(relative)
const noFile = place('no file'); fs.mkdirSync(path.join(noFile, 'hooks'), { recursive: true })
const dirFile = place('dir file'); fs.mkdirSync(path.join(dirFile, 'hooks', 'core.json'), { recursive: true })
const linkedRoot = place('linked root'), linkedHooks = place('linked hooks'), linkedFile = place('linked file'), above = place('above')
const real = place('real'); put(real)
const inner = path.join(above, 'inner'); put(inner)
const canLink = link(real, linkedRoot)
fs.mkdirSync(linkedHooks, { recursive: true })
const canHooks = link(path.join(real, 'hooks'), path.join(linkedHooks, 'hooks'))
fs.mkdirSync(path.join(linkedFile, 'hooks'), { recursive: true })
fs.writeFileSync(place('target.json'), SAMPLE)
const canFile = link(place('target.json'), path.join(linkedFile, 'hooks', 'core.json'), 'file')
const viaLink = place('via link')
const canAbove = link(above, viaLink)

const GIT = tmpdir.useGitShell()
const POWERSHELL = '-NoLogo -NoProfile -NonInteractive -Command'.split(' ')
const shells = []
if (!win) shells.push({ name: '/bin/sh', file: '/bin/sh', args: ['-c'], text: command })
else {
  for (const [name, file] of [['Git Bash bash', path.join(GIT, 'bin', 'bash.exe')], ['Git Bash sh', path.join(GIT, 'usr', 'bin', 'sh.exe')]])
    shells.push({ name, file, args: ['-c'], text: command, git: true, skip: fs.existsSync(file) ? false : 'Git for Windows is not installed' })
  for (const [name, file] of [['PowerShell 7', PWSH], ['Windows PowerShell 5.1', path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')]])
    for (const [which, text] of [['command', command], ['commandWindows', commandWindows]])
      shells.push({ name: name + ' ' + which, file, args: POWERSHELL, text, ps: true, skip: fs.existsSync(file) ? false : name + ' is not installed' })
}
const exec = (shell, rootValue, { cwd = base, env = {}, text = shell.text } = {}) => new Promise((resolve, reject) => {
  const vars = { ...process.env, ...env }
  delete vars.CLAUDE_PLUGIN_ROOT
  // The tests may run inside a session whose environment file is live.
  if (!('CLAUDE_ENV_FILE' in env)) delete vars.CLAUDE_ENV_FILE
  if (rootValue !== undefined) vars.CLAUDE_PLUGIN_ROOT = rootValue
  const child = spawn(shell.file, [...shell.args, text], { cwd, env: vars, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const output = []
  let stderr = ''
  child.stdout.on('data', bytes => output.push(bytes))
  child.stderr.setEncoding('utf8').on('data', d => { stderr += d })
  child.on('error', reject)
  const timer = setTimeout(() => child.kill(), 60000)
  child.on('close', (status, signal) => {
    clearTimeout(timer)
    const bytes = Buffer.concat(output)
    resolve({ status, signal, stdout: bytes.toString('utf8'), bytes, stderr, pid: child.pid })
  })
})
const silent = async (shell, rootValue, options, label) => {
  const r = await exec(shell, rootValue, options)
  assert.equal(r.status, 0, label + ' ' + JSON.stringify(r))
  assert.deepEqual([r.signal, r.stdout, r.stderr], [null, '', ''], label)
}
const prints = async (shell, rootValue, expected = SAMPLE, label = '') => {
  const r = await exec(shell, rootValue)
  assert.equal(r.status, 0, label + ' ' + JSON.stringify(r))
  assert.deepEqual(r.bytes, Buffer.from(expected), label)
  assert.deepEqual([r.signal, r.stderr], [null, ''], label)
}

test('Windows command uses the current PowerShell 7 process or one child of Windows PowerShell 5.1', { skip: !win }, async t => {
  // Mark the only native launch site and the start of the delivery body in a test copy.
  const record = label => `[IO.File]::AppendAllText($env:DEVFLOW_HOOK_PROBE,'${label}:'+$PID+[Environment]::NewLine);`
  assert.ok(commandWindows.includes(INLINE_BODY), 'the Windows command exposes one shared delivery body')
  const traced = commandWindows.replace(INLINE_BODY, INLINE_BODY + record('body'))
    .replace(PWSH_LAUNCH, record('launch') + PWSH_LAUNCH)
  for (const shell of shells.filter(shell => shell.text === commandWindows)) {
    const currentProcess = shell.file === PWSH
    await t.test(shell.name, { skip: shell.skip || !fs.existsSync(PWSH) }, async () => {
      const probe = place(shell.name + ' process trace.txt')
      const r = await exec(shell, good, { text: traced, env: { DEVFLOW_HOOK_PROBE: probe } })
      assert.deepEqual([r.status, r.signal, r.stdout, r.stderr], [0, null, SAMPLE, ''])
      const events = fs.readFileSync(probe, 'utf8').trim().split(/\r?\n/)
      if (currentProcess) assert.deepEqual(events, ['body:' + r.pid])
      else {
        assert.equal(events.length, 2)
        assert.equal(events[0], 'launch:' + r.pid)
        assert.match(events[1], /^body:[1-9]\d*$/)
        assert.notEqual(events[1], 'body:' + r.pid)
      }
    })
  }
})

// A missing payload alone leaves enough of the plugin to load the entry and its fallback.
const fallback = place('no startup payload')
const fallbackFiles = dir => {
  const skill = path.join(dir, 'skills/devflow')
  fs.mkdirSync(path.join(skill, 'references'), { recursive: true })
  for (const file of ['SKILL.md', 'core.md', 'references/deploy.md']) fs.writeFileSync(path.join(skill, file), 'fixture')
}
fs.mkdirSync(path.join(fallback, 'hooks'), { recursive: true })
for (const dir of [fallback, good, dirFile]) fallbackFiles(dir)
const linkedSkill = place('linked skill')
fs.mkdirSync(path.join(linkedSkill, 'hooks'), { recursive: true })
const skillLink = link(path.join(fallback, 'skills'), path.join(linkedSkill, 'skills'))
const linkedFallback = place('linked fallback')
const fallbackLink = link(fallback, linkedFallback)
const broken = place('incomplete fallback')
fs.mkdirSync(path.join(broken, 'hooks'), { recursive: true })
fallbackFiles(broken)
fs.unlinkSync(path.join(broken, 'skills/devflow/core.md'))

describe('prompt routing', { concurrency: 6 }, () => {
  for (const shell of shells) {
    test(shell.name + ': only a missing payload gets the fixed route', { skip: shell.skip }, async () => {
      assert.ok(submit)
      const text = shell.text === commandWindows ? submit.commandWindows : submit.command
      const envFile = place('untouched ' + shell.name.replaceAll('/', '_'))
      const options = { text, env: { CLAUDE_ENV_FILE: envFile } }
      const r = await exec(shell, fallback, options)
      assert.deepEqual([r.status, r.signal, r.stdout, r.stderr], [0, null, route, ''])
      for (const dir of [root, good, undefined, 'relative', '//server/share', noFile, broken, dirFile]) {
        await silent(shell, dir, options, dir ?? 'unset root')
      }
      if (skillLink) await silent(shell, linkedSkill, options, 'linked skill folder')
      if (fallbackLink) await silent(shell, linkedFallback, options, 'linked fallback')
      assert.ok(!fs.existsSync(envFile))
    })
  }
})

// Shell starts are slow on Windows and share nothing but read-only fixtures, so these cases run side by side, a few at a time.
describe('shell delivery', { concurrency: 8 }, () => {
  for (const shell of shells) {
    test(shell.name + ': a valid root prints the file byte for byte, a trailing separator too (AC5)', { skip: shell.skip }, async () => {
      await prints(shell, good, SAMPLE, 'good')
      await prints(shell, good + path.sep, SAMPLE, 'trailing separator')
      await prints(shell, root, deliveryFile(), 'the repository root')
      if (win) await prints(shell, good.replaceAll('\\', '/'), SAMPLE, 'forward slashes')
    })
    test(shell.name + ': a missing, relative, working-directory or network-form root prints nothing, exit 0 (AC5)', { skip: shell.skip }, async () => {
      await silent(shell, undefined, {}, 'unset')
      await silent(shell, '', {}, 'empty')
      await silent(shell, 'relative', { cwd: base }, 'relative name')
      await silent(shell, '.', { cwd: relative }, 'dot with a core.json in the working directory')
      await silent(shell, 'hooks/..', { cwd: relative }, 'dot-dot')
      await silent(shell, '//server/share/' + path.basename(good), {}, 'network form')
      await silent(shell, '\\\\server\\share\\' + path.basename(good), {}, 'backslash network form')
      await silent(shell, good + '-absent', {}, 'absent root')
    })
    test(shell.name + ': a linked component, a missing, directory or linked core.json prints nothing, exit 0 (AC5)', { skip: shell.skip }, async t => {
      await silent(shell, noFile, {}, 'no core.json')
      await silent(shell, dirFile, {}, 'core.json is a directory')
      if (canLink) await silent(shell, linkedRoot, {}, 'linked root'); else t.diagnostic('root links need privilege here')
      if (canHooks) await silent(shell, linkedHooks, {}, 'linked hooks'); else t.diagnostic('hooks links need privilege here')
      if (canAbove) await silent(shell, path.join(viaLink, 'inner'), {}, 'a linked component above the root'); else t.diagnostic('links need privilege here')
      if (canFile) await silent(shell, linkedFile, {}, 'linked core.json'); else t.diagnostic('file links need privilege here')
      assert.ok(canLink || canHooks || canAbove || canFile || !win || process.env.CI === undefined, 'CI must be able to link')
    })
    if (shell.ps) test(shell.name + ': a missing PowerShell 7 prints nothing and PowerShell 5.1 runs no devflow logic (AC5, AC6)', { skip: shell.skip }, async () => {
      const absent = shell.text.replace(PWSH, 'C:\\Program Files\\PowerShell\\7\\absent.exe')
      assert.notEqual(absent, shell.text)
      await silent(shell, good, { text: absent }, 'pwsh.exe missing')
    })
  }

  for (const shell of shells.filter(s => !s.ps)) {
    test(shell.name + ': the session environment file gets one line that closes standard input, and the core still prints (stdin-hang 2)', { skip: shell.skip }, async () => {
      const envFile = place('env ' + shell.name.replaceAll('/', '_') + '.sh')
      fs.writeFileSync(envFile, 'export KEPT=1\n')
      const r = await exec(shell, good, { env: { CLAUDE_ENV_FILE: envFile } })
      assert.deepEqual([r.status, r.stdout, r.stderr], [0, SAMPLE, ''])
      const text = fs.readFileSync(envFile, 'utf8')
      assert.equal(text, 'export KEPT=1\nexec </dev/null\n', 'appended, the line of another hook kept')
      // The host runs the file before the command. Standard input is a pipe nobody closes, as in the hang.
      const run = prefix => new Promise((resolve, reject) => {
        const child = spawn(shell.file, [...shell.args, prefix + "/bin/cat; /bin/cat <<'EOF'\nb\nEOF"], { cwd: base, windowsHide: true })
        let stdout = '', stderr = ''
        child.stderr.setEncoding('utf8').on('data', d => { stderr += d })
        child.stdout.setEncoding('utf8').on('data', d => { stdout += d })
        const timer = setTimeout(() => { stdout = 'waits'; child.stdin.end() }, 5000)
        child.on('error', reject).on('close', status => {
          clearTimeout(timer)
          if (status !== 0 || stderr) reject(new Error('stdin probe exited ' + status + ': ' + stderr))
          else resolve(stdout)
        })
      })
      assert.equal(await run(''), 'waits' + 'b\n', 'control: without the line the command waits')
      assert.equal(await run(text), 'b\n')
      const unwritable = await exec(shell, good, { env: { CLAUDE_ENV_FILE: base } })
      assert.deepEqual([unwritable.status, unwritable.stdout, unwritable.stderr], [0, SAMPLE, ''], 'a file that cannot be written')
      await silent(shell, noFile, { env: { CLAUDE_ENV_FILE: envFile } }, 'no core.json')
      assert.equal(fs.readFileSync(envFile, 'utf8'), text, 'without a delivery nothing is written')
    })
  }

  test('Git Bash accepts a lower-case drive letter (AC5)', { skip: win ? false : 'Windows only: a drive-form root is valid only under Git Bash' }, async () => {
    for (const shell of shells.filter(s => s.git && !s.skip)) {
      await prints(shell, good[0].toLowerCase() + good.slice(1), SAMPLE, 'lower-case drive')
    }
  })

  test('Git Bash gets no delivery for a root with an 8.3 short name, PowerShell 7 does (AC5)', { skip: win ? false : 'Windows only: 8.3 short names' }, async t => {
    const cmd = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe')
    // The fixture path stays out of the command text (cmd would expand %NAME%); the fixed command reads it from the working directory.
    const asked = spawnSync(cmd, ['/d', '/s', '/c', '"for %I in (.) do @echo %~sI"'], { cwd: good, encoding: 'utf8', windowsVerbatimArguments: true, windowsHide: true, timeout: 30000 })
    assert.ifError(asked.error)
    assert.equal(asked.signal, null)
    assert.equal(asked.status, 0, asked.stderr)
    const short = asked.stdout.trim()
    assert.match(short, /^[A-Za-z]:\\[^\r\n]+$/, 'the probe printed no absolute path: ' + JSON.stringify(asked.stdout))
    if (short.toLowerCase() === good.toLowerCase()) return t.skip('no 8.3 short alias for the fixture folder on this volume')
    for (const shell of shells.filter(s => !s.skip)) {
      if (shell.git) await silent(shell, short, {}, shell.name + ' short name')
      else if (shell.name.startsWith('PowerShell 7')) await prints(shell, short, SAMPLE, shell.name + ' short name')
    }
  })

  test('POSIX sh rejects a drive-form root even when a matching directory and CDPATH exist in the working directory (AC5)', { skip: win ? 'POSIX only: a drive-letter name is a plain relative name there' : false }, async () => {
    const cwd = place('cdpath'); put(path.join(cwd, 'C:', 'x'))
    const shell = shells[0]
    for (const rootValue of ['C:/x', 'C:\\x', 'c:/x']) await silent(shell, rootValue, { cwd, env: { CDPATH: '.:' + cwd } }, rootValue)
    await prints(shell, path.join(cwd, 'C:', 'x'), SAMPLE, 'the same directory by absolute path')
  })
})
