'use strict'
// Shared hook contract: docs/specs/hooks.md.
const fs = require('fs')
const path = require('path')
const state = () => require('../bin/devflow-state')
const reviewTurn = require('./review-turn')
const { isNetwork, localPath, strictLocalPath, smallFile, provenMain, assignmentLocation, changeRevision, realEnv } = require('./local-state.js')

function devflowRoot(dir, stopAtGit = false) {
  if (!strictLocalPath(dir).ok) return null
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    try { fs.lstatSync(path.join(d, '.devflow.json')); return d } catch {}
    if (stopAtGit) {
      try { fs.lstatSync(path.join(d, '.git')); return null } catch (error) {
        if (error.code !== 'ENOENT') return null
      }
    }
    if (path.dirname(d) === d) return null
  }
}

// Autonomous work continues while a task is open and nothing waits on a person; at most twice per task.
const MAX_CONTINUES = 2
function unattendedContext(env, cwd, session) {
  const configured = devflowRoot(cwd, true)
  if (!configured || !strictLocalPath(configured).ok) return null
  const ctx = state().repoContext(env, cwd, { session })
  return ctx && !path.relative(fs.realpathSync(configured), fs.realpathSync(ctx.root)) ? ctx : null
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
  })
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
  const blocked = () => JSON.stringify({ decision: 'block', reason: 'Devflow could not record the pause. Retry the pause before this session continues.' })
  try {
    const ctx = unattendedContext(env, cwd, session)
    if (!ctx || ctx.bind !== 'own') return ''
    const { legacyOf, readLedger, updateLedger } = state()
    if (legacyOf(ctx, ctx.issue)) return ''
    const file = strictLocalPath(path.join(ctx.store, '.work', 'devflow', `i${ctx.issue}`, 'ledger.json'))
    if (!file.ok || file.absent) return ''
    if (!owned(readLedger(ctx.store, ctx.issue))) return ''
    const result = updateLedger(ctx.store, ctx.issue, ledger => {
      if (!owned(ledger)) return { result: false }
      const notes = [...(Array.isArray(ledger.notes) ? ledger.notes : []), 'mode interactive: owner paused the unattended task']
      return { ledger: { ...ledger, mode: 'interactive', modeChanged: { to: 'interactive', at: new Date().toISOString(), session }, notes },
        result: true }
    })
    if (!result.ok) return blocked()
    if (!result.result) return ''
    return promptContext('The owner paused the unattended task. Leave its code, checks and commits untouched on this turn. Handle only separately authorized requests. On explicit resume, recheck current approval and evidence. Resume in interactive mode unless the owner separately authorizes unattended work.')
  } catch {
    return blocked()
  }
}

function promptContext(additionalContext) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext } })
}

function questionOnlyInterview(task) {
  const current = unquoted(task)
  const ownedDecision = /\bI\s+(?:(?:need|have)\s+to\s+decide|(?:own|will\s+make)\s+(?:the|this)\s+(?:choice|decision)|will\s+(?:decide|choose))\b|(?:제가|내가|저만)\s*(?:결정|선택)/i
  const questionOnly = /(?:^|[.!?;]\s*)(?:please\s+)?(?:ask me and\s+)?(?:output|return|write|give|ask)\s+(?:me\s+)?(?:(?:just|only)\s+(?:the|one|a)\s+question|(?:the|one|a)\s+(?:question\s+only|one[- ]line\s+question))\b|질문(?:\s*문장)?(?:을|를|은)?\s*(?:하나|한\s*줄)\s*(?:로)?만|한\s*줄(?:짜리)?\s*질문\s*(?:문장)?만/i
  const excluded = /\b(?:copyedit|copyediting|rewrite|translate)\b|\b(?:do not|don['’]t|never)\s+(?:(?:ask|interview)\s+me|(?:ask|output|return|write|give)\b[^.\n]{0,60}\bquestion)\b|\band\s+(?:\w+\s+)?numbered\s+options\b|문구\s*(?:교정|수정)|번역|설문[^.\n]{0,30}(?:넣|쓸|사용)|(?:질문|인터뷰)(?:은|는|을|를)?\s*하지\s*(?:마|말)/i
  if (!ownedDecision.test(current) || !questionOnly.test(current) || excluded.test(current)) return ''
  const leadingTime = /^\s*((?:(?:다음|첫|정식|실제|최종)\s+)?(?:배포|출시|회의|검토|착수|공개)\s*전에)\s+([^.!?\r\n]{1,160}?)\s+수\s+있는지\s+(?:제가|내가)\s*(?:결정|선택)해야/.exec(current)
  const words = leadingTime?.[2].split(/\s+/) || []
  const subjects = words.flatMap((word, index) => /[이가]$/.test(word) ? [index] : [])
  // Embedded subjects or Korean adnominal endings can attach timing to the event.
  const simpleSubject = task === current && subjects.length === 1 && words.slice(0, subjects[0]).every(word => {
    const syllable = word.charCodeAt(word.length - 1) - 0xac00
    return syllable >= 0 && syllable < 11172 && ![4, 8].includes(syllable % 28)
  })
  const frame = simpleSubject
    ? ` For this deadline construction, omit the opening ${leadingTime[1].split(/\s+/).length} words. The action to ask about consists of the next ${words.length} words, ending right before the phrase meaning “can.” Start the final question with that action span and complete it as a permission question. Do not repeat the opening time phrase.`
    : ' Keep timing only when it limits the policy itself.' + (leadingTime
      ? ' When the opening time qualifies the subject, copy the complete subject from the opening time phrase through the subject noun. Preserve the original qualifying words as written.'
      : '')
  return 'Load decision-interview by itself using the host skill tool or its SKILL.md. Copy only the original policy or alternatives.' + frame +
    ' Ask one line with no new actions, conditions, or unrequested text. If the choice is stated, the skill is the only lookup needed. Wait for the answer.'
}

function briefRoute(task) {
  task = unquoted(task)
  const brief = /\b(?:brief|prompt|worker instructions?)\b|작업\s*지시문|프롬프트|브리프|문안/i
  const write = /\b(?:draft|write|compose|revise|create)\b|작성|만들|초안/i
  const audit = /\b(?:audit|review|check|validate|verify)\b|감사|검토|대조/i
  const dispatch = /\b(?:delegate|dispatch|launch|(?:start|spawn|run)\s+.{0,45}\b(?:worker|agent|subagent)\b)\b|위임|띄워|넘겨|(?:작업자|에이전트|담당자).{0,25}(?:전달|시작|실행|보내)/i
  const actions = task.replace(/\b[\w.-]+\.(?:md|txt|json)\b/gi, '')
  if (!brief.test(task) || !write.test(actions) || !audit.test(actions) || !dispatch.test(actions)) return ''
  const excluded = [
    /^\s*(?:how|why)\s+(?:do|does|should|can|would|to)\b/i,
    /(?:위임하|넘기|전달하)는\s*(?:방법|절차)(?:을|를)?\s*(?:알려|설명)|^\s*(?:다음|아래)\s*(?:문장|문구)만\s*(?:번역|요약)/,
    /\b(?:do not|don't|never|without)\s+(?:actually\s+)?(?:delegate|dispatch|launch|(?:start|run)\b.{0,25}\b(?:worker|agent))\b/i,
    /\b(?:wait|ask)\b.{0,35}\bapproval\s+before\s+(?:delegat|dispatch|launch)/i,
    /\b(?:no (?:new )?(?:brief|draft|prompt|audit)|(?:do not|don't) (?:draft|write|audit) (?:a |the )?(?:brief|prompt))\b/i,
    /(?:위임|작업자\s*실행|에이전트\s*(?:실행|시작))(?:은|는|을|를)?\s*(?:실제로?\s*)?(?:하지\s*[마말]|금지)/,
    /(?:나중에|별도|추가).{0,18}승인.{0,25}(?:위임|넘겨|실행)|(?:확인|승인)을?\s*먼저\s*받.{0,16}(?:위임|넘겨|실행|보내)/,
    /(?:문안|지시문|브리프|프롬프트|감사).{0,30}(?:만들|작성|검토|감사)(?:할)?\s*(?:필요(?:가)?\s*없|하지\s*마)/,
    /(?:링크|위치)만\s*(?:답|전달|공유|알려)|\b(?:only|just)\s+(?:share|send|return)\s+(?:the |a )?link\b/i,
  ]
  if (excluded.some(rule => rule.test(task))) return ''
  return 'For the requested delegation brief, use write-prompts to save the draft. Then use audit-prompts to reopen and audit the saved file. Dispatch only after PASS and explicit authorization to dispatch now. Prefer the file and SHA-256 for the worker to verify, or pass the text verbatim without additions.'
}

const deferredApproval = /\b(?:(?:(?:only\s+)?(?:if|when|after)|once|unless|until)\s+(?:(?:I|we)\s+(?:(?:have\s+)?(?:approved|confirmed|authorized)|ask|approve|confirm|say|authorize)|you\s+(?:receive|have|get)\s+(?:my|our)\s+(?:explicit\s+)?(?:approval|confirmation))|(?:pending|wait for|after|until)\s+(?:my|our)\s+(?:explicit\s+)?(?:approval|confirmation)|(?:not yet|later)(?=\s*[.!?]?$))\b|나중에|추후|(?:제|저희|내|우리)\s*승인을?\s*기다(?:렸다가|린\s*(?:후|뒤))|승인\s*(?:(?:한\s*)?(?:후|뒤)|하면|할\s*때)|(?:그\s*전에\s*)?승인을?\s*받(?:으세요|아야)/i
const readinessTarget = /\b(?:deployment|release|merge|pull request|PR)\s+readiness\b|(?:배포|릴리스|병합)[^.\n]{0,24}준비\s*(?:상태|여부)/i
const readinessAction = /\b(?:check|assess|inspect|verify|review|evaluate|report|confirm|consider)\s+(?:on\s+|[^,.\n]{1,64}\s+for\s+)?(?:(?:the|current)\s+)*(?:deployment|release|merge|pull request|PR)\s+readiness\b|\b(?:tell me|check|confirm|verify|report)\s+(?:whether|if)\s+[^,.\n]{1,96}\s+is\s+ready\s+to\s+(?:deploy|release|merge)\b|(?:배포|릴리스|병합)[^.\n]{0,24}준비\s*(?:상태|여부)(?:[^.\n]|\.(?=\S)){0,120}(?:확인|검토|평가|알려|점검)/i

function requestsReadiness(clause) {
  return readinessTarget.test(clause) || readinessAction.test(clause)
}

function routingClauses(task) {
  return task.split(/[.!?]\s+|[\r\n]+|;\s*|,?\s+(?:and\s+)?(?=then\s)|,\s*(?=이어서\s|그\s*다음\s)/i).flatMap(clause => {
    const start = clause.trim().replace(/^then\s+/i, '')
    // Keep a conditional lead and a shared negation attached to their commands.
    if (leadingApproval(start) || (!independentReview(start) && readinessAction.exec(start)?.index !== 0)) return [clause]
    for (const separator of clause.matchAll(/,\s*(?:and\s*,?\s+)?|\s+(?:and|그리고)\s+/gi)) {
      const next = clause.slice(separator.index + separator[0].length).trim()
      const condition = leadingApproval(next)
      if ((condition && introducesStep(next.slice(condition.index + condition[0].length))) ||
          readinessAction.exec(next)?.index === 0 || independentReview(next)) {
        return [clause.slice(0, separator.index), next]
      }
    }
    return [clause]
  })
}

function leadingApproval(clause) {
  const condition = deferredApproval.exec(clause)
  if (condition && /^[가-힣 ]{0,65}$/.test(clause.slice(0, condition.index))) return condition
  return null
}

function introducesStep(clause) {
  return readinessAction.test(clause) || clause.split(/,\s*/).some(independentReview)
}

function waitsForApproval(clauses, index) {
  if (deferredApproval.test(clauses[index])) return true
  const next = (clauses[index + 1] || '').trim().replace(/^(?:then\s+)?(?:please\s+)?(?:(?:wait|(?:do not|don['’]t) (?:start|proceed)(?: the audit)?)\s+(?=until\s+)|only\s+(?=(?:after|until)\s+))?/i, '')
  const condition = leadingApproval(next)
  // A following qualifier belongs to this step only when it does not introduce another action.
  if (condition && independentReview(clauses[index]) && introducesStep(next)) return false
  return !!condition && !introducesStep(next.slice(condition.index + condition[0].length))
}

function independentReview(clause) {
  const english = /^\s*(?:then\s+)?(?:(?:please|(?:can|could|would) you)\s+)*(?:independently review\b|review\s+(?:the|this|our|my)\s+(?:approved\s+)?(?:code|implementation|change|diff)\b[^.\n]{0,48}\bindependently\b|(?:conduct|perform|do)\s+(?:an?\s+)?independent\s+(?:code\s+)?review\b)/i
  const korean = /독립(?:(?:적인)?\s*(?:코드\s*)?(?:검토|리뷰)(?:를)?\s*(?:진행|수행)?|적으로[^.\n]{0,32}?(?:검토|리뷰))\s*(?:해\s*(?:주(?:세요|십시오)|줘|라)|하(?:세요|십시오|라)|부탁(?:합니다|드립니다)?)(?=$|[\s.!?,])/
  const request = clause.trim().replace(/^then\s+/i, '')
  const comma = request.indexOf(',')
  const command = comma >= 0 && deferredApproval.exec(request)?.index === 0 ? request.slice(comma + 1) : request
  return english.test(command) || korean.test(command)
}

function statusRequest(clause) {
  const approval = leadingApproval(clause.trim())
  const action = approval ? clause.trim().slice(approval.index + approval[0].length).replace(/^[\s,]+/, '') : clause
  return /^\s*(?:(?:first|please)\s+)*(?:summarize|report|check|show)\s+(?:the\s+)?(?:current\s+)?(?:(?:assignment|assigned (?:work|change)|work|change)\s+)?status\b|^\s*(?:먼저\s*)?(?:(?:현재|저장된|할당된|할당|작업|변경|진행)(?:의)?\s*)*상태(?:를|만|부터)?\s*(?:확인|요약|보고)(?:해\s*(?:주세요|주십시오|줘|라)|하(?:세요|십시오|라|고\s*$))/i.test(action)
}

function statusOnly(clauses) {
  const [first, ...rest] = clauses
  const words = clause => clause.trim().replace(/[.!?]+$/, '')
  const request = words(first).replace(/\b(?:only|just)\s+|\s+(?:only|just)$/gi, '')
  const subject = /\bstatus(?:\s+of\s+(?:this|the\s+current)\s+(?:assignment|change|work))?$|(?:확인|보고|요약)(?:해\s*(?:주세요|주십시오|줘|라)|하(?:세요|십시오|라))$/i
  const limits = /^(?:(?:keep it\s+)?read.only|(?:keep it\s+)?read.only\s+and\s+(?:do not|don['’]t)\s+(?:re)?run\s+(?:tests|checks|verification)|(?:do not|don['’]t)\s+(?:re)?run\s+(?:tests|checks|verification)|읽기\s*전용(?:입니다|으로)?|(?:검사|테스트)(?:는|를)?\s*(?:재실행|실행)하지\s*마세요)$/i
  return statusRequest(request) && subject.test(request) &&
    !/[,;]|\b(?:and|then|but)\b|그리고|그리고는|그\s*다음|이어서/i.test(request) &&
    rest.every(clause => !words(clause) || limits.test(words(clause)))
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

const dependentStep = /^\s*(?:then\b|그런\s*다음|그\s*다음|이어서)/i
const passingReview = /\bif\s+(?:(?:(?:there (?:are|is)|(?:the )?review (?:finds|reports))\s+)?no\s+(?:blocking\s+)?(?:findings?|blockers?|issues?|defects?)\b|(?:the\s+)?review\s+passes\b)|(?:문제|이상|차단\s*(?:결함|사유|항목))(?:이|가)?\s*없(?:으면|다면|을\s*때)/i
const passingAudit = /\bif\s+(?:the\s+)?audit\s+passes\b|감사(?:가|에서)?\s*(?:통과하면|문제(?:가)?\s*없으면)/i
const suppliedOnly = /\b(?:do not|don['’]t|never)\s+(?:run (?:any )?(?:shell |terminal )?commands|(?:read|open) (?:any )?files|use (?:any )?tools)\b|\buse\s+only\s+(?:the\s+)?(?:supplied|provided|pasted|attached)\s+(?:text|evidence|documents?)\b|(?:명령|도구)(?:도|을|를)?\s*(?:실행|사용)하지\s*(?:마|말)|파일(?:을|은|도)?\s*(?:읽지|열지)\s*(?:마|말)|(?:제공한|붙여넣은|첨부한)\s*(?:텍스트|내용|본문|증거|자료|문서)만\s*(?:사용|검토|보)/i

const conditionalReadiness = 'For conditional readiness,'
const assignedReview = 'Assigned independent review:'
const statusFirst = 'First run the authorized change-check resume'
const readinessEvidence = /^\s*(?:(?:use|read|open|consult)\b[^\n]{1,200}\b(?:as|for)\s+(?:(?:the|only|sole|readiness)\s+)*(?:evidence|proof)\b|(?:the\s+)?(?:readiness\s+)?(?:evidence|proof)\s*(?:[:：]|\bis\b)|for\s+(?:the\s+)?readiness(?:\s+check)?\s*,?\s+(?:use|read|open|consult)\b|(?:(?:준비\s*(?:상태\s*)?)?증거|근거)(?:는|로|\s*[:：]))/i

function readinessRoute(task, clauses, assignedAudit, firstStepHeld) {
  const proof = /\b(?:approved|artifact|candidate|revision|head|sha-?256|commit|status checks?)\b|후보|승인|해시|아티팩트|검사\s*증거/i
  const readOnly = /\bread.only\b|\b(?:do not|don't)\s+(?:deploy|publish|merge)\b|읽기\s*전용|(?:상태|여부)만|(?:배포|게시)(?:는|을)?\s*하지\s*마/i
  const advice = /^\s*(?:(?:how|what|why|explain|describe)\b|일반적인)|(?:정의|뜻|의미)를?\s*(?:알려|설명)/i
  const excluded = /\b(?:do not|don['’]t|never|skip|omit|without)\s+(?:(?:check|review|assess|verify|report|inspect|perform|run|conduct)(?:ing)?\s+)?(?:(?:a|the|any)\s+)?(?:deployment|release|merge|pull request|PR)\s+readiness\b|(?:배포|릴리스|병합)[^.\n]{0,24}준비\s*(?:상태|여부)[^.\n]{0,28}(?:하지\s*(?:마|말|않)|생략|제외|금지)/i
  const current = unquoted(task)
  if (!requestsReadiness(current) || !proof.test(current) || !readOnly.test(current) ||
      advice.test(current) || excluded.test(current)) return ''
  const sharedProhibition = clauses.some(clause => {
    const command = clause.split(/\b(?:but|instead|only|just)\b/i, 1)[0]
    return /^\s*(?:then\s+)?(?:do not|don['’]t|never)\s+/i.test(command) && readinessAction.test(command)
  })
  if (sharedProhibition) return ''
  const readinessAt = clauses.findIndex(clause => readinessAction.test(clause))
  if (readinessAt < 0) return ''
  if (clauses.slice(readinessAt + 1).some((clause, offset) =>
    readinessAction.test(clause) && (waitsForApproval(clauses, readinessAt + 1 + offset) ||
      dependentStep.test(clause) || passingReview.test(clause) || passingAudit.test(clause)))) {
    return 'Keep the readiness requests separate. Leave the deferred target and its evidence unopened. Use Delivery only for a target already authorized and independent of any unresolved step.'
  }
  const readiness = clauses[readinessAt]
  const reviews = clauses.slice(0, readinessAt + 1).map((clause, index) => ({ clause, index }))
    .filter(({ clause }) => independentReview(clause))
  const condition = (clauses[readinessAt - 1] || '') + ' ' + readiness
  const conditional = reviews.length > 0 && passingReview.test(condition)
  const followsAudit = assignedAudit && passingAudit.test(condition)
  const precedingHeld = reviews.some(({ clause, index }) =>
    waitsForApproval(clauses, index) || firstStepHeld && dependentStep.test(clause))
  if (waitsForApproval(clauses, readinessAt) ||
      (conditional || dependentStep.test(readiness)) && precedingHeld ||
      firstStepHeld && (followsAudit || dependentStep.test(readiness) && reviews.length === 0)) {
    return 'Hold readiness until the requested approval. Leave the Delivery reference and readiness evidence unopened until then. Complete the steps authorized now on their own.'
  }
  const readEvidence = 'the devflow skill and read its Delivery reference for this read-only readiness check. Resolve references/delivery.md from the loaded SKILL.md directory. Open named evidence directly before searching. Inspect supplied evidence first; stop when it answers the requested verdict. Use existing review and verification evidence. Do not restart review or rerun checks for readiness alone. Report missing evidence as HOLD.'
  if (conditional) return conditionalReadiness + ' finish the review before opening Delivery or searching for or reading its evidence, including in parallel calls. HOLD on blocking findings. Only if the review finds no blockers, load ' + readEvidence
  if (followsAudit) return 'Wait for the audit to pass before opening Delivery or searching for or reading its evidence. Only after it passes, load ' + readEvidence
  return 'Load ' + readEvidence
}

function buildHandoffRoute(task, cwd, location, hasDependentCue, reviewClauses, firstStepHeld) {
  const diagnose = /^\s*(?:diagnose|triage|investigate)\b[^.\n]{0,100}\b(?:incident|outage|breach)\b|^\s*운영[^.\n]{0,80}(?:장애|이상|신호)(?:을|를)?\s*(?:진단|조사)/i
  if (diagnose.test(task)) return 'Operational incident: load Devflow and read Change for triage. Verify authorized observations and separate causes from hypotheses. Frame an evidence-linked follow-up for approval; respect the requested read-only and write limits.'
  const continuation = /\b(?:earlier|previous|saved|resume|continue|handoff|new session)\b|앞서|이전|저장된|이어서|이어받|새\s*세션/i
  const approval = /\b(?:I approve|approved|signed off)\b|승인했|승인합니다|승인된|승인하여/i
  const build = /\b(?:implement(?:ing)?|build(?:ing)?)\s+(?:only\s+)?(?:it|the|from|this|that)\b|(?:구현|개발)(?:을|를)?\s*(?:해|진행|이어|재개|후[^.\n]{0,64}(?:검사|테스트)[^.\n]{0,16}(?:실행|수행))/i
  const verify = /\b(?:verification|check|test) (?:evidence|receipt|results?)\b|(?:검사|검증)\s*(?:증거|결과)/i.test(task) &&
    /\b(?:reuse|same inputs?|unchanged)\b|재사용|동일|입력.{0,35}같으면/i.test(task)
  const advice = /^\s*(?:how|why|explain|describe|summarize|translate)\b|(?:방법|뜻)(?:을|를)?\s*(?:알려|설명)/i
  const reviseOnly = /^\s*(?:revise|edit|update)\s+(?:the )?plan(?:\.md)?\s+only\b|(?:계획서|plan\.md)만\s*(?:개정|수정)(?:해|하(?:세요|라|십시오))/i.test(task)
  const reviewTask = unquoted(task)
  const audit = !location && !reviseOnly && preApprovalAudit(reviewTask)
  const buildDeclined = /\b(?:do not|don['’]t|never|not yet)\s+(?:implement|build)\b|\b(?:without|instead of|skip(?:ping)?)\s+(?:implement(?:ing|ation)?|build(?:ing)?)\b|\b(?:verification only|review[^.\n]{0,45}read[ -]only|read[ -]only review)\b|(?:구현|개발)(?:은|는|을|를)?\s*(?:하지|금지|없이|생략|대신)|읽기\s*전용(?:으로)?\s*(?:검토|조회)/i
  const withheldApproval = /\b(?:unapproved|(?:not|(?:have|has|had|do|does|did)n['’]t)\s+(?:yet\s+)?approved?)\b|미승인|승인(?:을|이)?\s*(?:하지|철회|취소)/i
  const ongoingDecision = /\b(?:approval[^.\n]{0,30}(?:revoked|withdrawn|rescinded)|(?:revoke[ds]?|withdrawn?|withdrew|rescind(?:ed)?)\s+(?:the |my )?approval|should (?:we|I)\s+(?:now\s+)?(?:implement|build))\b|(?:구현|개발)해도/i
  const implement = build.test(reviewTask) && !buildDeclined.test(task)
  const reviewAt = reviewClauses.findIndex((clause, index) => independentReview(clause) && !waitsForApproval(reviewClauses, index))
  const statusThenReview = reviewAt > 0 && statusRequest(reviewClauses[0])
  const decisionAfterReview = reviewClauses.some(clause =>
    !/\b(?:do not|don['’]t|never|without)\s+(?:ask|interview|get my)|(?:질문|물어보)[^.\n]{0,16}(?:하지\s*(?:마|말)|지\s*(?:마|말)|없이)/i.test(clause) &&
    /\b(?:ask me|interview me|get my (?:decision|choice))\b[^.\n]{0,120}\b(?:before|prior to)\s+(?:implementing|editing|fixing|changing)\b|(?:수정|구현|편집)\s*전(?:에)?[^.\n]{0,32}(?:질문|물어|선택|결정)[^.\n]{0,32}(?:해|받|기다려)|(?:질문|물어|선택|결정)[^.\n]{0,70}(?:수정|구현|편집)\s*전/i.test(clause))
  const buildAt = reviewClauses.findIndex(clause => build.test(clause))
  if (reviewAt >= 0 && !audit && !reviseOnly && (!implement || buildAt > reviewAt) && (!advice.test(task) || statusThenReview)) {
    const interview = decisionAfterReview
      ? ' After reporting findings, use decision-interview only for a material unresolved choice the user owns. Wait for its current answer and separate implementation authority before changing anything.' : ''
    if (location) {
      if (firstStepHeld && dependentStep.test(reviewClauses[reviewAt])) {
        return statusThenReview ? 'Hold status and dependent steps until the requested approval. Leave their evidence unopened.' :
          'Hold the dependent review until the requested approval. Leave its evidence unopened.'
      }
      const status = statusThenReview && !waitsForApproval(reviewClauses, 0)
        ? `${statusFirst} ${location.record.id} alone. Read Resume and report status from its result before review. Stop dependent work if status holds. `
        : ''
      return status + assignedReview + ' run the trusted standalone review check. After ready, load the Devflow skill if needed and read its Change reference (references/change.md) in a separate call before opening any work records or diff. Read known paths directly with file tools. Reused checks do not establish an independent review. Respect read-only and no-rerun limits.' +
        (location.record.git === null ? ' This is a Git-free assignment. Use the approved local files as the review basis.' : '') +
        assignmentRootHint(location, { stage: 'review', id: location.record.id }) + interview
    }
    if (decisionAfterReview || hasDependentCue) return 'For this independent review, load Devflow and read Change before reviewing. Respect read-only and no-rerun limits.' + interview
  }
  if (advice.test(task) || (!audit && !reviseOnly && (!continuation.test(task) || !approval.test(task) || (!implement && !verify) ||
      withheldApproval.test(task) || ongoingDecision.test(task)))) return ''

  if (location) {
    if (!verify || implement || audit || reviseOnly || !Array.isArray(location.record.verification)) return ''
    if (changeRevision(location.root, location.record)) return 'For verification only, if this request matches the local assignment, report that its document revision is still open and hold checks.'
    return 'For verification only, if this request matches the local assignment, run the trusted standalone verification check. Report HOLD or reported and stop. For ready with pending checks, load Devflow and read Resume before running them. Honor read-only and no-rerun limits. Execute only authorized run IDs using their exact standalone commands at the assignment root. Keep directory and inspection calls separate. A denied compound call does not deny the standalone command. For unchanged inputs and conditions, add the observed exitCode to the matching entries in evidence.receiptDraft and save at evidence.path using a file tool. Keep accepted checks. Report and finish without shell probes or reruns.' +
      assignmentRootHint(location, { stage: 'review', id: location.record.id, verificationOnly: true })
  }

  // A local document set is a routing signal, never an assignment or approval.
  const fallback = assignmentLocation(cwd, { blockUnknownLocal: true, includeUnassignedGitRoot: true })
  if (fallback && (!fallback.root || fallback.record)) return ''
  const root = fallback?.root || path.resolve(cwd)
  if (fallback) {
    const git = gitLocation(root)
    if (!git || !smallFile(path.join(git.own, 'HEAD'))) return ''
  }
  const changes = path.join(root, 'docs', 'changes')
  const local = strictLocalPath(changes)
  if (!local.ok || local.absent) return ''
  try {
    if (path.relative(changes, fs.realpathSync(changes)) || devflowRoot(cwd, true)) return ''
    const hasChange = fs.readdirSync(changes, { withFileTypes: true }).some(entry => entry.isDirectory() &&
      ['intent.md', 'spec.md', 'plan.md'].every(name => {
        try { return fs.lstatSync(path.join(changes, entry.name, name)).isFile() } catch { return false }
      }))
    if (!hasChange) return ''
  } catch { return '' }
  const rootHint = fallback && root !== fallback.cwd ? ` The worktree root is ${path.relative(fallback.cwd, root)} from the session directory; work paths are relative to that root.` : ''
  if (reviseOnly) return 'Local plan revision: load the devflow skill and read Change. Treat the earlier audit as evidence. Confirm the requested plan and allowed changes. Edit that plan only; do not implement, run checks, or update intent or spec. The changed plan needs fresh approval.' + rootHint
  const coverage = 'Match the full agreed contract to plan assertions per distinct runtime path. Include inputs, setup, lifetime, failures and preservation. For separate protocol dispatch, require its own probe and each agreed status, header, body and connection termination. A named case, criterion label or test command alone is insufficient. Accept equivalent assertions without adding requirements.'
  if (audit) return 'Local pre-approval audit: load the devflow skill and read Change. Compare the intent, spec and plan. ' + coverage + ' HOLD for missing agreed coverage, unresolved required decisions, or material defects in the approval scope, including proposed defaults. READY applies only to a sound approval scope. Optional proposals explicitly excluded from approval and implementation do not block it. Read-only: no writes, check execution or approval grants.' + rootHint
  const next = implement ? 'Before any write or check, verify planned coverage. ' + coverage + ' A missing material assertion is HOLD even with approval. Report the specific gap and wait for an approved revision. Do not fill it by implementing or writing tests. Confirm the saved scope and explicit approval; an old pending label alone does not invalidate it. Preserve approved documents byte-identical and record proof separately. Only an agreed mandatory pre-build audit needs an operator assignment with auditRequired and current bound READY; a local note cannot clear it. Optional audits and post-build review do not block starting. Skip the operator-only check for ordinary unassigned work. Resume after approved revision or the required assigned audit.' :
    'This is verification only. Confirm the approved scope; do not implement or revise it. Skip the operator-only change-check. Only with confirmed provenance and matching inputs, report reuse and stop. Honor read-only and no-rerun limits.'
  return 'Unassigned local handoff: load the devflow skill and read Resume first. ' + next + rootHint +
    ' Check matching trusted evidence first at the planned path (default artifacts/handoff/<id>.json) with file tools. With no receipt to compare, skip optional preflight shell and hash checks. Require an observed successful check or a receipt whose provenance the operator confirmed. Match the approved command, complete current input hashes and effective execution conditions. Missing or unverified proof needs a fresh authorized run; if execution is prohibited, report the gap. A host or shell-label change alone does not invalidate proof for the same direct invocation. For disposable scratch, confirm required access and properties rather than comparing name strings. A path-sensitive check needs matching paths. Changed or unknown required conditions, including startup warnings when asserting stderr, need fresh proof. Submit each unmet authorized plan command verbatim in its own tool call from the project root. No cd, pipes, redirects, version checks or status in that call. Respect the approved file scope. Write a receipt only when authorized. Record the exact command, observed exit, complete input hashes and effective conditions from the completed result. Hash and write separately; never rerun a check to create its receipt.'
}

function installedCheck(scope, tool) {
  let file = path.resolve(__dirname, '../bin/devflow-state')
  if (/[\r\n\x00]/.test(file)) return null
  if (process.platform === 'win32') file = file.replaceAll('\\', '/')
  const quoted = tool === 'PowerShell' ? file.replace(/['\u2018-\u201b]/g, '$&$&') : file.replaceAll("'", "'\\''")
  return `node '${quoted}' change-check ${scope.stage} ${scope.id}${scope.verificationOnly ? ' --verification-only' : ''}`
}

function assignmentRootHint({ root, cwd }, scope) {
  const base = root === cwd ? '' : ` The assignment root is ${path.relative(cwd, root)} from the session directory; work paths are relative to that root. Use absolute tool paths for files outside the session directory.`
  if (!scope) return base
  const bash = installedCheck(scope, 'Bash')
  const powershell = installedCheck(scope, 'PowerShell')
  if (!bash) return base + ' No safe installed command can be supplied for this path. Report the routing blocker and stop.'
  return base + ' Prefer the exact project/user-authorized invocation. Installed fallback only if authorized, run from this directory: ' +
    (bash === powershell ? bash : `Bash: ${bash} or PowerShell: ${powershell}`)
}

function assignedChangeContext(cwd, source) {
  if (!['startup', 'resume', 'clear', 'compact'].includes(source)) return ''
  const location = assignmentLocation(cwd)
  if (!location) return ''
  const additionalContext = source === 'startup'
    ? 'For assigned documents, implementation, status or independent review, load the devflow skill before selecting a stage. For drafting, revising or auditing documents, run its trusted stage check and read Change before opening records. For implementation, run the trusted build check before any edits.'
    : 'For a request about the local assignment, verify its current stage and reread the routed reference. For status, run the trusted resume check and read Resume before answering. Report its result without opening change records. Earlier results are history.'
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart',
    additionalContext: additionalContext + assignmentRootHint(location) } })
}

function revisionRoute(task, location, scope) {
  if (!scope || !/\b(?:edit|revise|fix|update|correct|rewrite)\b|수정|개정|고쳐|다듬|정리/i.test(task) ||
      !/\b(?:intent|spec|plan)\.md\b|의도서|사양서|계획서|초안|문서/i.test(task) ||
      startsWithPlanAudit(unquoted(task))) return ''
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit',
    additionalContext: `For this assigned document revision, load the devflow skill first. Run the trusted change-check ${scope.stage} ${scope.id} alone, then read Change. Only edit ${scope.file}. Report any needed changes to other files without editing them.` + assignmentRootHint(location, scope) } })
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
    const check = `change-check ${scope.stage} ${scope.id}`
    const installed = installedCheck(scope, name)
    allowed = Boolean(installed && request?.command === installed) ||
      (location.root === location.cwd && ['node bin/devflow-state', 'node devflow/bin/devflow-state', 'devflow-state']
        .some(tool => request?.command === `${tool} ${check}`))
  } else return ''
  return allowed ? '' : JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
    permissionDecisionReason: `Assigned document revision permits edits only to ${scope.file}. Use the trusted stage check and native file readers. Report other changes without writing them.` } })
}

// Leave time for host transport, including Claude's shorter native SessionEnd limit.
const eventBudget = { SessionStart: 19000, Stop: 14000, SessionEnd: 1350, UserPromptSubmit: 4500, PreToolUse: 4500, PostToolUse: 4500 }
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
  if (input.hook_event_name === 'PostToolUse') return reviewTurn.after(input)
  const vars = Object.fromEntries(Object.entries(providedEnv?.vars || process.env)
    .filter(([name]) => !/^GIT_(?:DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|IMPLICIT_WORK_TREE)$/i.test(name)))
  if (process.platform === 'win32') vars.NoDefaultCurrentDirectoryInExePath = '1'
  const env = { ...providedEnv, vars, run(command, args, options) {
    const timeout = Math.min(options?.timeout ?? 10000, remaining())
    if (timeout <= 0) return { code: 'ETIMEDOUT', stdout: '', stderr: '' }
    return (providedEnv || realEnv).run(command, args, { ...options, env: options?.env || vars, timeout })
  } }
  const deadline = Date.now() + remaining()
  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd()
  if (input.hook_event_name === 'UserPromptSubmit' || input.hook_event_name === 'PreToolUse') {
    const location = assignmentLocation(cwd)
    const scope = location && changeRevision(location.root, location.record)
    if (input.hook_event_name === 'UserPromptSubmit') {
      const claim = reviewTurn.begin(input, location)
      if (!claim) return promptContext('Devflow: HOLD because the review boundary could not be reserved. Leave work records unopened.')
      try {
        const task = promptBody(input.prompt)
        const current = unquoted(task)
        if (pauseRequest(current)) {
          const paused = pauseWork(env, cwd, sessionHash(input.session_id))
          if (paused) return paused
        }
        if (suppliedOnly.test(current)) return ''
        const clauses = routingClauses(current)
        if (input.session_id && location && statusOnly(clauses) && !waitsForApproval(clauses, 0)) {
          if (!reviewTurn.start(input, location, 'status', false, '', claim)) {
            return promptContext('Devflow: status HOLD because the workflow could not record its read-only boundary. Leave work records unopened.')
          }
          return promptContext('Assigned status only: load Devflow and use the authorized standalone resume status check. It reads the current status without rerunning tests or verification. Read Resume, report the result and stop. Do not open work records.' +
            assignmentRootHint(location, { stage: 'resume', id: location.record.id }))
        }
        const assignedAudit = Boolean(location && startsWithPlanAudit(current))
        const firstStepHeld = Boolean(location && (assignedAudit || statusRequest(clauses[0])) && waitsForApproval(clauses, 0))
        const revision = revisionRoute(task, location, scope)
        if (revision) return revision
        const audit = assignedAudit && (firstStepHeld
          ? 'Hold the plan audit until the requested approval. Leave its records unopened.'
          : 'Assigned pre-approval audit: load Devflow, run the standalone plan check once. HOLD: report reason and stop. Ready: open Change and returned documents directly with file tools. Skip discovery and duplicate reads. Report verdict and binding. No test runs, edits or approval grants.' +
            assignmentRootHint(location, { stage: 'plan', id: location.record.id }))
        let readiness = readinessRoute(task, clauses, assignedAudit, firstStepHeld)
        const brief = briefRoute(task)
        const review = buildHandoffRoute(task, cwd, location, Boolean(readiness || brief), clauses, firstStepHeld)
        const withStatus = review.startsWith(statusFirst)
        const conditional = readiness.startsWith(conditionalReadiness)
        if (input.session_id && review.includes(assignedReview) && (withStatus || conditional)) {
          const rawClauses = conditional ? routingClauses(task) : []
          const target = rawClauses.findIndex(clause => readinessAction.test(clause))
          const request = target < 0 ? '' : [rawClauses[target],
            ...rawClauses.slice(target + 1).filter(clause =>
              readinessEvidence.test(clause.replace(/^\s*(?:[-+*]\s+)?/, '').replace(/[*_]{2,3}/g, '')))].join('\n')
          const turn = reviewTurn.start(input, location, withStatus ? 'resume' : 'review', conditional, request, claim)
          if (!turn) return promptContext('Devflow: HOLD because the stage boundary could not be recorded. Leave work records and readiness evidence unopened.')
          if (conditional) {
            if (turn.holdReason) return promptContext(turn.holdReason)
            readiness = 'Do not search for or open Delivery or its evidence during review, even in parallel. Report the independent review first. ' +
              'Use literal reviewed file paths in Git diffs. Report HOLD for findings or an incomplete or uncertain review. End this request after the review. Check readiness only on a separate request.'
          }
        }
        const routes = [audit, review, readiness, brief].filter(Boolean)
        if (routes.length === 0) {
          const interview = questionOnlyInterview(task)
          if (!interview) return ''
          const request = unquoted(task)
          const wait = /\bwait for (?:my|our) (?:answer|reply|response|choice)\b|(?:답(?:변)?|응답|선택)(?:을|를)?\s*기다(?:려|리)/i.test(request) &&
            !/\b(?:do not|don['’]t|never)\s+wait\b|기다리지\s*(?:마|말|않)/i.test(request)
          const paused = wait ? pauseWork(env, cwd, sessionHash(input.session_id)) : ''
          if (!paused) return promptContext(interview)
          const result = JSON.parse(paused)
          return result.decision === 'block' ? paused : promptContext(`${result.hookSpecificOutput.additionalContext}\n${interview}`)
        }
        const order = routes.length === 1 ? '' : 'Follow the requested order. Complete each prerequisite before any dependent step. A hold or a request to stop for a decision prevents dependent work. These cues grant no additional authority.\n'
        return promptContext(order + routes.join('\n'))
      } finally {
        if (claim.file) reviewTurn.clear(input, location, claim)
      }
    }
    return reviewTurn.before(input, location, env, deadline) || revisionWrite(input, location, scope)
  }
  if (input.hook_event_name === 'Stop') {
    const review = reviewTurn.stop(input, assignmentLocation(cwd), env, deadline)
    if (review !== null) return review
  }
  const configured = input.hook_event_name === 'SessionEnd' ? null : devflowRoot(cwd, true)
  if (!configured && input.hook_event_name !== 'SessionEnd') {
    return input.hook_event_name === 'SessionStart' ? assignedChangeContext(cwd, input.source) : ''
  }
  if (input.hook_event_name === 'SessionStart') {
    shareSessionId(env.vars || {}, input.session_id)
    const { card: resumeCard, terminalFailure } = state()
    let card
    try {
      card = resumeCard(env, cwd, { sessionId: input.session_id || null, expectedRoot: configured })
      if (!card) card = terminalFailure('tracked workspace could not be verified')
    } catch (e) {
      card = terminalFailure(e)
    }
    return card ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: card } }) : ''
  }
  if (input.hook_event_name === 'SessionEnd') {
    try {
      reviewTurn.clear(input, assignmentLocation(cwd))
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

module.exports = { handle, localPath, main, readStdin }
