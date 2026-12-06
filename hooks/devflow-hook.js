'use strict'
// Shared hook contract: docs/specs/hooks.md.
const fs = require('fs')
const path = require('path')
const state = () => require('../bin/devflow-state')
const { installedCheck, windowsBashCheck } = require('./check-command')
const { isNetwork, localPath, strictLocalPath, smallFile, provenMain, assignmentLocation, changeRevision, realEnv, LOCK_WAIT_MS,
  CHANGE_STAGE_ALIASES, devflowRoot, workRecords, gitBoundary, toolCommand, ASSIGNMENT_CUES } = require('./local-state.js')
// A held ledger lock may use only the hook budget left after a margin for the write and the host (#279).
const lockWait = env => ({ waitMs: Math.max(0, Math.min(LOCK_WAIT_MS, env.remaining() - 500)) })

// Autonomous work continues while a task is open and nothing waits on a person; at most twice per task.
const MAX_CONTINUES = 2
function unattendedContext(env, cwd, session) {
  const configured = devflowRoot(cwd, true)
  if (!configured || !strictLocalPath(configured).ok) return null
  // Without a ledger that may be autonomous, nothing continues or pauses: skip git and devflow-state (#259). A scan the
  // event budget cut short is unknown: pause reports it as unrecorded, and Stop lets the session stop (#326).
  const may = mayBeAutonomous(configured, session, env.remaining)
  if (may === null) throw new Error('the ledger scan ran out of the event budget')
  if (!may) return null
  const ctx = state().repoContext(env, cwd, { session })
  return ctx && !path.relative(fs.realpathSync(configured), fs.realpathSync(ctx.root)) ? ctx : null
}

// File-only and conservative: false only when no store this checkout can use holds a ledger that may say autonomous.
// The store is the configured root or, for a linked worktree, its main tree; a main tree git alone could name counts
// as unknown. With a session, only a ledger that session switched counts: Stop and pause act on no other (#279).
// Continue and pause act only on the current branch's Issue, so when local Git metadata names the branch only that
// Issue's ledger is read; otherwise every Issue folder, while the event budget lasts, and null when it runs out (#326).
function mayBeAutonomous(configured, session, remaining = () => Infinity) {
  const stores = [configured]
  let dotGit = null
  try { dotGit = fs.lstatSync(path.join(configured, '.git')) } catch (e) { if (e.code !== 'ENOENT') return true }
  if (dotGit && !dotGit.isDirectory()) {
    const main = gitLocation(configured)?.main
    if (!main) return true
    stores.push(main)
  }
  const issue = branchIssue(configured)
  if (issue === 0) return false
  let unknown = false
  const may = stores.some(store => {
    const base = path.join(store, '.work', 'devflow')
    const local = strictLocalPath(base)
    if (!local.ok) return true
    if (local.absent) return false
    // The ledger readers refuse a linked or non-folder .work or Issue store, so either stays with the existing path.
    for (const p of [path.join(store, '.work'), base]) {
      try { const s = fs.lstatSync(p); if (s.isSymbolicLink() || !s.isDirectory()) return true } catch (e) { if (e.code !== 'ENOENT') return true }
    }
    // Anything the ledger reader may refuse (a link, over 1 MiB, not JSON) stays with the existing path.
    const ledgerMay = folder => {
      try { const s = fs.lstatSync(folder); if (s.isSymbolicLink() || !s.isDirectory()) return true } catch (e) {
        return !['ENOENT', 'ENOTDIR'].includes(e.code)
      }
      const file = path.join(folder, 'ledger.json')
      try { fs.lstatSync(file) } catch (e) { return !['ENOENT', 'ENOTDIR'].includes(e.code) }
      const text = smallFile(file, 1 << 20)
      if (text === null) return true
      let value
      try { value = JSON.parse(text) } catch { return true }
      return !value || typeof value !== 'object' || Array.isArray(value) ||
        (value.mode === 'autonomous' && (!session || value.modeChanged?.session === session))
    }
    if (issue) return ledgerMay(path.join(base, `i${issue}`))
    let entries
    try { entries = fs.readdirSync(base, { withFileTypes: true }) } catch (e) { return !['ENOENT', 'ENOTDIR'].includes(e.code) }
    return entries.some(entry => {
      if (remaining() <= 0) return (unknown = true)
      // A Windows short name such as I14~1 could open as i14 for the ledger reader, so it counts as unknown.
      if (!/^i[1-9]\d*$/i.test(entry.name)) return process.platform === 'win32' && entry.name.includes('~')
      return ledgerMay(path.join(base, entry.name))
    })
  })
  return unknown ? null : may
}

// The Issue number of the branch HEAD names in local Git metadata, as devflow-state reads Issue branches; 0 for a
// detached HEAD or a branch of no Issue, and null when the metadata cannot say (no .git, or reftable's HEAD stub).
function branchIssue(configured) {
  const own = gitLocation(configured)?.own
  const head = own && smallFile(path.join(own, 'HEAD'))
  if (!head) return null
  const ref = /^ref: refs\/heads\/(\S+)\s*$/.exec(head)
  if (!ref) return /^[0-9a-f]{40,64}\s*$/.test(head) ? 0 : null
  if (ref[1] === '.invalid') return null
  const m = /^[^/]+\/(\d+)-/.exec(ref[1])
  return m ? Number(m[1]) : 0
}

function continueWork(env, cwd, session) {
  // Only the session's own Issue continues: a task worktree writes no ledger (#73 G1).
  const ctx = unattendedContext(env, cwd, session)
  if (!ctx || ctx.bind !== 'own') return ''
  const { legacyOf, readLedger, updateLedger } = state()
  if (legacyOf(ctx, ctx.issue)) return ''
  // No ledger, no lock: the lock would create the Issue's folder in every repository branch the hook runs in.
  if (!readLedger(ctx.store, ctx.issue)) return ''
  // Decided and counted under the ledger lock, so a write another session makes meanwhile is kept (Issue #10). A lock
  // that cannot be taken lets the session stop.
  const r = updateLedger(ctx.store, ctx.issue, ledger => {
    // Unattended means the ledger says so: approval settings such as bypass or yolo say nothing about who is present.
    const task = ledger.task || {}
    // The task loop is open while current has not passed total; the skill moves it past total on leaving the loop, so
    // stage names stay the skill's (#150).
    const open = Number.isInteger(task.current) && Number.isInteger(task.total) && task.current <= task.total
    // Empty means empty: [] and {} are how ledger-update clears a key it cannot delete.
    const filled = v => (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(v))
    const waiting = filled(ledger.blocked) || filled(ledger.decisions) || filled(ledger.running)
    // Only the session that switched or claimed the run continues it; a later session on the branch, or one whose id
    // is unknown, stops (ledger.md, Unattended runs). Ids inherited through the environment are not this session: a
    // child started from the owner carries them too.
    const owner = ledger.modeChanged && typeof ledger.modeChanged === 'object' ? ledger.modeChanged.session : null
    const owned = typeof owner === 'string' && Boolean(session) && owner === session
    if (ledger.mode !== 'autonomous' || !owned || !open || waiting) return { result: null }
    const key = String(task.current)
    const counts = { ...(ledger.counts || {}) }
    const mine = { ...(counts[key] || {}) }
    if ((mine.continue || 0) >= MAX_CONTINUES) return { result: null }
    mine.continue = (mine.continue || 0) + 1
    counts[key] = mine
    return { ledger: { ...ledger, counts }, result: { task } }
  }, lockWait(env))
  if (!r.ok || !r.result) return ''
  const { task } = r.result
  // The reason names the open task and the unattended limits; it repeats no ledger text, so a stage or other value
  // cannot speak through the hook (#150).
  return JSON.stringify({ decision: 'block', reason: `devflow: task ${task.current}/${task.total} is open in autonomous mode. ` +
    'Continue that task: change, check, commit, update the ledger. Do not push, integrate or write the Issue while ' +
    'autonomous. Stop only for a blocker or a decision for the user, recorded in the ledger as blocked or decisions.' })
}

// Issue #10. Claude's shell gets the session id through CLAUDE_ENV_FILE, which every later Bash command sources, so
// devflow-state names the same session the hooks see, also after /clear starts a new one. Only in a devflow repository,
// only for an id that cannot break out of the quotes, and never inside Codex, whose own id comes first anyway.
const SESSION_ID = /^[A-Za-z0-9-]{1,128}$/
function shareSessionId(vars, sessionId) {
  try {
    if (!vars.CLAUDE_ENV_FILE || vars.CODEX_THREAD_ID || !SESSION_ID.test(String(sessionId || ''))) return
    fs.appendFileSync(vars.CLAUDE_ENV_FILE, `export DEVFLOW_SESSION_ID="${sessionId}"\n`)
  } catch {}
}

// A session that ends stops counting as a recent writer of any Issue. One try per lock: SessionEnd has 1.5 s in all in
// Claude and at most 3 s in Codex, and an entry left behind expires in 30 minutes.
function releaseEverywhere(cwd, sessionId, remaining) {
  const found = devflowRoot(cwd)
  if (!found || !SESSION_ID.test(String(sessionId || ''))) return
  // Use the local metadata proof: a slow git process used to leave the main tree's session behind (#47).
  const root = gitLocation(found)?.main || found
  const { hashId, issueFolders, readSessions, releaseSessions } = state()
  const hash = hashId(sessionId)
  for (const issue of issueFolders(root) || []) {
    if (remaining() <= 0) return
    // readSessions skips linked folders, other file kinds and large files.
    if (readSessions(root, issue)[hash]) releaseSessions(root, issue, [hash], { waitMs: 0 })
  }
}

// Local git directories for session cleanup. A main tree is returned only with its back-link
// proof, without starting git or following a network path. Never throws.
function gitLocation(root) {
  try {
    const dotGit = path.join(root, '.git')
    const st = fs.lstatSync(dotGit)
    let own = dotGit
    let common = dotGit
    if (st.isFile()) {
      const m = /^gitdir:\s*(.+)$/m.exec(smallFile(dotGit) || '')
      if (!m || isNetwork(m[1].trim())) return null
      own = path.resolve(root, m[1].trim())
      const local = strictLocalPath(own)
      if (!local.ok || local.absent) return null
      const commondir = smallFile(path.join(own, 'commondir'))
      common = commondir ? path.resolve(own, commondir.trim()) : own
    } else if (!st.isDirectory()) return null
    return { own, main: st.isFile() ? provenMain(root, own, common) : null }
  } catch {
    return null
  }
}

const sessionHash = id => (typeof id === 'string' && id ? state().hashId(id) : null)

function promptBody(prompt) {
  return typeof prompt === 'string' ? prompt
    .replace(/```[\s\S]*?(?:```|$)|<pasted_content\b[^>]*>[\s\S]*?(?:<\/pasted_content>|$)/gi, '')
    .replace(/^[ \t]*>[^\n]*/gm, '') : ''
}

function unquoted(task) {
  return task.replace(/"[^"\r\n]*"|“[^”\r\n]*”|‘[^’\r\n]*’|(?<!\w)'[^'\r\n]*'(?!\w)|`[^`\r\n]*`/g, ' ')
}

function pauseRequest(task) {
  const pause = /^\s*(?:please\s+)?(?:(?:stop|pause)(?:\s+(?:here|now|for a moment))?(?:\s+and wait for me)?\s*[.!]?$|(?:pause|stop|hold off on|(?:do not|don['’]t) (?:continue|resume))\s+(?:(?:working|work)\s+on\s+)?(?:the |this |our |my )?(?:(?:current|ongoing|unattended|autonomous)\s+)?(?:work|task|change|implementation|build|run)\b)/i
  const koreanPause = /^\s*(?:(?:(?:현재|지금|진행\s*중인|기존|무인)\s*)?(?:작업|구현|개발|변경|실행)(?:은|는|을|를)?\s*)?(?:잠시|일단|일시|지금)?\s*(?:멈춰(?:\s*주(?:세요|십시오|라)|요|라|(?=\s*(?:[.!?,]|$)))|멈추(?:고|세요|십시오|라)|(?:중단|보류|중지)(?:해(?:\s*주(?:세요|십시오|라)|요|라)?|하(?:고|세요|십시오|라)|(?=\s*[.!]?$)))(?=\s|[.!?,]|$)/
  const separateQuestion = /^\s*(?:please\s+)?(?:ask me|interview me)\b[^.\n]{0,100}\b(?:another|a separate|an unrelated)\s+(?:question|decision|project|change)\b|^\s*(?:별도|다른)\s*(?:(?:작업|프로젝트|주제)(?:에\s*대해|의)?[^.\n]{0,45})?(?:질문|인터뷰)(?:만|을)?\s*(?:해|하세|진행)/i
  const deferred = /\b(?:if|unless|once|when|only after)\s|(?:실패|완료|승인)(?:하)?(?:면|한\s*(?:경우|후))|(?:멈추|중단하|보류하|중지하)(?:지\s*(?:마|말|않)|고\s*싶)/i
  // Only a direct instruction to wait for the owner separates a restart condition from the pause.
  const noResume = /^\s*(?:please\s+)?(?:do not|don['’]t)\s+(?:continue|resume)\b/i
  const resumePermission = /\b(?:unless|until)\s+(?:I|we)\s+(?:explicitly\s+)?(?:(?:ask|tell)\s+you\s+to\s+(?:resume|continue)|tell\s+you\s+otherwise|say\s+so)\b/i
  const waitForApproval = /\band wait\s+(?:until\s+(?:I|we)\s+(?:approve|authorize|confirm|tell|ask|say)|for\s+(?:my|our)\s+(?:approval|authorization|confirmation))\b/i
  const trailingCondition = /\b(?:if|unless)\b|\b(?:but\s+(?:only\s+)?|only\s+)(?:after|once|when)\b|[,;]\s*(?:after|once|when)\b/i
  const koreanRestart = /(?:(?:제가|내가|사용자가)\s*)?(?:다시\s*)?(?:승인|허락|요청)한\s*(?:후|뒤)\s*(?:다시\s*)?(?:재개|계속|이어)/
  return (task.match(/[^.!?\n]+[.!?]?/g) || []).some(clause => {
    if (clause.endsWith('?')) return false
    const restart = noResume.test(clause) ? resumePermission : waitForApproval
    const [instruction, restartTail = ''] = clause.split(restart, 2)
    const immediate = instruction.replace(koreanRestart, '')
    if (deferred.test(immediate) || trailingCondition.test(restartTail)) return false
    const english = immediate.replace(/^\s*before you continue,\s*/i, '')
    const command = pause.exec(english)
    const later = command && /^\s*,?\s*(?:(?:only|immediately)\s+)?after\b/i.test(english.slice(command[0].length))
    return (command && !later) || koreanPause.test(immediate) || separateQuestion.test(immediate)
  })
}

function pauseWork(env, cwd, session) {
  if (!session || !devflowRoot(cwd, true)) return ''
  const owned = ledger => ledger?.mode === 'autonomous' && ledger.modeChanged?.session === session
  const blocked = (reason = 'Devflow could not record the pause. Retry the pause before this session continues.') => JSON.stringify({ decision: 'block', reason })
  const FULL = 'Devflow could not record the pause: the ledger is at its 1 MiB limit. The owner must trim its notes by hand, then retry the pause.'
  try {
    const ctx = unattendedContext(env, cwd, session)
    if (!ctx || ctx.bind !== 'own') return ''
    const { legacyOf, readLedger, updateLedger, MAX_LEDGER_BYTES } = state()
    if (legacyOf(ctx, ctx.issue)) return ''
    const file = strictLocalPath(path.join(ctx.store, '.work', 'devflow', `i${ctx.issue}`, 'ledger.json'))
    if (!file.ok || file.absent) return ''
    if (!owned(readLedger(ctx.store, ctx.issue))) return ''
    const result = updateLedger(ctx.store, ctx.issue, ledger => {
      if (!owned(ledger)) return { result: false }
      const paused = { ...ledger, mode: 'interactive', modeChanged: { to: 'interactive', at: new Date().toISOString(), session } }
      const noted = { ...paused, notes: [...(Array.isArray(ledger.notes) ? ledger.notes : []), 'mode interactive: owner paused the unattended task'] }
      // A note that would pass the ledger size limit is skipped, so the owner's pause is still recorded (#279). A pause
      // that passes it even without the note is not written: a ledger over the limit could not be read again.
      const fits = value => Buffer.byteLength(JSON.stringify(value, null, 2) + '\n') <= MAX_LEDGER_BYTES
      if (!fits(paused)) return { result: 'full' }
      return { ledger: fits(noted) ? noted : paused, result: true }
    }, lockWait(env))
    if (!result.ok) return blocked()
    if (result.result === 'full') return blocked(FULL)
    if (!result.result) return ''
    return promptContext('The owner paused the unattended task. Leave its code, checks and commits untouched on this turn. Handle only separately authorized requests. On explicit resume, recheck current approval and evidence. Resume in interactive mode unless the owner separately authorizes unattended work.')
  } catch (e) {
    // A ledger already over the limit cannot be read, so a retry alone never succeeds.
    return blocked(/^Issue #\d+'s ledger is over 1 MiB; trim its notes by hand$/.test(e?.message) ? FULL : undefined)
  }
}

function promptContext(additionalContext) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext } })
}

// An owner question the session must wait for also pauses unattended work.
function waitsForOwnerAnswer(current) {
  const ownedDecision = /\bI\s+(?:(?:need|have)\s+to\s+decide|(?:own|will\s+make)\s+(?:the|this)\s+(?:choice|decision)|will\s+(?:decide|choose))\b|(?:제가|내가|저만)\s*(?:결정|선택)/i
  const questionOnly = /(?:^|[.!?;]\s*)(?:please\s+)?(?:ask me and\s+)?(?:output|return|write|give|ask)\s+(?:me\s+)?(?:(?:just|only)\s+(?:the|one|a)\s+question|(?:the|one|a)\s+(?:question\s+only|one[- ]line\s+question))\b|질문(?:\s*문장)?(?:을|를|은)?\s*(?:하나|한\s*줄)\s*(?:로)?만|한\s*줄(?:짜리)?\s*질문\s*(?:문장)?만/i
  const excluded = /\b(?:copyedit|copyediting|rewrite|translate)\b|\b(?:do not|don['’]t|never)\s+(?:(?:ask|interview)\s+me|(?:ask|output|return|write|give)\b[^.\n]{0,60}\bquestion)\b|\band\s+(?:\w+\s+)?numbered\s+options\b|문구\s*(?:교정|수정)|번역|설문[^.\n]{0,30}(?:넣|쓸|사용)|(?:질문|인터뷰)(?:은|는|을|를)?\s*하지\s*(?:마|말)/i
  return ownedDecision.test(current) && questionOnly.test(current) && !excluded.test(current) &&
    /\bwait for (?:my|our) (?:answer|reply|response|choice)\b|(?:답(?:변)?|응답|선택)(?:을|를)?\s*기다(?:려|리)/i.test(current) &&
    !/\b(?:do not|don['’]t|never)\s+wait\b|기다리지\s*(?:마|말|않)/i.test(current)
}

function preApprovalAudit(task) {
  return /\b(?:before (?:approval|approving)|pre[- ]approval)\b|승인\s*(?:전|가능\s*여부)/i.test(task) &&
    /\b(?:plan|specification)\b|계획|사양/i.test(task) && /\b(?:audit|review)\b|감사|검토/i.test(task) &&
    /\bread[ -]only\b|읽기\s*전용/i.test(task) &&
    !/\b(?:do not|don['’]t|never|skip)\s+(?:audit|review)\s+(?:the\s+)?(?:saved\s+)?(?:plan|specification)\b|(?:계획|사양)[^.\n]{0,20}(?:감사|검토)(?:는|를)?\s*(?:하지\s*(?:마|말)|생략)/i.test(task)
}

function startsWithPlanAudit(task) {
  return preApprovalAudit(task) &&
    /^\s*(?:before (?:approval|approving)[,:]?\s+)?(?:(?:please|independently)\s+)*(?:audit|review)\s+(?:(?:the|this|my)\s+)?(?:(?:saved|current|draft)\s+)*(?:plan|spec(?:ification)?)\b|^\s*승인\s*전(?:에)?[^.\n]{0,40}(?:계획|사양)[^.\n]{0,20}(?:감사|검토)(?:를)?\s*(?:해\s*(?:주세요|주십시오|줘|라)|하(?:세요|십시오|라))/i.test(task)
}

const suppliedOnly = /\b(?:do not|don['’]t|never)\s+(?:run (?:any )?(?:shell |terminal )?commands|(?:read|open) (?:any )?files|use (?:any )?tools)\b|\buse\s+only\s+(?:the\s+)?(?:supplied|provided|pasted|attached)\s+(?:text|evidence|documents?)\b|(?:명령|도구)(?:도|을|를)?\s*(?:실행|사용)하지\s*(?:마|말)|파일(?:을|은|도)?\s*(?:읽지|열지)\s*(?:마|말)|(?:제공한|붙여넣은|첨부한)\s*(?:텍스트|내용|본문|증거|자료|문서)만\s*(?:사용|검토|보)/i

function assignmentRootHint({ root, cwd }, scope) {
  const base = root === cwd ? '' : ` The assignment root is ${path.relative(cwd, root)} from the session directory; work paths are relative to that root. Use absolute tool paths for files outside the session directory.`
  if (!scope) return base
  const bash = installedCheck(scope, 'Bash')
  const powershell = installedCheck(scope, 'PowerShell')
  if (!bash) return base + ' No safe installed command can be supplied for this path. Report the routing blocker and stop.'
  return base + ' Prefer the exact project/user-authorized invocation. Installed fallback only if authorized, run from this directory: ' +
    (bash === powershell ? bash : `Bash: ${bash} or PowerShell: ${powershell}`)
}

function assignedChangeCue(cwd, source) {
  if (!['startup', 'resume', 'clear', 'compact'].includes(source)) return ''
  const location = assignmentLocation(cwd)
  if (!location) return ''
  return (source === 'startup' ? ASSIGNMENT_CUES.startup : ASSIGNMENT_CUES.recheck) + assignmentRootHint(location)
}

// Without a profile, a folder holding devflow records learns that init exists; the user decides. Lookups use lstat and
// realpath only: this path writes nothing, starts no process and reads no file content.
function initHint(cwd, tool) {
  try {
    const local = strictLocalPath(cwd)
    if (!local.ok || local.absent) return ''
    const here = fs.realpathSync(cwd)
    let git = null
    let work = null
    for (let d = here; ; d = path.dirname(d)) {
      if (gitBoundary(d)) { git = d; break }
      if (!work) try { fs.lstatSync(path.join(d, '.work')); work = d } catch {}
      if (path.dirname(d) === d) break
    }
    const base = git || work
    if (!base || !workRecords(base)) return ''
    const command = toolCommand(String(tool).split(path.sep).join('/'))
    const from = !git && base !== here ? `; run it from ${path.relative(here, base).split(path.sep).join('/')}` : '.'
    return '[devflow] This folder has devflow records (.work/devflow/) but no .devflow.json. If the user wants devflow ' +
      `here, ${command ? `${command} init` : 'devflow-state init from the installed plugin'} writes only .devflow.json; ` +
      `ask before running it${from}`
  } catch {
    return ''
  }
}

function revisionRoute(task, location, scope) {
  if (!scope || !/\b(?:edit|revise|fix|update|correct|rewrite)\b|수정|개정|고쳐|다듬|정리/i.test(task) ||
      !/\b(?:intent|spec|plan)\.md\b|의도서|사양서|계획서|초안|문서/i.test(task) ||
      startsWithPlanAudit(unquoted(task))) return ''
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit',
    additionalContext: `For this assigned document revision, load the devflow skill first. Run the trusted change-check ${scope.stage} ${scope.id} alone, then read Design. Only edit ${scope.file}. Report any needed changes to other files without editing them.` + assignmentRootHint(location, scope) } })
}

function revisionWrite(input, location, scope) {
  if (!scope) return ''
  const name = input.tool_name
  const request = input.tool_input
  const target = path.resolve(location.root, scope.file)
  const sameFile = file => {
    if (typeof file !== 'string' || isNetwork(file) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(file)) return false
    if (path.relative(target, path.resolve(location.cwd, file))) return false
    try {
      const local = strictLocalPath(target)
      const stat = fs.lstatSync(target)
      return local.ok && !local.absent && stat.isFile() && stat.nlink === 1 &&
        !path.relative(target, fs.realpathSync(target))
    } catch { return false }
  }
  let allowed
  if (name === 'apply_patch') {
    const lines = typeof request?.command === 'string' ? request.command.split(/\r?\n/).map(line => line.trim()) : []
    const headers = lines.filter(line => /^\*\*\* (?:(?:Add|Update|Delete) File|Move to):/.test(line))
    allowed = headers.length === 1 && headers[0].startsWith('*** Update File: ') &&
      sameFile(headers[0].slice('*** Update File: '.length))
  } else if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(name)) {
    allowed = sameFile(request?.file_path)
  } else if (['Agent', 'Task'].includes(name) || /^mcp__/.test(name || '')) {
    allowed = false
  } else if (['Bash', 'PowerShell'].includes(name) && typeof input.permission_mode === 'string' && !input.turn_id) {
    // Claude has dedicated file readers. Keep shell access to the assignment check during a revision.
    // The stage check by its name or its alias until #333: each spelling is one exact command, and relative forms
    // only from the root.
    const spellings = [scope.stage, ...[...CHANGE_STAGE_ALIASES].filter(([, to]) => to === scope.stage).map(([from]) => from)]
    const wrapped = windowsBashCheck(input)
    allowed = spellings.some(stage => {
      const installed = installedCheck({ ...scope, stage }, name)
      return Boolean(installed && request?.command === installed) ||
        (location.root === location.cwd && ['node bin/devflow-state', 'node devflow/bin/devflow-state', 'devflow-state']
          .some(tool => request?.command === `${tool} change-check ${stage} ${scope.id}`))
    }) || (Boolean(wrapped) && (CHANGE_STAGE_ALIASES.get(wrapped.stage) || wrapped.stage) === scope.stage &&
      wrapped.id === scope.id)
  } else return ''
  return allowed ? '' : JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
    permissionDecisionReason: `Assigned document revision permits edits only to ${scope.file}. Use the trusted stage check and native file readers. Report other changes without writing them.` } })
}

// Leave time for host transport, including Claude's shorter native SessionEnd limit.
const eventBudget = { SessionStart: 19000, Stop: 14000, SessionEnd: 1350, UserPromptSubmit: 4500, PreToolUse: 4500 }
function handle(raw, providedEnv, started = performance.now()) {
  let input
  try {
    input = JSON.parse(raw)
  } catch {
    return ''
  }
  if (!input || !Object.hasOwn(eventBudget, input.hook_event_name)) return ''
  const remaining = () => Math.floor(started + eventBudget[input.hook_event_name] - performance.now())
  if (remaining() <= 0) return ''
  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd()
  if (input.hook_event_name === 'PreToolUse') {
    // Only an assigned single-document revision has a write fence; everything else returns before any subprocess.
    const location = assignmentLocation(cwd)
    const scope = location && changeRevision(location.root, location.record)
    return scope ? revisionWrite(input, location, scope) : ''
  }
  const vars = Object.fromEntries(Object.entries(providedEnv?.vars || process.env)
    .filter(([name]) => !/^GIT_(?:DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|IMPLICIT_WORK_TREE)$/i.test(name)))
  if (process.platform === 'win32') vars.NoDefaultCurrentDirectoryInExePath = '1'
  const env = { ...providedEnv, vars, remaining, run(command, args, options) {
    const timeout = Math.min(options?.timeout ?? 10000, remaining())
    if (timeout <= 0) return { code: 'ETIMEDOUT', stdout: '', stderr: '' }
    return (providedEnv || realEnv).run(command, args, { ...options, env: options?.env || vars, timeout })
  } }
  if (input.hook_event_name === 'UserPromptSubmit') {
    const task = promptBody(input.prompt)
    const current = unquoted(task)
    if (pauseRequest(current)) {
      const paused = pauseWork(env, cwd, sessionHash(input.session_id))
      if (paused) return paused
    }
    if (suppliedOnly.test(current)) return ''
    const location = assignmentLocation(cwd)
    const revision = revisionRoute(task, location, location && changeRevision(location.root, location.record))
    if (revision) return revision
    return waitsForOwnerAnswer(current) ? pauseWork(env, cwd, sessionHash(input.session_id)) : ''
  }
  const configured = input.hook_event_name === 'SessionEnd' ? null : devflowRoot(cwd, true)
  if (!configured && input.hook_event_name !== 'SessionEnd') {
    if (input.hook_event_name !== 'SessionStart') return ''
    const hint = input.source === 'startup' ? initHint(cwd, providedEnv?.tool || path.join(__dirname, '..', 'bin', 'devflow-state')) : ''
    const additionalContext = [assignedChangeCue(cwd, input.source), hint].filter(Boolean).join('\n')
    return additionalContext ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } }) : ''
  }
  if (input.hook_event_name === 'SessionStart') {
    shareSessionId(env.vars || {}, input.session_id)
    const { card: resumeCard, terminalFailure } = state()
    let card
    try {
      card = resumeCard(env, cwd, { sessionId: input.session_id || null, expectedRoot: configured, source: input.source })
      if (!card) card = terminalFailure('tracked workspace could not be verified')
    } catch (e) {
      card = terminalFailure(e)
    }
    return card ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: card } }) : ''
  }
  if (input.hook_event_name === 'SessionEnd') {
    try {
      releaseEverywhere(cwd, input.session_id, remaining)
    } catch {}
    return '' // SessionEnd cannot block, and its output is dropped
  }
  if (input.hook_event_name === 'Stop') {
    try {
      return continueWork(env, cwd, sessionHash(input.session_id))
    } catch {
      return '' // blocking Stop on an error would loop
    }
  }
  return ''
}

// Read on the event loop: synchronous stdin reads can stall on macOS or mishandle large piped input (#37).
// Incomplete input produces no output; lifecycle hooks must not hold the host open.
const STDIN_TIMEOUT_MS = 1000
const STDIN_MAX_BYTES = 4 * 1024 * 1024
function readStdin(input = process.stdin) {
  return new Promise(resolve => {
    const chunks = []
    let bytes = 0
    let settled = false
    const finish = complete => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(complete ? Buffer.concat(chunks, bytes).toString('utf8') : null)
    }
    const timer = setTimeout(() => finish(false), STDIN_TIMEOUT_MS)
    input.on('data', chunk => {
      if (settled) return
      bytes += chunk.length
      if (bytes > STDIN_MAX_BYTES) finish(false)
      else chunks.push(chunk)
    })
    input.on('end', () => finish(true))
    input.on('error', () => finish(false))
  })
}

// Output is written synchronously before exiting: the process exits on purpose while stdin may still be open.
const emit = text => { if (text) fs.writeSync(1, text + '\n') }

async function main() {
  const started = performance.now()
  const raw = await readStdin()
  if (raw !== null) emit(handle(raw, undefined, started))
  process.exit(0)
}

module.exports = { handle, localPath, lockWait, main, readStdin }
