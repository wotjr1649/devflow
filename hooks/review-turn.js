'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { assignmentLocation, hashFile, smallFile, strictLocalPath } = require('../bin/devflow-state')
const { namedPaths, isReadinessFile, blocksReadiness, overlapsSearch } = require('./review-scope')
const { reviewInputs } = require('./review-inputs')
const { declaredOverlap } = require('./review-dependencies')

const normalize = value => value.replaceAll('\\', '/').toLowerCase()
const digest = value => crypto.createHash('sha256').update(value).digest('hex')
const TURN_BYTES = 4096
const scopeHold = 'Devflow: readiness HOLD because the review boundary is too large. Request a review with narrower evidence paths.'
const inputHold = 'Devflow: readiness HOLD because the reviewed inputs changed or could not be bound. Recheck the current target before continuing.'
const overlapHold = 'Devflow: readiness HOLD because the stage check also reads the supplied readiness evidence. Request the review and readiness separately.'
const heldTurn = (turn, holdReason) => ({ binding: turn.binding, turnId: turn.turnId,
  phase: 'held', marker: null, names: [], holdReason })
const turnFile = (input, location, create = false) => {
  if (typeof input.session_id !== 'string' || !input.session_id) return null
  const relative = `.work/devflow/review-turn-${digest(input.session_id).slice(0, 24)}.json`
  const preferred = location && path.join(location.root, relative)
  if (preferred && (create || fs.existsSync(preferred))) return preferred
  if (typeof input.cwd !== 'string' || !strictLocalPath(input.cwd).ok) return null
  for (let dir = path.resolve(input.cwd); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, relative)
    if (fs.existsSync(candidate)) return candidate
    if (fs.existsSync(path.join(dir, '.git')) || path.dirname(dir) === dir) return null
  }
}
const binding = location => digest(JSON.stringify(location.record))

function clear(input, location) {
  const file = turnFile(input, location)
  if (file && strictLocalPath(file).ok) {
    try { fs.unlinkSync(file) } catch {}
  }
}

function save(file, turn) {
  const data = JSON.stringify(turn)
  if (Buffer.byteLength(data) > TURN_BYTES || !strictLocalPath(file).ok) return false
  const temp = file + '.' + crypto.randomBytes(8).toString('hex') + '.tmp'
  try {
    fs.writeFileSync(temp, data, { flag: 'wx', mode: 0o600 })
    fs.renameSync(temp, file)
    return true
  } catch {
    return false
  } finally {
    try { fs.unlinkSync(temp) } catch {}
  }
}

function start(input, location, phase, readiness, request) {
  const file = turnFile(input, location, true)
  if (!file) return null
  const marker = readiness ? `DEVFLOW_REVIEW_CLEAR_${crypto.randomBytes(8).toString('hex')} completed=true findings=[]` : null
  const names = namedPaths(request)
  const turn = { binding: binding(location), turnId: input.turn_id || null, phase, marker, names }
  // Reserve space for the pending tool invocation and SHA-256 review binding.
  const overlap = readiness && declaredOverlap(location, names)
  if (overlap || Buffer.byteLength(JSON.stringify({ ...turn, reviewed: '0'.repeat(64), invocation: '0'.repeat(64) })) > TURN_BYTES) {
    const holdReason = overlap ? overlapHold : scopeHold
    const held = heldTurn(turn, holdReason)
    return save(file, held) ? held : null
  }
  return save(file, turn) ? turn : null
}

function current(input, location) {
  const file = turnFile(input, location)
  if (!file || !strictLocalPath(file).ok) return null
  try {
    const turn = JSON.parse(smallFile(file, TURN_BYTES))
    if (!turn || turn.turnId !== (input.turn_id || null)) return null
    return { file, turn, unchanged: Boolean(location && turn.binding === binding(location)) }
  } catch {
    return null
  }
}

const shell = /^(?:Bash|PowerShell|exec_command)$/i
const token = /"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s]+)/.source
const stageCommand = new RegExp(`^(?:&\\s+)?(?:${token})(?:\\s+(?:${token}))?\\s+change-check\\s+(resume|review)(?:\\s+([a-z0-9]+(?:-[a-z0-9]+)*))?(?:\\s+(--verification-only))?\\s*$`, 'i')

function stage(input) {
  if (!shell.test(input.tool_name || '')) return ''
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
const invocation = input => digest(JSON.stringify([input.tool_use_id ?? null, input.tool_input?.command]))

function receiptOverlap(location, names) {
  const file = path.join(location.root, `artifacts/handoff/${location.record.id}.json`)
  const local = strictLocalPath(file)
  if (!local.ok || local.absent) return false
  try {
    const receipt = JSON.parse(smallFile(file, 32768))
    const checks = Array.isArray(receipt?.checks) ? receipt.checks : []
    return [...checks, receipt?.review].some(entry => Array.isArray(entry?.inputs) &&
      entry.inputs.some(input => typeof input?.path === 'string' && isReadinessFile(input.path, names, location)))
  } catch {
    return false
  }
}

function before(input, location) {
  const active = current(input, location)
  if (!active) return ''
  const { turn, unchanged } = active
  const args = input.tool_input || {}
  const query = normalize(shell.test(input.tool_name) ? String(args.command || '') : JSON.stringify(args)).replace(/\/+/g, '/')
  if (query.includes('review-turn-')) return deny('Devflow: the current review turn record belongs to the workflow hook.')
  if (!/^(?:Read|Glob|Grep|Bash|PowerShell|exec_command|mcp__.*)$/i.test(input.tool_name || '')) return ''
  if (!unchanged) return deny('Devflow: the assignment changed during this review. Stop and recheck the current assignment.')
  if (turn.phase === 'held') return deny(turn.holdReason)
  const check = stage(input)
  const review = check?.stage === 'review'
  if (review && (turn.phase === 'status' || turn.phase === 'resume')) {
    return deny(turn.phase === 'status' ? 'Devflow: this request authorizes only the current status.' :
      'Devflow: finish the standalone status check before starting the review check.')
  }
  if (turn.marker && check?.verificationOnly) return deny('Devflow: finish the independent review before a separate verification request.')
  const broadPattern = /^(?:\.\/)?(?:\*\*\/)*\*{1,2}(?:\.(?:md|json|log|txt|xml|ya?ml))?$/i
  const pathAtRoot = typeof args.path === 'string' &&
    !path.relative(location.root, path.resolve(location.cwd, args.path))
  const broadSearch = /^glob$/i.test(input.tool_name) && broadPattern.test(String(args.pattern || '')) ||
    /^grep$/i.test(input.tool_name) && (!args.path || pathAtRoot || /^(?:\.|[.\/]?\/)$/i.test(args.path)) &&
      (!args.glob || broadPattern.test(args.glob))
  const stageRecords = /(?:\b(?:intent|spec|plan)\.md\b|docs\/changes\b|artifacts\/handoff\b|\.work\/devflow\b|\bgit(?:\.exe)?\s+diff\b)/
  const deferEvidence = turn.marker && blocksReadiness(input, location, turn.names, query)
  if (deferEvidence && !(turn.phase !== 'reviewing' && /\bgit(?:\.exe)?\s+diff\b/.test(query))) {
    return deny('Devflow: defer Delivery and its evidence until the independent review outcome. Use literal review paths and keep readiness evidence out of searches and diffs.')
  }
  const workRecords = ['.work/devflow/change.json', `artifacts/handoff/${location.record.id}.json`,
    ...['intent', 'spec', 'plan'].map(kind => `docs/changes/${location.record.id}/${kind}.md`)]
  if (turn.phase !== 'reviewing' && (broadSearch || stageRecords.test(query) || overlapsSearch(input, location, workRecords))) {
    return deny(turn.phase === 'status' ? 'Devflow: report the resume status without opening work records.' :
      'Devflow: report status from the resume result. Open change records only after the standalone review check succeeds.')
  }
  if (turn.marker && check && (!check.id || check.id === location.record.id) &&
      (declaredOverlap(location, turn.names) || receiptOverlap(location, turn.names))) {
    save(active.file, heldTurn(turn, overlapHold))
    return deny(overlapHold)
  }
  if (turn.marker && review && (!check.id || check.id === location.record.id)) {
    // Bind the inputs before the CLI runs. A failed or different invocation cannot reuse a prior pass.
    const reviewed = reviewInputs(location, turn.names)
    if (!save(active.file, { ...turn, phase: 'review', reviewed, invocation: invocation(input) })) return deny(inputHold)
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
  if (turn.marker && check.stage === 'review' && pending !== invocation(input)) return ''
  if (!readyResult(input, check.stage, id)) return ''
  if (!knownInvocation(check, input, location)) {
    return context('Devflow: this stage result did not come from the current installed CLI at the assigned location. Obtain approval for that exact CLI command and repeat this stage. Existing permissions remain unchanged.')
  }
  const reviewed = check.stage === 'review' ? turn.reviewed ?? null : null
  if (!save(active.file, { ...turn, phase: check.stage === 'resume' ? 'review' : 'reviewing', reviewed })) {
    return context('Devflow: the completed stage could not be recorded. Stop dependent work and recheck the assignment.')
  }
  return check.stage === 'review' && active.turn.marker && !reviewed ? context(inputHold) : ''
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
  const unformat = line => line.replace(/[*_]/g, '').trim()
  const verdictLine = report.findLast(line => line.trim())
  const verdict = verdictLine && !/^(?: {4}| {0,3}\t)/.test(verdictLine) && unformat(verdictLine)
  const body = report.map(line => unformat(line.replace(/`/g, '')))
  const clearReport = /^(?:no\s+(?:(?:blocking|material)\s+)?(?:blockers?|findings?|defects?|issues?)|(?:완료된\s+리뷰에서\s+)?차단\s*(?:결함|사유|항목|결과|사항)(?:은|는|이|가)?\s*없(?:음|습니다|었습니다))[.!]?$/i
  const clearLabel = /^(?:blocking\s+(?:findings?|defects?|issues?)|차단\s*(?:결함|사유|항목|결과|사항))\s*:\s*(?:none|없음)[.!]?$/i
  const contradicts = /\b(?:HOLD|BLOCKED|incomplete|so far|(?:unable to|could not|cannot|did not) complete|is a blocker)\b|\bblocking\s+(?:finding|defect|issue)s?\s*:|차단\s*(?:결함|사유|항목|결과|사항)(?:이|가)?\s*있/i
  const incompleteReview = /(?:리뷰|검토)[^.\n]{0,40}(?:완료하지\s*못|완료되지\s*않|끝내지\s*못|미완료|진행\s*중)/
  const pendingVerdict = /\b(?:independent\s+review|review\s+(?:verdict|result))\s+(?:(?:is|remains)\s+)?(?:still\s+)?(?:pending|not\s+(?:confirmed|final(?:ized)?))\b|(?:(?:리뷰|검토)(?:\s*(?:결과|판정))?|최종\s*판정)(?:은|는|을|를|이|가)?\s*(?:아직\s*)?(?:보류(?:합니다|했습니다|됨)|확정되지\s*않)/i
  const uncertainReview = /\b(?:cannot|can't|could not|unable to)\s+(?:conclude|confirm|determine)\b[^.\n]*\bno\s+(?:blocking\s+)?(?:findings?|blockers?)\b|차단\s*(?:결함|항목)(?:이|가)?\s*없다고[^.\n]{0,32}(?:판단|확인)\s*할\s*수\s*없/i
  const noStatusHold = /(?:보류\s*\(\s*HOLD\s*\)|\bHOLD\b)\s*(?:사유|이유)(?:은|는|이|가)?\s*없|\bno\s+(?:(?:reason|grounds?)\s+for\s+(?:a\s+)?)?HOLD\b/gi
  if (marker !== turn.marker || !(clearLabel.test(verdict) || clearReport.test(verdict)) ||
      body.some(line => incompleteReview.test(line) || pendingVerdict.test(line) || uncertainReview.test(line) ||
        !clearLabel.test(line) && contradicts.test(line.replace(noStatusHold, '')))) return ''
  if (!turn.reviewed || reviewInputs(location, turn.names) !== turn.reviewed) return JSON.stringify({ systemMessage: inputHold })
  clear(input, location)
  return JSON.stringify({ decision: 'block', reason: 'Devflow: the independent review has reported no blockers. Continue only the already requested read-only readiness check. Read Delivery and its supplied evidence. Use the original target and limits; do not rerun or perform delivery.' })
}

module.exports = { start, clear, before, after, stop }
