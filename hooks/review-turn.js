'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { hashFile, smallFile, strictLocalPath } = require('../bin/devflow-state')

const normalize = value => value.replaceAll('\\', '/').toLowerCase()
const digest = value => crypto.createHash('sha256').update(value).digest('hex')
const turnFile = (input, location) => {
  const root = location?.root || input.cwd
  return typeof root === 'string' && root && typeof input.session_id === 'string' && input.session_id
    ? path.join(root, '.work/devflow', `review-turn-${digest(input.session_id).slice(0, 24)}.json`) : null
}
const binding = location => digest(JSON.stringify(location.record))

function clear(input, location) {
  const file = turnFile(input, location)
  if (file && strictLocalPath(file).ok) {
    try { fs.unlinkSync(file) } catch {}
  }
}

function save(file, turn) {
  const temp = file + '.' + crypto.randomBytes(8).toString('hex') + '.tmp'
  try {
    fs.writeFileSync(temp, JSON.stringify(turn), { flag: 'wx', mode: 0o600 })
    fs.renameSync(temp, file)
    return true
  } catch {
    return false
  } finally {
    try { fs.unlinkSync(temp) } catch {}
  }
}

function start(input, location, status, readiness, request) {
  const file = turnFile(input, location)
  if (!file) return null
  const marker = readiness ? `DEVFLOW_REVIEW_CLEAR_${crypto.randomBytes(8).toString('hex')}` : null
  const names = [...new Set((request.match(/[\p{L}\p{N}_.-]+\.[a-z0-9]{2,12}\b/giu) || [])
    .map(normalize))].slice(0, 12)
  const turn = { binding: binding(location), turnId: input.turn_id || null,
    phase: status ? 'resume' : 'review', marker, names }
  return save(file, turn) ? turn : null
}

function current(input, location) {
  const file = turnFile(input, location)
  if (!file || !strictLocalPath(file).ok) return null
  try {
    const turn = JSON.parse(smallFile(file, 4096))
    if (!turn || turn.turnId !== (input.turn_id || null)) return null
    return { file, turn, unchanged: Boolean(location && turn.binding === binding(location)) }
  } catch {
    return null
  }
}

const shell = /^(?:Bash|PowerShell|exec_command)$/i

function stage(input, location) {
  if (!shell.test(input.tool_name || '')) return ''
  const command = input.tool_input?.command
  if (typeof command !== 'string') return ''
  const tokens = /^(?:&\s+)?(?:node(?:\.exe)?|"[^"\r\n]+[/\\]node(?:\.exe)?"|'[^'\r\n]+[/\\]node(?:\.exe)?'|[^\s]+[/\\]node(?:\.exe)?)\s+(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s]+))\s+change-check\s+(resume|review)\s+([a-z0-9-]+)\s*$/i.exec(command)
  if (!tokens || tokens[5] !== location.record.id) return ''
  const bin = tokens[1] || tokens[2] || tokens[3]
  if (!/(?:^|\/)bin\/devflow-state$/.test(normalize(bin)) || /[\r\n\0]/.test(bin)) return ''
  return { stage: tokens[4].toLowerCase(), bin }
}

function knownBin(bin, cwd) {
  const target = path.resolve(cwd, bin)
  const local = strictLocalPath(target)
  if (!local.ok || local.absent) return false
  try {
    const packaged = path.resolve(__dirname, '../bin/devflow-state')
    if (fs.statSync(target).size !== fs.statSync(packaged).size) return false
    const expected = hashFile(packaged)?.sha256
    return Boolean(expected && expected === hashFile(target)?.sha256)
  } catch {
    return false
  }
}

function readyResult(input, stageName, id) {
  const response = input.tool_response
  const output = typeof response === 'string' ? response :
    (response?.exitCode ?? response?.exit_code ?? 0) === 0 ? response?.stdout ?? response?.output : null
  if (typeof output !== 'string' || /(?:Process exited with code|Exit code:)\s+(?!0\b)-?\d+/i.test(output)) return false
  for (const line of output.split(/\r?\n/)) {
    if (!line.trimStart().startsWith('{')) continue
    try {
      const result = JSON.parse(line)
      return result.status === 'ready' && result.stage === stageName && result.id === id
    } catch {}
  }
  return false
}

const deny = reason => JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse',
  permissionDecision: 'deny', permissionDecisionReason: reason } })

function before(input, location) {
  const active = current(input, location)
  if (!active) return ''
  const { turn, unchanged } = active
  const args = input.tool_input || {}
  const query = normalize(shell.test(input.tool_name) ? String(args.command || '') : JSON.stringify(args)).replace(/\/+/g, '/')
  if (query.includes('review-turn-')) return deny('Devflow: the current review turn record belongs to the workflow hook.')
  if (!/^(?:Read|Glob|Grep|Bash|PowerShell|exec_command|mcp__.*)$/i.test(input.tool_name || '')) return ''
  if (!unchanged) return deny('Devflow: the assignment changed during this review. Stop and recheck the current assignment.')
  const check = stage(input, location)
  if (check?.stage === 'review' && turn.phase === 'resume') return deny('Devflow: finish the standalone status check before starting the review check.')
  const broadGlob = /^glob$/i.test(input.tool_name) && /^(?:[.\/]*\*+\/?)+$/.test(String(args.pattern || ''))
  if (turn.marker && (broadGlob || /(?:^|[^\w-])(?:delivery\.md|(?:pr|merge|deployment|release)[-_.](?:evidence|proof)\.[\w]+)\b/.test(query) ||
      turn.names.some(name => query.includes(name)))) {
    return deny('Devflow: defer Delivery and its evidence until the independent review outcome. Keep those paths out of review searches and mixed commands.')
  }
  if ((turn.phase === 'resume' || turn.phase === 'review') &&
      (broadGlob || /(?:\b(?:intent|spec|plan)\.md\b|docs\/changes\b|artifacts\/handoff\b|\bgit(?:\.exe)?\s+diff\b)/.test(query))) {
    return deny('Devflow: report status from the resume result. Open change records only after the standalone review check succeeds.')
  }
  return ''
}

function after(input, location) {
  const check = stage(input, location)
  if (!check) return
  const active = current(input, location)
  if (!active?.unchanged || active.turn.phase !== check.stage ||
      !readyResult(input, check.stage, location.record.id) || !knownBin(check.bin, location.cwd)) return
  save(active.file, { ...active.turn, phase: check.stage === 'resume' ? 'review' : 'reviewing' })
}

function stop(input, location) {
  const active = current(input, location)
  if (!active) return null
  const { turn, unchanged } = active
  if (!turn.marker) {
    clear(input, location)
    return ''
  }
  if (!unchanged || turn.phase !== 'reviewing' || input.stop_hook_active ||
      typeof input.last_assistant_message !== 'string') return ''
  const report = input.last_assistant_message.trimEnd().split('\n')
  const marker = report.pop().trim()
  const body = report.join('\n').trim()
  if (marker !== turn.marker || !body || /\b(?:HOLD|BLOCKED)\b|차단\s*(?:결함|사유)(?:이|가)?\s*있/i.test(body)) return ''
  clear(input, location)
  return JSON.stringify({ decision: 'block', reason: 'Devflow: the independent review has reported no blockers. Continue only the already requested read-only readiness check. Read Delivery and its supplied evidence. Use the original target and limits; do not rerun or perform delivery.' })
}

module.exports = { start, clear, before, after, stop }
