'use strict'
// Independent skills ship with the plugin but stay outside the lifecycle (docs/design/current-decisions.md, Independent skills):
// the lifecycle never names them and they never mention devflow, so either side can change without the other (#124).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const root = path.join(__dirname, '..')
const INDEPENDENT = ['agent-instruction-design', 'audit-prompts', 'decision-interview', 'write-prompts']
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8')
const files = dir => fs.readdirSync(path.join(root, dir), { recursive: true })
  .map(f => path.join(dir, f)).filter(f => f.endsWith('.md'))

test('every skill names itself after its folder', () => {
  for (const name of fs.readdirSync(path.join(root, 'skills'))) {
    const front = read(`skills/${name}/SKILL.md`).split('---')[1]
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
})

test('independent skills ship as SKILL.md and agents/openai.yaml without mentioning devflow', () => {
  for (const name of INDEPENDENT) {
    const entries = fs.readdirSync(path.join(root, 'skills', name), { recursive: true }).map(f => f.replace(/\\/g, '/'))
    assert.deepEqual(entries.sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'], name)
    for (const rel of [`skills/${name}/SKILL.md`, `skills/${name}/agents/openai.yaml`])
      assert.doesNotMatch(read(rel), /devflow|\.devflow\.json|\.\.\//i, rel)
  }
})

test('the lifecycle references and specs do not name the independent skills', () => {
  const lifecycle = [...files('docs/specs'), ...files('skills/devflow')]
  for (const rel of lifecycle)
    for (const name of INDEPENDENT) assert.ok(!read(rel).includes(name), `${rel} names ${name}`)
})

// Structure rules of docs/specs/documents.md (Skill descriptions, Skill references, Size budgets) and the values
// shared between the specs and the devflow skill. Each test ends with a counterexample the check must reject.
const SKILL = 'skills/devflow'
const REFS = `${SKILL}/references`
const refNames = () => fs.readdirSync(path.join(root, REFS)).filter(f => f.endsWith('.md'))
const skillFiles = () => [`${SKILL}/SKILL.md`, ...refNames().map(n => `${REFS}/${n}`)]
const lines = text => text.split('\n')
// Markdown link targets: the part inside (...) of [text](...), without title text.
const linkTargets = text => [...text.matchAll(/\]\(([^)\s]+)[^)]*\)/g)].map(m => m[1])
const refLinks = text => linkTargets(text).filter(t => /(^|\/)references\//.test(t)).map(t => t.split('#')[0])
const descriptionOf = text => text.split('---')[1].match(/^description: (.*)$/m)[1]
const tokens = text => text.length / 4
// Sentence ends are ". " and a final ".".
const sentenceCount = d => (d.match(/\. /g) || []).length + (d.endsWith('.') ? 1 : 0)
// An unquoted ": " breaks a YAML plain scalar; backtick spans are not scanned and a quoted value is a different scalar.
const plainColon = d => !/^["']/.test(d) && /: /.test(d.replace(/`[^`]*`/g, ''))
const doneWhenOk = text => {
  const ls = lines(text)
  const i = ls.findIndex(l => l.startsWith('# '))
  const next = ls.slice(i + 1).find(l => l.trim() !== '')
  return i >= 0 && next !== undefined && next.startsWith('Done when')
}
const contentsOk = text => {
  const ls = lines(text)
  return ls.length <= 100 || ls.slice(0, 12).some(l => l.startsWith('Contents'))
}
const isReferenceOrAgentsLink = t => /^(\.\/)?[\w-]+\.md(#|$)/.test(t) || /(^|\/)references\//.test(t) || /(^|\/)agents\//.test(t)

test('devflow: SKILL.md links the eight references, each link names a file, and only references/ sits beside SKILL.md', () => {
  const names = refNames()
  assert.deepEqual(names.sort(), ['build.md', 'delegation.md', 'deploy.md', 'design.md', 'maintain.md', 'plan.md', 'resume.md', 'test.md'])
  const router = read(`${SKILL}/SKILL.md`)
  const linked = refLinks(router)
  const missing = ls => ls.filter(l => !names.includes(l.replace(/^.*references\//, '')))
  for (const n of names) assert.ok(linked.includes(`references/${n}`), `SKILL.md does not link references/${n}`)
  assert.deepEqual(missing(linked), [], 'SKILL.md links a reference that does not exist')
  assert.deepEqual(fs.readdirSync(path.join(root, SKILL)).sort(), ['SKILL.md', 'references'])
  assert.deepEqual(missing(['references/gone.md']), ['references/gone.md'], 'counterexample')
  assert.match(descriptionOf(router), /PR, merge or deployment readiness/)
  assert.match(router, /\]\(references\/deploy\.md\)[^\n]*PR, merge or deployment readiness, read-only/,
    'all read-only readiness checks use Deploy')
})

test('devflow retains the tracked start, acceptance evidence and publication protections', () => {
  const skill = read('skills/devflow/SKILL.md')
  const plan = read(`${REFS}/plan.md`)
  const build = read(`${REFS}/build.md`)
  const test = read(`${REFS}/test.md`)
  const delivery = read(`${REFS}/deploy.md`)
  assert.match(skill, /Ready build: Resume first, approved edits/)
  assert.match(skill, /Reuse proven success.*Run authorized affected\/unproven checks verbatim, alone/)
  assert.match(plan, /match Issue scope, pass baseline/)
  assert.match(build, /Direct runs\/targeted tests prove criteria; others stay open/i)
  assert.match(build, /Log cmd\/rev\/scope\/exit\/hashes\/conditions\. Edit assigned rev by approval only\./)
  assert.match(read(`${REFS}/delegation.md`), /deps\/tests need approval/)
  assert.match(test, /independent read-only reviewers.*BASE\/head\/diff\/attempts\/dirty\+ignored inputs\/contracts, no verdict/)
  assert.match(delivery, /Publish reviewed secret-free summaries only; omit raw prompts\/logs\/private paths/)
})

test('devflow stage references carry the adopted stage practices (#319)', () => {
  const ref = n => read(`${REFS}/${n}.md`)
  assert.match(ref('plan'), /\n## Clarify\nAsk unresolved operator decisions one at a time; explain what each changes\./)
  assert.match(ref('plan'), /State nonblocking assumptions; never assume away required decisions/)
  assert.match(ref('design'), /compare viable alternatives with trade-offs and a recommendation/)
  assert.match(ref('design'), /Before approval, reconcile intent\/spec\/plan with owning contracts; tell proposed contract changes from unresolved contradictions\./)
  assert.match(ref('build'), /Read the whole approved plan before build; report material conflicts together\./)
  assert.match(ref('build'), /Approved artifact edits hold dependent work until reapproved; renew affected audits\./)
  assert.match(ref('build'), /New regression assertions must detect the original defect\./)
  assert.match(ref('test'), /Report applicable evals, outcomes and unrun reasons\./)
  assert.match(ref('test'), /REVIEW\.md when present: pinned base in Git, approved snapshot otherwise; review its proposed edits separately/)
  assert.match(ref('maintain'), /Bind signals to affected revisions\/artifacts; separate observation from diagnosis; propose or reuse a linked intent\./)
  assert.match(ref('maintain'), /Prefer test\/lint lessons, else the owning rule or note; remove only redundant non-safety instructions\./)
})

test('Deploy refreshes and verifies protected PR ancestry before readiness or merge', () => {
  const delivery = read(`${REFS}/deploy.md`)
  assert.match(delivery, /before ready\/merge, refresh hosted base\/head\/merge\/protected heads\/rules\/CI\/approvals\/threads/)
  assert.match(delivery, /Run `merge-impact` for protected PRs\. HOLD unless ready\./)
  assert.match(delivery, /Pin head\. Approved method only\./)
  assert.match(delivery, /^# Deploy\n\nDone when [^\n]*read back[^\n]*\n[\s\S]*\n## Cleanup\n[^\n]*\. Read back\.\n$/)
})

test('devflow: a reference links no other reference and no agents/ file', () => {
  for (const n of refNames())
    assert.deepEqual(linkTargets(read(`${REFS}/${n}`)).filter(isReferenceOrAgentsLink), [], `${n} links a reference or agents/`)
  assert.ok(['other.md', 'references/x.md', '../agents/a.yaml', 'b.md#c'].every(isReferenceOrAgentsLink), 'counterexample')
  assert.ok(!['#anchor', 'https://example.com/a.md'].some(isReferenceOrAgentsLink), 'allowed targets')
})

// The skill works from its own folder (#138): every local link resolves inside skills/devflow, and no sentence cites a
// plugin spec by file name. The user's own docs/design/current-decisions.md is a project path, not a plugin file. The
// card's bin/devflow-state is a runtime part named in prose, not a link. Role text lives in the skill's Delegation reference
// (#157), and the plugin ships no agent definitions (#159).
const SPEC_NAME = /\b(lifecycle|orchestration|ledger|issues|repository|documents|eval|hooks|credentials|host-facts|sources|overview)\.md\b/
const localTargets = text => [
  ...[...text.matchAll(/\]\(\s*<([^>]*)>/g)].map(m => m[1]),
  ...linkTargets(text).filter(t => !t.startsWith('<')),
  ...[...text.matchAll(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)/gm)].map(m => m[1]),
// A URL scheme has two or more letters; a drive letter (C:) or file: is a local path and is checked.
].filter(t => !(/^[a-z][a-z+.-]+:/i.test(t) && !/^file:/i.test(t)) && !t.startsWith('#'))
const escapes = (rel, target) => {
  let t
  try { t = decodeURIComponent(target.split('#')[0]) } catch { return true }
  if (t.includes('\\')) return true
  const abs = path.resolve(path.dirname(path.join(root, rel)), t)
  return !abs.startsWith(path.join(root, SKILL) + path.sep) || !fs.existsSync(abs)
}

test('devflow: every local link stays inside skills/devflow and no text cites a plugin spec by name', () => {
  for (const rel of skillFiles()) {
    const text = read(rel)
    for (const t of localTargets(text)) assert.ok(!escapes(rel, t), `${rel} links ${t} outside the skill or to nothing`)
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
  const from = `${SKILL}/SKILL.md`
  const bad = ['../../docs/specs/lifecycle.md', 'references\\plan.md', 'references/gone.md', '%2E%2E/%2E%2E/README.md',
    'C:\\repo\\agents\\reviewer.md', 'C:/repo/agents/reviewer.md', 'file:///repo/agents/reviewer.md']
  assert.deepEqual(localTargets('[w](C:/x.md) [f](file:///x.md) [u](https://e.org)'), ['C:/x.md', 'file:///x.md'])
  for (const t of bad) assert.ok(escapes(from, t), `counterexample: ${t}`)
  assert.deepEqual(localTargets('[a](<../x.md>) [c](https://e.org/z.md) [d](#e)\n[b]: ../y.md'), ['../x.md', '../y.md'])
  assert.ok(!escapes(from, 'references/plan.md#start'), 'a reference with an anchor is inside')
  assert.match('see lifecycle.md', SPEC_NAME, 'counterexample: prose citation')
  assert.doesNotMatch("the project's docs/design/current-decisions.md", SPEC_NAME, 'a project path is allowed')
})

test('devflow: a reference opens with "Done when" and a long one has Contents in its first 12 lines', () => {
  for (const n of refNames()) {
    const text = read(`${REFS}/${n}`)
    assert.ok(doneWhenOk(text), `${n}: the first line after the title must start with "Done when"`)
    assert.ok(contentsOk(text), `${n}: over 100 lines needs a "Contents" line within the first 12`)
  }
  assert.ok(!doneWhenOk('# T\n\nIntro\n'), 'counterexample: no Done when')
  assert.ok(!contentsOk('# T\n' + 'x\n'.repeat(120)), 'counterexample: no Contents')
})

test('size budgets: the project AGENTS.md stays about one page (under 1,200 tokens, characters / 4)', () => {
  assert.ok(tokens(read('AGENTS.md')) < 1200, 'AGENTS.md is over 1,200 tokens (characters / 4)')
})

test('size budgets: SKILL.md under 500 lines; SKILL.md, references and specs under 5,000 tokens (characters / 4)', () => {
  assert.ok(lines(read(`${SKILL}/SKILL.md`)).length < 500, 'SKILL.md has 500 lines or more')
  for (const rel of [...skillFiles(), ...files('docs/specs')])
    assert.ok(tokens(read(rel)) < 5000, `${rel} is over 5,000 tokens (characters / 4)`)
  assert.ok(tokens('x'.repeat(20000)) >= 5000, 'counterexample')
})

test('skill descriptions: devflow has at most two sentences and names no independent skill; no plain scalar has ": "', () => {
  const d = descriptionOf(read(`${SKILL}/SKILL.md`))
  assert.ok(sentenceCount(d) <= 2, `devflow description has ${sentenceCount(d)} sentences`)
  for (const name of INDEPENDENT) assert.ok(!d.includes(name), `devflow description names ${name}`)
  for (const name of fs.readdirSync(path.join(root, 'skills')))
    assert.ok(!plainColon(descriptionOf(read(`skills/${name}/SKILL.md`))), `${name}: unquoted ": " in description`)
  assert.equal(sentenceCount('A. B. C.'), 3, 'counterexample: sentences')
  assert.ok(plainColon('Does x: and y.'), 'counterexample: colon')
  assert.ok(!plainColon('Does `x: y` well.'), 'a colon inside backticks is fine')
})

// A quoted label: Korean words, optionally ending in an ASCII part after a slash (`브랜치/PR`).
const LABEL = /[가-힣][가-힣/ ]*(?:[가-힣]|\/[A-Za-z]+):|[가-힣]:/g

// The headings and labels devflow-state parses (#150): the interface the tool and Issue spec must keep, checked against the parsers
// themselves. Other template labels are the skill's to use or not, but any it quotes must be one issues.md defines.
const { PARSERS, main: stateMain } = require(path.join(root, 'bin/devflow-state'))
const PARSED = [['## 현재 상태', PARSERS.STATE_HEADING, '## 현재 상태'], ['- 단계:', PARSERS.PROTECTED, '- 단계: build'],
  ['- 브랜치/PR:', PARSERS.BRANCH_LINE, '- 브랜치/PR: feat/1-x'], ['- 다음 행동:', PARSERS.PROTECTED, '- 다음 행동: x'],
  ['- 막힘:', PARSERS.PROTECTED, '- 막힘: 없음'], ['### Checkpoint', PARSERS.CHECKPOINT_HEAD, '### Checkpoint build — x']]

test('Issue spec and tool help carry parsed labels; the skill quotes only defined labels', () => {
  for (const [l, re, sample] of PARSED) assert.match(sample, re, `devflow-state no longer parses "${l}"; update PARSED`)
  assert.doesNotMatch('- 상태: x', PARSERS.PROTECTED, 'counterexample')
  const issues = read('docs/specs/issues.md')
  const template = ['단계', '브랜치/PR', '완료', '다음 행동', '막힘', '최신 체크포인트', '변경', '검증', '결정', '다음']
  for (const l of template) assert.ok(issues.includes(`- ${l}:`), `issues.md lacks "- ${l}:"`)
  assert.ok(issues.includes('남음:'), 'issues.md lacks 남음:')
  const allowed = new Set([...template, '남음'])
  const help = stateMain([], () => '').out
  for (const [label] of PARSED) {
    assert.ok(issues.includes(label), `issues.md lacks "${label}", which devflow-state parses`)
    assert.ok(help.includes(label), `tool help lacks "${label}", which devflow-state parses`)
  }
  const quoted = skillFiles().flatMap(rel =>
    [...read(rel).matchAll(LABEL)].map(m => [rel, m[0].slice(0, -1)]))
  for (const [rel, l] of quoted) assert.ok(allowed.has(l), `${rel} quotes "${l}:" which issues.md does not define`)
  assert.ok(!allowed.has('상태'), 'counterexample')
  const labelsIn = text => [...text.matchAll(LABEL)].map(m => m[0].slice(0, -1))
  assert.deepEqual(labelsIn('- 브랜치/PR: main'), ['브랜치/PR'], 'the branch label is matched whole')
  assert.ok(!allowed.has(labelsIn('- 브랜치/MR: main')[0]), 'counterexample: a wrong branch label')
})

test('devflow-state: every command a reference or SKILL.md names appears in the usage text', () => {
  const run = spawnSync('node', [path.join(root, 'bin/devflow-state')], { encoding: 'utf8', env: { PATH: process.env.PATH } })
  const usage = run.stdout + run.stderr
  assert.match(usage, /usage: devflow-state/, 'usage text not printed')
  // A command starts a usage line (two spaces) or follows "| "; prose such as "never read as state" does not count.
  const inUsage = c => new RegExp(`(^ {2}|\\| )${c.replace(/ /g, '\\s+')}([^\\w-]|$)`, 'm').test(usage)
  const named = new Map()
  for (const rel of skillFiles())
    for (const [, span] of read(rel).matchAll(/`([^`\n]+)`/g)) {
      const m = span.match(/^devflow-state ([a-z][a-z-]*(?: (?:add|list))?)/) ||
        span.match(/^([a-z][a-z-]*(?: (?:add|list))?) <(?:n|issue|parent)>/)
      if (m) named.set(m[1], rel)
    }
  // The tools rely on these two: the Stop hook waits while `running` lists work, and only `mode` makes a run unattended.
  for (const c of ['running', 'mode'])
    assert.ok(named.has(c), `expected the skill text to name ${c} with an Issue argument or devflow-state`)
  const spans = skillFiles().flatMap(rel => [...read(rel).matchAll(/`([^`\n]+)`/g)].map(m => m[1]))
  assert.ok(spans.some(x => /^running <(?:n|issue)> add\b/.test(x)), 'the skill must say to record background work with running <issue> add')
  // #150: the usage text shows the labels the state block and checkpoint use, so the skill can point to it.
  for (const l of ['- 단계:', '- 브랜치/PR:', '- 완료:', '- 다음 행동:', '- 막힘:', '- 최신 체크포인트:', '- 변경:', '- 검증:', '- 결정:', '- 다음:'])
    assert.ok(usage.includes(l), `usage lacks ${l}`)
  for (const [c, rel] of named) assert.ok(inUsage(c), `${rel} names "${c}", which the usage text lacks`)
  assert.ok(!inUsage('frobnicate'), 'counterexample')
  assert.ok(!inUsage('never'), 'a prose word is not a command')
})

// The Build reference owns the execution modes (#138); the Delegation reference owns the roles and their defaults (#157). A Claude cell names
// a role defined there, and a mode is M and a number.
test('delegation specifies scoped edits, independent review and reported outcomes', () => {
  const change = read(`${REFS}/delegation.md`)
  const review = read(`${REFS}/test.md`)
  for (const n of ['plan.md', 'design.md', 'build.md', 'test.md', 'deploy.md', 'maintain.md'])
    assert.doesNotMatch(read(`${REFS}/${n}`), /(?:\bmodel:\s*(?!inherit\b)[\w.-]+|\bgpt-\d|\b(?:haiku|sonnet|opus)\b)/i, n)
  assert.match(change, /host defaults for model and effort unless the user/)
  assert.doesNotMatch(change, /(?:\bmodel:\s*(?!inherit\b)[\w.-]+|\bgpt-\d|\b(?:haiku|sonnet|opus)\b)/i)
  assert.match(change, /edit only assigned files and run stated checks/i)
  for (const status of ['DONE', 'DONE_WITH_CONCERNS', 'NEEDS_DECISION', 'BLOCKED']) assert.ok(change.includes('`' + status + '`'))
  assert.match(review, /independent read-only reviewers/)
  assert.match(review, /task acceptance and preservation of existing behavior and checks separately/)
  assert.match(change, /executed proof and limits/)
})

test('the reviewer brief names the worktree, branch, BASE and head to review (#274)', () => {
  assert.match(read(`${REFS}/test.md`), /\n## Review\nBrief independent read-only reviewers\/M1\+ verifiers: criteria\/cmd\/worktree\/branch\/BASE\/head\/diff\//)
})

test('delegated implementation reports a blocked check after at most two fixes (#161)', () => {
  const change = read(`${REFS}/delegation.md`)
  assert.match(change, /Implementer brief: edit only assigned files and run stated checks; never delete or weaken tests;/)
  assert.match(change, /Implementer brief:.*≤2 total fixes\/delegation after first failure\. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`/)
  assert.match(change, /attempts, executed proof and limits/)
})

test('Codex subagents start without the parent conversation in both the spec and the delegation reference (#126)', () => {
  const row = read('docs/specs/orchestration.md').split('\n').find(line => line.startsWith('| Delegated agents |'))
  assert.match(row, /fork_turns: "none"/)
  const delegation = read(`${SKILL}/references/delegation.md`)
  assert.match(delegation, /`fork_turns: "none"`/)
})

test('all execution modes keep their ledger identifiers', () => {
  const texts = skillFiles().map(read)
  const modeLines = text => [...text.split('\n## Execution modes\n')[1]?.split('\n## ')[0].matchAll(/^(\w+):/gm) ?? []].map(m => m[1])
  const modes = texts.flatMap(modeLines)
  for (const mode of ['M0', 'M1', 'M2', 'M3']) assert.ok(modes.includes(mode), `missing execution mode ${mode}`)
  assert.ok(modes.every(m => /^M\d+$/.test(m)), `modes: ${modes}`)
  assert.deepEqual(modeLines('x\n## Execution modes\nM7: y.\nSet runMode.\n## Next\nM8: z.\n'), ['M7'], 'mode lines are found under their heading')
})

test('Issue-tracked plans live in committed change folders, and the Design reference says where (#323)', () => {
  const design = read(`${REFS}/design.md`)
  assert.match(design, /Tracked plan\/spec go in `docs\/changes\/<id>\/` \(Issue: `i<n>-<branch slug>`, Issue owns intent; else `intent\.md`; assigned Issue: `intent\.md` is the approval snapshot, reconcile\+reapprove after Issue intent edits\)\./)
  assert.match(design, /Committed docs: publishable text only, reviewed before first commit; private material in artifacts\/ledger\./)
  assert.match(design, /inputs \(no Git: REVIEW\.md sha256 if present\)/)
  assert.match(design, /expected assertions\/evidence links, no results\./)
  assert.doesNotMatch(design, /private proof/)
  const documents = read('docs/specs/documents.md')
  assert.match(documents, /^\| plan \| [^|]+ \| `plan\.md` in the change folder \|/m)
  assert.match(documents, /^## Change folders$/m)
  assert.match(documents, /approval snapshot `change-check` binds/)
  assert.match(documents, /A plan keeps commands, expected assertions and evidence links, never executed results or\nmeasurements/)
  assert.match(read('docs/specs/assigned-changes.md'), /the Issue body still\nowns the intent and `intent\.md` is the approval snapshot/)
  for (const rel of [...files('docs/specs'), 'AGENTS.md']) {
    assert.doesNotMatch(read(rel), /Issue-tracked plans are private|`docs\/plans\/` for tracked work|private for Issue-tracked work|ignores `\/docs\/changes\/`/, rel)
  }
  assert.doesNotMatch(read('docs/specs/assigned-changes.md'), /A session does not create a new ID's directory/)
})

// A recognized-pattern check, not a publication guarantee: leaks() knows selected shapes (local paths under common
// roots, credential forms), and publication review before the first commit stays the rule (docs/specs/documents.md).
test('committed change folders contain none of the public filter\'s recognized leak patterns (#323)', () => {
  const { leaks } = require('../bin/devflow-state')
  const docs = fs.existsSync(path.join(root, 'docs/changes')) ? files('docs/changes') : []
  for (const rel of docs) assert.deepEqual(leaks(read(rel)), [], rel)
  assert.ok(leaks('evidence in ' + ['', 'home', 'me', 'run.log'].join('/')).length, 'a local absolute path is caught')
})
