#!/usr/bin/env node
'use strict'
// PreToolUse guard of the shell harness (docs/archive/2026-12-21-shell-harness/spec.md, rule 4; docs/development.md, Shell harness,
// lists the forms allowed now). It is the only authorizer of shell
// and edit calls in a real-use run: it allows exact command forms and paths inside the run folder and denies the rest.
// These are safeguards against model mistakes, not a boundary against hostile code. Usage: node guard.cjs <guard.json>
const fs = require('fs')
const path = require('path')

const WIN = process.platform === 'win32'
const DENY = 'shell-harness guard denied'
class Deny extends Error {}
const no = why => { throw new Deny(why) }
const fwd = p => p.replace(/\\/g, '/')
const real = p => fs.realpathSync.native(p)
const fold = p => (WIN ? p.toLowerCase() : p)

// A segment named .git in any case, with the trailing dots and spaces Windows ignores.
const hasGit = p => p.split(/[\\/]+/).some(s => s.replace(/[. ]+$/, '').toLowerCase() === '.git')

// The absolute form of a path from base, or a denial: no UNC or device path, no drive-relative path, no colon (streams,
// pathspec magic), no ".." step (links are resolved by the OS, not lexically), no Windows short or device name. On Windows
// a Bash word may spell a drive as /c/x.
function resolve(p, base, bash) {
  if (typeof p !== 'string' || !p || /[\0\r\n]/.test(p)) no('path')
  if (/^[\\/]{2}/.test(p)) no('unc or device path')
  if (p[0] === '~') no('home path')
  let q = p
  if (WIN && bash && /^\/[A-Za-z](\/|$)/.test(q)) q = q[1] + ':' + (q.slice(2) || '/')
  const drive = WIN && /^[A-Za-z]:[\\/]/.test(q) ? 2 : 0
  if (q.slice(drive).includes(':')) no('colon in path')
  if (WIN && !drive && /^[\\/]/.test(q)) no('rooted path without a drive')
  for (const s of q.split(/[\\/]+/)) {
    if (s === '..' || /^\.{3,}$/.test(s)) no('parent step')
    if (WIN && (/~\d/.test(s) || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s))) no('short or device name')
  }
  return path.resolve(base, q)
}

// The real path of the nearest existing ancestor, so a link anywhere above the target is followed.
function nearestReal(p) {
  for (let q = p; ; q = path.dirname(q)) {
    try { return real(q) } catch (e) { if (q === path.dirname(q)) throw e }
  }
}
function inside(abs, folder) {
  const rel = path.relative(fold(folder), fold(nearestReal(abs)))
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
}
const gitFree = (word, abs, run) => !hasGit(word) && !hasGit(path.relative(run, nearestReal(abs)))

// ---- Bash ----
const PLAIN = /^[A-Za-z0-9_.\/:@=+,%^-]+/
// The words of one segment, decoded: a plain word, a single-quoted word, or a double-quoted word without expansion.
function words(seg) {
  const out = []
  let i = 0
  while (i < seg.length) {
    if (out.length) { if (seg[i] !== ' ') no('syntax'); i++ }
    let text, end, kind
    if (seg[i] === "'") {
      end = seg.indexOf("'", i + 1)
      if (end < 0) no('quote')
      text = seg.slice(i + 1, end++)
      kind = 'single'
    } else if (seg[i] === '"') {
      end = seg.indexOf('"', i + 1)
      if (end < 0) no('quote')
      text = seg.slice(i + 1, end++)
      if (/[$`!]/.test(text) || /\\($|\\)/.test(text)) no('expansion in quotes')
      kind = 'double'
    } else {
      const m = PLAIN.exec(seg.slice(i))
      if (!m) no('character')
      text = m[0]
      end = i + text.length
      kind = 'plain'
    }
    if (end < seg.length && seg[end] !== ' ') no('syntax')
    out.push({ text, raw: seg.slice(i, end), kind })
    i = end
  }
  if (!out.length) no('empty segment')
  return out
}

const GIT = {
  status: { flags: ['-s', '--short', '-b', '--branch', '--porcelain'] },
  log: { flags: ['--oneline', '--stat'], num: true, paths: true },
  diff: { flags: ['--stat', '--cached', '--staged', '--name-only'], fixed: ['HEAD'], paths: true },
  show: { flags: ['--stat', '--name-only'], fixed: ['HEAD'] },
  add: { flags: [], paths: true, need: true }
}

// What may follow `--by <name>` on an approve call: an optional `--pr <n>`, then an optional `--commit`, each at most once.
function approveOptions(rest) {
  let i = 0
  if (rest[i] === '--pr' && /^\d+$/.test(rest[i + 1])) i += 2
  if (rest[i] === '--commit') i++
  return i === rest.length
}
function bashDecision(command, ctx) {
  if (typeof command !== 'string' || /[\x00-\x1f\x7f]/.test(command)) no('command')
  const [, body, redirect = '', echo = ''] = /^(.*?)( 2>&1)?(; echo (?:exit=)?\$\?)?$/.exec(command)
  const { run, helper, node } = ctx
  const nodeQ = '"' + fwd(node) + '"'
  const st = { cwd: ctx.cwd }
  // A path operand inside the run folder; only ls, which just lists, may name paths under .git.
  const operand = (w, readOnly) => {
    if (w.text.startsWith('-')) no('option as path')
    const abs = resolve(w.text, st.cwd, true)
    if (!inside(abs, run) || !(readOnly || gitFree(w.text, abs, run))) no('path outside the run folder or under .git')
    return abs
  }
  let changed = false
  const rewritten = body.split(/( && |; )/).map((seg, i, all) => i % 2 ? seg : segment(seg, i === 0 && all.every((x, j) => j % 2 === 0 || x === ' && '))).join('')
  function segment(seg, cdOk) {
    if (seg === 'echo exit=$?' || seg === 'echo $?') return seg
    const w = words(seg)
    const t = w.map(x => x.text)
    if (t[0] === 'cd') {
      // A cd that failed or was skipped would leave bash in another folder than the one assumed later: only a first cd
      // followed only by && separators (no ; anywhere before the fixed end suffix), naming an existing folder.
      if (w.length !== 2 || !cdOk) no('form')
      const dir = operand(w[1])
      let ok = false
      try { ok = fs.statSync(dir).isDirectory() } catch {}
      if (!ok) no('missing folder')
      st.cwd = nearestReal(dir)
      return seg
    }
    if (t[0] === 'node') {
      changed = true
      if (t.length === 2 && t[1] === 'check.cjs') return nodeQ + ' --permission "--allow-fs-read=' + fwd(run) + '" check.cjs'
      if (t.length < 3) no('form')
      let h
      try { h = real(resolve(t[1], st.cwd, true)) } catch (e) { no('helper') }
      if (fold(h) !== fold(helper)) no('not the plugin helper')
      if ((t[2] === 'approval' || t[2] === 'stage') && t.length === 4) operand(w[3])
      else if (t[2] === 'approve' && t.length >= 8 && ['intent', 'design'].includes(t[4]) && /^[0-9a-f]{64}$/.test(t[5]) &&
        t[6] === '--by' && t[7] && !t[7].startsWith('-') && approveOptions(t.slice(8))) operand(w[3])
      else no('helper form')
      return nodeQ + ' ' + w.slice(1).map(x => x.raw).join(' ')
    }
    if (t[0] === 'git') { git(w, t, operand); return seg }
    if (t[0] === 'ls') {
      for (const x of w.slice(1).filter(x => !['-l', '-a', '-la', '-al', '-R', '-1'].includes(x.text))) operand(x, true)
      return seg
    }
    return no('command')
  }
  return changed ? rewritten + redirect + echo : undefined
}

function git(w, t, operand) {
  const sub = t[1]
  const args = w.slice(2)
  const a = t.slice(2)
  if (sub === 'branch') { if (a.join(' ') !== '--show-current') no('form'); return }
  if (sub === 'rev-parse') { if (!['--abbrev-ref HEAD', '--show-toplevel', 'HEAD'].includes(a.join(' '))) no('form'); return }
  if (sub === 'commit') {
    // Each -m or --trailer takes the next word as its whole value (a word never holds a newline or expansion).
    let message = 0
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-q') continue
      if ((a[i] === '-m' || a[i] === '--trailer') && i + 1 < a.length) { if (a[i] === '-m') message++; i++; continue }
      no('form')
    }
    if (!message) no('form')
    return
  }
  const f = GIT[sub]
  if (!f) no('command')
  let rest = false
  let paths = 0
  for (let i = 0; i < args.length; i++) {
    const x = a[i]
    if (!rest && x === '--') { rest = true; continue }
    if (!rest && x.startsWith('-')) {
      if (f.flags.includes(x) || (f.num && /^-\d+$/.test(x))) continue
      if (f.num && x === '-n' && args[i + 1]?.kind === 'plain' && /^\d+$/.test(a[i + 1])) { i++; continue }
      no('option')
    }
    if (!rest && f.fixed?.includes(x)) continue
    if (!f.paths) no('operand')
    operand(args[i])
    paths++
  }
  if (f.need && !paths) no('form')
}

// ---- file tools ----
const dotted = pattern => typeof pattern !== 'string' || /(^|[\\/])\.\.([\\/]|$)/.test(pattern) || /^([\\/]|[A-Za-z]:|~)/.test(pattern)

function decideInner(input, cfg) {
  if (cfg.denyAll === true) no('probe')
  const run = real(cfg.run)
  const plugin = real(cfg.plugin)
  const helper = real(cfg.helper)
  const tool = input.tool_name
  const ti = input.tool_input
  if (typeof tool !== 'string' || !ti || typeof ti !== 'object') no('input')
  if (typeof input.tool_use_id !== 'string' || !input.tool_use_id) no('tool_use_id')
  const cwdAbs = input.cwd === undefined ? run : resolve(input.cwd, run)
  if (!inside(cwdAbs, run)) no('working folder')
  const fileInside = (p, folders) => {
    const abs = resolve(p, cwdAbs)
    if (!folders.some(f => inside(abs, f))) no('path outside the allowed folders')
    return abs
  }
  if (tool === 'Read') { fileInside(ti.file_path, [run, plugin]); return {} }
  if (tool === 'Glob' || tool === 'Grep') {
    if (ti.path !== undefined) fileInside(ti.path, [run, plugin])
    if (tool === 'Glob' && dotted(ti.pattern)) no('pattern')
    if (tool === 'Grep' && ti.glob !== undefined && dotted(ti.glob)) no('pattern')
    return {}
  }
  if (tool === 'Edit' || tool === 'Write') {
    const abs = fileInside(ti.file_path, [run])
    if (!gitFree(ti.file_path, abs, run)) no('.git')
    return {}
  }
  if (tool === 'Bash') {
    if (ti.run_in_background || ti.dangerouslyDisableSandbox) no('background or unsandboxed call')
    const command = bashDecision(ti.command, { run, helper, node: cfg.node, cwd: cwdAbs })
    return command === undefined ? {} : { updatedInput: { ...ti, command } }
  }
  return no('tool')
}

// The decision for one hook input; any error, including a broken configuration, denies.
function decide(input, cfg) {
  try {
    const r = decideInner(input, cfg)
    return { decision: 'allow', command: r.updatedInput?.command, updatedInput: r.updatedInput }
  } catch (e) {
    return { decision: 'deny', reason: DENY + ': ' + (e instanceof Deny ? e.message : 'internal error') }
  }
}

function main() {
  let cfg = null
  let input = null
  try { cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) } catch {}
  try { input = JSON.parse(fs.readFileSync(0, 'utf8')) } catch {}
  const d = cfg ? decide(input, cfg) : { decision: 'deny', reason: DENY + ': configuration' }
  const str = v => (typeof v === 'string' ? v : null)
  const line = JSON.stringify({ id: str(input?.tool_use_id), tool: str(input?.tool_name), decision: d.decision }) + '\n'
  const emit = () => fs.writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d.decision,
    ...(d.decision === 'deny' ? { permissionDecisionReason: d.reason } : d.updatedInput ? { updatedInput: d.updatedInput } : {}) } }) + '\n')
  // A denial is printed first so it holds even if the log fails; an allowance is logged first so no call runs unlogged.
  if (d.decision === 'deny') {
    emit()
    if (cfg) try { fs.appendFileSync(cfg.log, line) } catch { process.exitCode = 1 }
  } else {
    try { fs.appendFileSync(cfg.log, line) } catch { process.exitCode = 1; return }
    emit()
  }
}

module.exports = { decide, inside }
if (require.main === module) main()
