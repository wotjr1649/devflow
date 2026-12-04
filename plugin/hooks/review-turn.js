'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { assignmentLocation, hashFile, smallFile, strictLocalPath, token: nonce, withDirectoryLock } = require('./local-state.js')
const { namedPaths, readinessMatcher, blocksReadiness, overlapsSearch, broadPattern, shell } = require('./review-scope')
const { reviewInputs } = require('./review-inputs')
const { declaredOverlap } = require('./review-dependencies')
const { windowsBashCheck } = require('./check-command')

const normalize = value => value.replaceAll('\\', '/').toLowerCase()
const digest = value => crypto.createHash('sha256').update(value).digest('hex')
const TURN_BYTES = 4096
const scopeHold = 'Devflow: readiness HOLD because the review boundary is too large. Request a review with narrower evidence paths.'
const inputHold = 'Devflow: readiness HOLD because the reviewed inputs changed or could not be bound. Recheck the current target before continuing.'
const overlapHold = 'Devflow: readiness HOLD because the stage check also reads the supplied readiness evidence. Request the review and readiness separately.'
const heldTurn = (turn, holdReason) => ({ binding: turn.binding, turnId: turn.turnId, generation: turn.generation,
  phase: 'held', readiness: turn.readiness, names: [], holdReason })
const turnFile = (input, location, create = false) => {
  if (typeof input.session_id !== 'string' || !input.session_id) return null
  const relative = `.work/devflow/review-turn-${digest(input.session_id).slice(0, 24)}.json`
  const preferred = location && path.join(location.root, relative)
  const present = dir => {
    const file = path.join(dir, relative)
    try { if (!fs.lstatSync(path.join(dir, '.work')).isDirectory()) return null } catch { return null }
    const local = strictLocalPath(file)
    return local.ok && !local.absent ? file : null
  }
  if (preferred && create) return preferred
  const nearest = location && present(location.root)
  if (nearest) return nearest
  if (typeof input.cwd !== 'string') return null
  const cwd = strictLocalPath(input.cwd)
  if (!cwd.ok || cwd.absent) return null
  let here
  try { here = fs.realpathSync(input.cwd) } catch { return null }
  for (let dir = here; ; dir = path.dirname(dir)) {
    const candidate = dir !== location?.root && present(dir)
    if (candidate) return candidate
    if (path.dirname(dir) === dir) return null
    try { fs.lstatSync(path.join(dir, '.git')); return null } catch (error) {
      if (error.code !== 'ENOENT') return null
    }
  }
}
const binding = location => digest(JSON.stringify(location.record))

function changeTurn(file, expected, update) {
  if (!strictLocalPath(file).ok) return false
  try {
    const result = withDirectoryLock(path.dirname(file), path.basename(file) + '.lock', () => {
      if (expected !== undefined && smallFile(file, TURN_BYTES) !== expected) return false
      update()
      return true
    }, 50, 0, true)
    return result.ok && result.value
  } catch { return false }
}

function clear(input, location, active) {
  const file = active?.file || turnFile(input, location)
  return !file || changeTurn(file, active?.raw, () => fs.rmSync(file, { force: true }))
}

function save(file, turn, expected) {
  const data = JSON.stringify(turn)
  if (Buffer.byteLength(data) > TURN_BYTES) return false
  return changeTurn(file, expected, () => {
    const temp = file + '.' + nonce() + '.tmp'
    try {
      fs.writeFileSync(temp, data, { flag: 'wx', mode: 0o600 })
      fs.renameSync(temp, file)
    } finally {
      try { fs.unlinkSync(temp) } catch {}
    }
  })
}

const generation = input => ({ turnId: input.turn_id || null, generation: nonce() })

function begin(input, location, create = true) {
  const active = turnFile(input, location, create)
  if (!active) return {}
  const expected = smallFile(active, TURN_BYTES)
  if (!create || !location) return clear(input, location, { file: active, raw: expected }) ? {} : null
  const turn = { ...generation(input), binding: binding(location), phase: 'routing' }
  return save(active, turn, expected) ? { file: active, raw: JSON.stringify(turn), turn } : null
}

function start(input, location, phase, readiness, request, claim) {
  const file = claim?.file || turnFile(input, location, true)
  if (!file) return null
  const expected = claim ? claim.raw : smallFile(file, TURN_BYTES)
  const names = namedPaths(request)
  const turn = { ...(claim?.turn || generation(input)), binding: binding(location), phase, readiness, names }
  // Reserve space for the pending tool invocation and SHA-256 review binding.
  const overlap = readiness && declaredOverlap(location, names)
  if (overlap || Buffer.byteLength(JSON.stringify({ ...turn, reviewed: '0'.repeat(64), invocation: '0'.repeat(64) })) > TURN_BYTES) {
    const holdReason = overlap ? overlapHold : scopeHold
    const held = heldTurn(turn, holdReason)
    return save(file, held, expected) ? held : null
  }
  return save(file, turn, expected) ? turn : null
}

function current(input, location) {
  const file = turnFile(input, location)
  if (!file || !strictLocalPath(file).ok) return null
  try {
    const raw = smallFile(file, TURN_BYTES)
    const turn = JSON.parse(raw)
    if (!turn || turn.turnId !== (input.turn_id || null)) return null
    return { file, turn, raw, unchanged: Boolean(location && turn.binding === binding(location)) }
  } catch {
    return null
  }
}

const token = /"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s]+)/.source
const stageCommand = new RegExp(`^(?:&\\s+)?(?:${token})(?:\\s+(?:${token}))?\\s+change-check\\s+(resume|review)(?:\\s+([a-z0-9]+(?:-[a-z0-9]+)*))?(?:\\s+(--verification-only))?\\s*$`, 'i')

function stage(input) {
  if (!shell.test(input.tool_name || '')) return ''
  const wrapped = windowsBashCheck(input)
  if (wrapped) return wrapped.stage === 'resume' || wrapped.stage === 'review' ? wrapped : ''
  const command = input.tool_input?.command
  if (typeof command !== 'string') return ''
  const tokens = stageCommand.exec(command)
  if (!tokens) return ''
  const first = tokens[1] || tokens[2] || tokens[3]
  const second = tokens[4] || tokens[5] || tokens[6]
  if (second && !/(?:^|\/)node(?:\.exe)?$/i.test(normalize(first))) return ''
  const bin = second || first
  if (!/(?:^|\/)devflow-state$/.test(normalize(bin)) || /[\r\n\0]/.test(bin)) return ''
  return { stage: tokens[7].toLowerCase(), id: tokens[8], verificationOnly: Boolean(tokens[9]), bin, node: second && first }
}

function knownInvocation(check, input, location) {
  const workdir = input.tool_input?.workdir ?? input.tool_input?.cwd
  if (workdir != null && typeof workdir !== 'string') return false
  const cwd = workdir ? path.resolve(location.cwd, workdir) : location.cwd
  if (workdir && assignmentLocation(cwd)?.root !== location.root) return false
  if (check.node && !/^node(?:\.exe)?$/i.test(check.node)) {
    const node = path.resolve(cwd, check.node)
    if (!strictLocalPath(node).ok) return false
    try {
      if (path.relative(fs.realpathSync(process.execPath), fs.realpathSync(node))) return false
    } catch {
      return false
    }
  }
  const bin = check.bin
  const direct = !check.node && bin === 'devflow-state'
  const target = direct
    ? (process.env.PATH || '').split(path.delimiter).filter(path.isAbsolute).map(dir => path.join(dir, bin))
      .find(file => strictLocalPath(file).ok && fs.existsSync(file))
    : path.resolve(cwd, bin)
  if (!target) return false
  const local = strictLocalPath(target)
  if (!local.ok || local.absent) return false
  try {
    const packaged = path.resolve(__dirname, '../bin/devflow-state')
    const expected = hashFile(packaged)?.sha256
    if (!expected) return false
    if (!path.relative(packaged, target)) return true
    if (expected !== hashFile(target)?.sha256) return false
    const helper = path.resolve(path.dirname(target), '../hooks/local-state.js')
    const installed = hashFile(path.join(__dirname, 'local-state.js'))?.sha256
    return Boolean(installed && installed === hashFile(helper)?.sha256)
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
const invocation = input => digest(JSON.stringify([input.tool_use_id ?? null, input.tool_input?.command]))

function receiptOverlap(location, names) {
  const file = path.join(location.root, `artifacts/handoff/${location.record.id}.json`)
  const local = strictLocalPath(file)
  if (!local.ok || local.absent) return false
  try {
    const receipt = JSON.parse(smallFile(file, 32768))
    const checks = Array.isArray(receipt?.checks) ? receipt.checks : []
    const isProtected = readinessMatcher(names, location)
    return [...checks, receipt?.review].some(entry => Array.isArray(entry?.inputs) &&
      entry.inputs.some(input => typeof input?.path === 'string' && isProtected(input.path)))
  } catch {
    return false
  }
}

function before(input, location, env, deadline) {
  const active = current(input, location)
  if (!active) return ''
  const { turn, unchanged } = active
  const args = input.tool_input || {}
  const query = normalize(shell.test(input.tool_name) ? String(args.command || '') : JSON.stringify(args)).replace(/\/+/g, '/')
  if (query.includes('review-turn-')) return deny('Devflow: the current review turn record belongs to the workflow hook.')
  if (!/^(?:Read|Glob|Grep|Bash|PowerShell|exec_command|mcp__.*)$/i.test(input.tool_name || '')) return ''
  if (!unchanged) return deny('Devflow: the assignment changed during this review. Stop and recheck the current assignment.')
  if (turn.phase === 'routing') return deny('Devflow: the current request is still being routed. Wait for its stage cue.')
  if (turn.phase === 'held') return deny(turn.holdReason)
  const check = stage(input)
  const review = check?.stage === 'review'
  if (review && (turn.phase === 'status' || turn.phase === 'resume')) {
    return deny(turn.phase === 'status' ? 'Devflow: this request authorizes only the current status.' :
      'Devflow: finish the standalone status check before starting the review check.')
  }
  if (turn.readiness && check?.verificationOnly) return deny('Devflow: finish the independent review before a separate verification request.')
  const pathAtRoot = typeof args.path === 'string' &&
    !path.relative(location.root, path.resolve(location.cwd, args.path))
  const broadSearch = /^glob$/i.test(input.tool_name) && broadPattern.test(String(args.pattern || '').toLowerCase()) ||
    /^grep$/i.test(input.tool_name) && (!args.path || pathAtRoot || /^(?:\.|[.\/]?\/)$/i.test(args.path)) &&
      (!args.glob || broadPattern.test(String(args.glob).toLowerCase()))
  const stageRecords = /(?:\b(?:intent|spec|plan)\.md\b|docs\/changes\b|artifacts\/handoff\b|\.work\/devflow\b|\bgit(?:\.exe)?\s+diff\b)/
  const deferEvidence = turn.readiness && blocksReadiness(input, location, turn.names, query)
  if (deferEvidence && !(turn.phase !== 'reviewing' && /\bgit(?:\.exe)?\s+diff\b/.test(query))) {
    return deny('Devflow: defer Delivery and its evidence to a separate readiness request. Use literal review paths and keep readiness evidence out of searches and diffs.')
  }
  const workRecords = ['.work/devflow/change.json', `artifacts/handoff/${location.record.id}.json`,
    ...['intent', 'spec', 'plan'].map(kind => `docs/changes/${location.record.id}/${kind}.md`)]
  if (turn.phase !== 'reviewing' && (broadSearch || stageRecords.test(query) || overlapsSearch(input, location, workRecords))) {
    return deny(turn.phase === 'status' ? 'Devflow: report the resume status without opening work records.' :
      'Devflow: report status from the resume result. Open change records only after the standalone review check succeeds.')
  }
  if (turn.readiness && check && (!check.id || check.id === location.record.id) &&
      (declaredOverlap(location, turn.names) || receiptOverlap(location, turn.names))) {
    save(active.file, heldTurn(turn, overlapHold), active.raw)
    return deny(overlapHold)
  }
  if (turn.readiness && review && (!check.id || check.id === location.record.id)) {
    // Bind the inputs before the CLI runs. A failed or different invocation cannot reuse a prior pass.
    const reviewed = reviewInputs(location, turn.names, env, deadline)
    if (!save(active.file, { ...turn, phase: 'review', reviewed, invocation: invocation(input) }, active.raw)) return deny(inputHold)
  } else if (check?.stage === turn.phase && (!check.id || check.id === location.record.id) &&
      (input.tool_use_id || check.wrapped || turn.invocation)) {
    if (!save(active.file, { ...turn, invocation: invocation(input) }, active.raw)) return deny(inputHold)
  }
  return ''
}

const context = additionalContext => JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } })

function after(input) {
  const check = stage(input)
  if (!check || check.verificationOnly || typeof input.session_id !== 'string' || !input.session_id) return ''
  const location = assignmentLocation(input.cwd || process.cwd())
  const id = location?.record.id
  if (!id || (check.id && check.id !== id)) return ''
  const active = current(input, location)
  if (!active?.unchanged || active.turn.phase !== check.stage) return ''
  const { invocation: pending, ...turn } = active.turn
  if (!input.turn_id && !input.tool_use_id) return ''
  if ((pending || check.wrapped || input.tool_use_id || (turn.readiness && check.stage === 'review')) &&
      pending !== invocation(input)) return ''
  if (!readyResult(input, check.stage, id)) return ''
  if (!knownInvocation(check, input, location)) {
    return context('Devflow: this stage result did not come from the current installed CLI at the assigned location. Obtain approval for that exact CLI command and repeat this stage. Existing permissions remain unchanged.')
  }
  const reviewed = check.stage === 'review' ? turn.reviewed ?? null : null
  if (!save(active.file, { ...turn, phase: check.stage === 'resume' ? 'review' : 'reviewing', reviewed }, active.raw)) {
    return context('Devflow: the completed stage could not be recorded. Stop dependent work and recheck the assignment.')
  }
  return check.stage === 'review' && turn.readiness && !reviewed ? context(inputHold) : ''
}

function stop(input, location, env, deadline) {
  const active = current(input, location)
  if (!active) return null
  const { turn, unchanged } = active
  if (!turn.readiness && input.turn_id) clear(input, location, active)
  // Keep the readiness guard until a new request or session end, including continuations from other hooks.
  if (!turn.readiness || turn.phase !== 'reviewing' || input.stop_hook_active) return ''
  return unchanged && turn.reviewed && reviewInputs(location, turn.names, env, deadline) === turn.reviewed &&
    smallFile(active.file, TURN_BYTES) === active.raw
    ? '' : JSON.stringify({ systemMessage: inputHold })
}

module.exports = { begin, start, clear, before, after, stop }
