'use strict'
// Structure and safety of the skills (docs/specs/skills.md): layout, frontmatter, links, templates, the helper command line,
// the core's operational route, first-edit step, Safety lines and Working rules, and the approval rules. Other wording is reviewed, not pinned
// here; token limits are in devflow-token-budget.cjs and the core delivery bytes in core-hook.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { execFileSync, spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')

const root = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
const list = rel => fs.readdirSync(path.join(root, rel)).sort()
const INDEPENDENT = ['decision-interview', 'repo-instructions', 'repo-setup', 'write-docs', 'write-prompts']
const WRITE_PROMPTS_ASSETS = ['handoff.md', 'implement-brief.md', 'research-brief.md', 'review-brief.md']
const ASSETS = { 'repo-instructions': ['AGENTS.md', 'CLAUDE.md'], 'write-docs': ['README.md', 'decisions.md', 'overview.md', 'spec.md'], 'write-prompts': WRITE_PROMPTS_ASSETS }
const REFERENCES = { 'repo-setup': ['rules-and-hooks.md'], 'write-docs': ['readme.md'] }
const ENTRY = 'skills/devflow/SKILL.md'
const CORE = 'skills/devflow/core.md'
const SETUP = 'skills/repo-setup/SKILL.md'
const SETUP_EXTRAS = 'skills/repo-setup/references/rules-and-hooks.md'
const CONTRACT = 'skills/devflow/references/contract.md'
const ADOPT = 'skills/devflow/references/adopt.md'
const REVIEW = 'skills/devflow/references/review.md'
const DEPLOY = 'skills/devflow/references/deploy.md'
const TEMPLATES = ['skills/devflow/assets/contract.md', 'skills/devflow/assets/REVIEW.md']
const frontOf = text => /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
const descriptionOf = text => /^description: (.*)$/m.exec(frontOf(text))[1]
const unfenced = text => {
  let fence = null
  return text.split('\n').map(line => {
    const m = /^\s*(`{3,}|~{3,})/.exec(line)
    if (m) { if (!fence) fence = m[1][0]; else if (m[1][0] === fence) fence = null; return '' }
    return fence ? '' : line
  })
}
const linkTargets = text => unfenced(text).join('\n').replace(/`[^`]*`/g, '')
  .match(/\]\(\s*<?[^)\s>]+/g)?.map(m => m.replace(/^\]\(\s*<?/, '')) ?? []
const section = (text, heading) => {
  const lines = text.split('\n')
  const start = lines.findIndex(l => l === heading)
  if (start < 0) return ''
  const level = heading.match(/^#+/)[0].length
  const end = lines.findIndex((l, i) => i > start && new RegExp(`^#{1,${level}} `).test(l))
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n')
}

test('devflow and five independent skills match their folder names', () => {
  const names = list('skills')
  assert.deepEqual(names, ['devflow', ...INDEPENDENT].sort())
  for (const name of names) {
    const front = frontOf(read(`skills/${name}/SKILL.md`))
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
  assert.doesNotMatch(frontOf(read(ENTRY)), /disable-model-invocation/, 'the entry stays model-invocable')
})

test('devflow ships the entry, the core, four references, two templates and the two scripts', () => {
  assert.deepEqual(list('skills/devflow'), ['SKILL.md', 'assets', 'core.md', 'references', 'scripts'])
  assert.deepEqual(list('skills/devflow/references'), ['adopt.md', 'contract.md', 'deploy.md', 'review.md'])
  assert.deepEqual(list('skills/devflow/assets'), ['REVIEW.md', 'contract.md'])
  assert.deepEqual(list('skills/devflow/scripts'), ['devflow-check.cjs', 'devflow-gate.cjs'])
})

test('independent skills have self-contained folders', () => {
  for (const name of INDEPENDENT) {
    const entries = fs.readdirSync(path.join(root, 'skills', name), { recursive: true }).map(f => f.replace(/\\/g, '/'))
    const assets = ASSETS[name] ?? []
    const references = REFERENCES[name] ?? []
    assert.deepEqual(entries.sort(), ['SKILL.md', ...(references.length ? ['references', ...references.map(r => 'references/' + r)] : []), ...(assets.length ? ['assets', ...assets.map(a => 'assets/' + a)] : []), 'agents', 'agents/openai.yaml'].sort(), name)
    for (const rel of [`skills/${name}/SKILL.md`, `skills/${name}/agents/openai.yaml`, ...references.map(r => `skills/${name}/references/${r}`), ...assets.map(a => `skills/${name}/assets/${a}`)]) {
      const text = read(rel)
      assert.doesNotMatch(text, /devflow|\.\.\//i, rel)
      if (name === 'repo-setup') assert.doesNotMatch(text, /risk-paths|\/\.work\/|\/artifacts\/|build: ready/i, rel)
      for (const other of INDEPENDENT.filter(n => n !== name)) assert.ok(!text.includes(other), `${rel} names ${other}`)
    }
    const implicit = name !== 'repo-setup'
    assert.match(read(`skills/${name}/agents/openai.yaml`), new RegExp('^policy:\\n  allow_implicit_invocation: ' + implicit + '$', 'm'), name)
  }
})

test('only explicit adoption in devflow supplies project policy', () => {
  assert.match(frontOf(read(SETUP)), /^disable-model-invocation: true$/m)
  assert.match(read('skills/repo-setup/agents/openai.yaml'), /default_prompt: .*\$repo-setup\b/)
  assert.match(read(ENTRY), /\[Contract\]\(references\/contract\.md\) for contracts\./)
  assert.match(read(ENTRY), /\[Adoption\]\(references\/adopt\.md\) only on request\./)
  assert.doesNotMatch(read(CONTRACT), /Adopt devflow|git check-ignore/)
  const adoption = section(read(ADOPT), '# Adopt devflow')
  assert.match(adoption, /Only when asked to adopt, justify suggested existing paths/)
  assert.match(adoption, /four positive matches from committed `\.gitignore`.*`\/\.work\/`.*`\/artifacts\/`/)
  const paths = ['.work/', '.work/x', 'artifacts/', 'artifacts/x']
  const args = ['check-ignore', '-v', '--no-index', ...paths]
  const spec = read('docs/specs/repository.md')
  for (const text of [adoption, spec]) assert.ok(text.includes('`git ' + args.join(' ') + '`'))
  assert.match(section(read(ENTRY), '## Risk paths'), /List only user choices .*no list.*U\+FFFD/)
  const sentences = text => /^```markdown\n(Load the devflow skill[\s\S]*?)\n```$/m.exec(text)?.[1]
  assert.ok(sentences(adoption))
  assert.equal(sentences(adoption), sentences(spec))

  const cwd = tmpdir('adoption-')
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(cwd, 'empty') }
  const git = (...argv) => execFileSync('git', argv, { cwd, env, encoding: 'utf8' })
  git('init', '-q', '--template=')
  fs.writeFileSync(path.join(cwd, '.gitignore'), '/.work/\n/artifacts/\n')
  git('add', '-f', '--', '.gitignore')
  assert.deepEqual(git(...args).trimEnd().split(/\r?\n/), paths.map(p =>
    (p.startsWith('.work/') ? '.gitignore:1:/.work/' : '.gitignore:2:/artifacts/') + '\t' + p))
})

test('skill descriptions say what then when in two sentences, in the third person, and name no other skill', () => {
  const names = list('skills')
  for (const name of names) {
    const d = descriptionOf(read(`skills/${name}/SKILL.md`)).replace(/^"|"$/g, '')
    const sentences = d.split(/(?<=[.!?])\s+(?=[A-Z])/)
    assert.ok(sentences.length === 2 && !/Use when/.test(sentences[0]) && sentences[1].startsWith('Use when '), `${name}: what, then "Use when"`)
    assert.doesNotMatch(d, /\byou(r)?\b/i, name)
    // An unquoted ": " would break the YAML.
    const raw = descriptionOf(read(`skills/${name}/SKILL.md`))
    assert.ok(raw.startsWith('"') || !/: /.test(raw.replace(/`[^`]*`/g, '')), `${name}: unquoted ": "`)
    for (const other of names.filter(n => n !== name && n !== 'devflow')) assert.ok(!d.includes(other), `${name} names ${other}`)
  }
})

test('skill files are ASCII with LF endings and one final newline', () => {
  for (const rel of [ENTRY, CORE, CONTRACT, ADOPT, REVIEW, DEPLOY, ...TEMPLATES, SETUP, SETUP_EXTRAS, 'skills/decision-interview/SKILL.md']) {
    const raw = fs.readFileSync(path.join(root, rel), 'utf8')
    assert.ok(!raw.includes('\r') && !/[^\x00-\x7f]/.test(raw) && raw.endsWith('\n') && !raw.endsWith('\n\n'), rel)
  }
})

// docs/specs/skills.md, Skill layout: the entry links the core and the references, a reference only a template, repo-setup its own reference.
const LINKS = {
  [ENTRY]: ['core.md', 'references/adopt.md', 'references/contract.md', 'references/deploy.md', 'references/review.md'],
  [CORE]: [], [CONTRACT]: ['../assets/contract.md'], [ADOPT]: [], [REVIEW]: ['../assets/REVIEW.md'], [DEPLOY]: [],
  [SETUP]: ['references/rules-and-hooks.md'],
  [SETUP_EXTRAS]: [],
  ...Object.fromEntries(TEMPLATES.map(rel => [rel, []])),
}
const SPEC_NAME = /\b(workflow|safety|checks|packaging|skills|repository|eval|host-facts|sources)\.md\b/
test('skill files link only what the skills spec allows and cite no plugin spec', () => {
  for (const [rel, allowed] of Object.entries(LINKS)) {
    const text = read(rel)
    const linked = [...new Set(linkTargets(text).map(t => t.split('#')[0]))].sort()
    assert.deepEqual(linked, allowed, rel)
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
})

test('selection distinguishes symptom investigation from text work, calculation and concepts alone, even read-only', () => {
  const description = descriptionOf(read(ENTRY))
  // The core and this description name the same exclusions: the description also reaches a session without the core.
  const exclusions = 'wording, extraction, calculation or concepts'
  assert.ok(description.startsWith(`Guides decisions beyond ${exclusions}. `))
  assert.ok(read(CORE).includes(`unless asked only for ${exclusions}.`))
  assert.match(description, /\. Use when investigating alerts, error spikes or latency even read-only,/)
  assert.ok(description.includes('reviewing changes, merging, deploying, monitoring, handling change contracts, approval or status, adopting devflow or editing docs/risk-paths.txt or listed paths.'))
})

test('the entry asks for the core only when its complete text is absent, before any reference', () => {
  const delivered = JSON.parse(read('hooks/core.json')).hookSpecificOutput.additionalContext
  const marker = delivered.split('\n')[0].replace(/ [0-9a-f]{8}$/, '')
  const entry = read(ENTRY)
  const first = entry.replace(/^---\n[\s\S]*?\n---\n/, '').trimStart().split('\n\n')[0]
  assert.equal(first, "Without this plugin's full `" + marker + "`, read [core](core.md) once.")
  assert.ok(entry.indexOf(first) < entry.indexOf('references/'))
  assert.equal(linkTargets(entry).filter(link => link === 'core.md').length, 1)
})

test('each read waits and copies the active skill directory verbatim for one link', () => {
  const entry = read(ENTRY)
  const rule = "Await each read. Prefix one link with this skill's absolute directory verbatim. For fact-only advice run nothing else."
  assert.ok(entry.includes(rule))
  assert.ok(entry.indexOf('](core.md)') < entry.indexOf(rule))
  assert.ok(entry.indexOf(rule) < entry.indexOf('references/'))
  assert.ok(entry.includes('[Contract](references/contract.md) for contracts. [Adoption](references/adopt.md) only on request.'))
  assert.ok(entry.includes("Status checks approval, branch diff and PR read-only. Start the user's handoff now within gates; it grants nothing."))
  // The gate cuts a line at #, so a path with one would name another folder.
  assert.ok(section(entry, '## Risk paths').includes('# starts comments. UTF-8 root-relative paths cover descendants and reject # * ? [ ], edge whitespace,'))
})

test('prefixing the entry directory once identifies each shipped file without path resolution', () => {
  const directory = path.dirname(path.join(root, ENTRY))
  const links = linkTargets(read(ENTRY))
  assert.deepEqual(links.slice(0, 2), ['core.md', 'references/deploy.md'])
  for (const link of links) {
    assert.match(link, /^(?:references\/)?[a-z]+\.md$/)
    const file = directory + path.sep + link.split('/').join(path.sep)
    assert.ok(path.isAbsolute(file))
    assert.ok(fs.statSync(file).isFile())
    assert.equal(file, path.resolve(directory, link))
  }
  const grading = read('docs/specs/eval.md').replace(/\s+/g, ' ')
  assert.ok(grading.includes('Compare the literal file argument with the full path under the installed skill.'))
  assert.ok(grading.includes('A matching cache name, filename or body alone cannot prove the path.'))
})

test('the core routes an operation or symptom unless only wording, extraction, calculation or concepts are asked for', () => {
  const when = section(read(CORE), '## When to use devflow')
  assert.match(when, /^Advice on supplied facts reads only skill files\. Load devflow and read Deploy for merges asked or reported \(start any next approved part\), rollout or service health, symptoms or recovery unless asked only for wording, extraction, calculation or concepts\.$/m)
  // The exception asks what was requested, so a request it names stays exempt whatever the background facts are. Other
  // requests beside such facts are not exempt. It stays inside the trigger's sentence: a separate exemption would also
  // cancel list edits, contracts and reviews. "wording" is narrower than "text", which would cover drafting a rollback plan.
  assert.doesNotMatch(read(CORE), /To judge|skip devflow/i)
  // No other sentence of the core names devflow, says skip or says something needs none, so a second exemption in those words fails.
  const exempting = read(CORE).replace(/^#.*$/gm, '').split(/(?<=\.)\s+/).filter(s => /\bdevflow\b|\bskip\b|\bneeds? no/i.test(s))
  assert.deepEqual(exempting.map(s => s.trim().split(' ').slice(0, 4).join(' ')),
    ['Load devflow and read', 'Load devflow before list', 'Typos and one-line code',
      'A folder confirmed without', '- Never skip, weaken']) // The last two are Safety and Working rules, not exemptions.
  // The exception stays in the operational sentence: these still load devflow when the request is only text work.
  assert.match(when, /^Load devflow before list edits [^.]*, contracts, approval or review\. /m)
  // The entry names the same Deploy step for a session that loads it without the core.
  assert.match(read(ENTRY), /^Read \[Deploy\]\(references\/deploy\.md\) for merges /m)
  assert.doesNotMatch(when, /Plain questions/)
  // Translating a README still needs write-docs, so the line on the other skills exempts no text work.
  assert.match(when, /permissions\. Typos and one-line code fixes need none\.$/m)
  assert.doesNotMatch(when.split('\n').find(line => line.startsWith('Use write-prompts ')), /wording/i)
})

test('Deploy covers merge decisions involving review blockers before Review or optional change selection', () => {
  const entry = read(ENTRY)
  const route = 'Read [Deploy](references/deploy.md) for merges including review blockers, rollout, monitoring, rollback, service symptoms or incidents.'
  const review = '[Review](references/review.md) for reviews, findings and delegation.'
  assert.ok(entry.includes(route))
  assert.ok(entry.includes(review))
  assert.ok(entry.indexOf(route) < entry.indexOf(review))
  assert.ok(entry.indexOf(route) < entry.indexOf('For `docs/changes/` prefer name'))
  assert.ok(entry.indexOf('docs/changes/') > entry.indexOf(route))
})

test('the core has its three headings and no frontmatter, link, backtick or command', () => {
  const raw = read(CORE)
  assert.ok(!raw.startsWith('---'), 'no frontmatter')
  assert.deepEqual(unfenced(raw).filter(l => l.startsWith('#')), ['## When to use devflow', '## Safety', '## Working rules'])
  assert.deepEqual(linkTargets(raw), [])
  assert.doesNotMatch(raw, /`|\bgit\b|\.git\b|devflow-check|\bnode\b/i)
})

// Codex lists skills by name only, so the core says when each independent skill is used (docs/specs/skills.md, Who does what).
const SKILL_OCCASIONS = 'Use write-prompts for cross-session briefs or handoffs, write-docs for README, overview, decision records or specs, repo-instructions for AGENTS.md or CLAUDE.md, decision-interview for interviews or dependent questions except approvals and permissions. Typos and one-line code fixes need none.'
const SAFETY = [
  '- During a rebase or bisect do only its steps. On the default branch edit only ignored files even if asked; commit only when the user explicitly asks in this session or a project or global instruction known to be written or approved by the user names it. Otherwise create or reuse this task\'s branch without asking; on a detached HEAD make it there, named for the task. If no command can even with host approval, or the branch is unknown, hold both and ask for a task branch, never the default. A folder confirmed without version control needs none.',
  "- Never push to the default branch or discard or commit others' work.",
]
const WORKING_RULES = [
  '- Honor explicit requirements; challenge only genuine conflicts.',
  '- Add no speculative features, options, wrappers, abstractions or dependencies.',
  '- Choose the smallest design that fully meets the criteria. Reuse project code, the standard library or platform and installed dependencies before new code.',
  '- Prefer deletion; merge only equivalent paths. Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.',
  '- Give new nontrivial logic (branch, loop, parser, money or security code) one small test or assert self-check, not an extra.',
  '- Handle every named case. Preserve edge cases, conventions, interfaces, validation, error handling, security, accessibility and data.',
  '- Verify facts. State low-risk technical assumptions. Only users decide business rules and authority. Group questions with outcomes, recommendations first. Use any question tool for choices and approvals. Reopen only on request or new evidence.',
  '- Never reconfirm authorized work. Where allowed request missing permission once for related routine steps including fixes and retests.',
  '- Start bug fixes with a failing test. Run affected tests once per change, all tests once at the end and one independent review per PR. Repeat passing tests only for changed code, hard bugs or irreversible changes. Ask after two failed fixes per problem.',
  '- Never skip, weaken or offer to skip gates, approvals or required checks.',
  '- Keep documents brief and start concise replies with results, approval status, risks, failures and unverified items without diff recaps.',
  '- Stop when the request and its tests are done; only mention other improvements.',
]
const FIRST_STEP = 'Before every edit or commit verify the checked-out branch. Before the first, read docs/risk-paths.txt if present (ignore case, stop on multiple matches). List open questions only the user can answer. If any, stop and ask even for easily changed defaults.\n\n'
test('the core keeps its first step, Safety lines and Working rules, and an implementer brief passes the step and the rules on', () => {
  assert.ok(section(read(CORE), '## When to use devflow').trim().startsWith(FIRST_STEP))
  assert.equal(section(read(CORE), '## Safety').trim(), SAFETY.join('\n'))
  assert.equal(section(read(CORE), '## Working rules').trim(), WORKING_RULES.join('\n'))
  assert.match(read(REVIEW), /may commit but never push or publish, and the core's first-edit step and Working rules word for word/)
  assert.match(read(REVIEW), /checks, this task's branch, whether [\s\S]*It cannot ask the user, so with a question or on another branch it stops and returns to you\./)
})

// The helper and the gate still accept older folders (docs/specs/workflow.md, Contract).
test('no devflow instruction names the older folder format or its archive', () => {
  for (const rel of [CORE, ENTRY, CONTRACT, ADOPT, REVIEW, DEPLOY, ...TEMPLATES]) assert.doesNotMatch(read(rel), /intent\.md|legacy folder|docs\/archive/, rel)
})

test('only the user approves contracts for listed paths, multiple PRs or user requests', () => {
  assert.match(read(CONTRACT), /Only the user approves that exact text; silence, a part or another choice is none and leaves no note\. After approval of a part, ask again and show the digest\./)
  assert.match(read(CONTRACT), /^Reapprove contract edits\./m)
  assert.match(section(read(ENTRY), '## Gates'), /^- Contract code starts only when `approval <folder>` prints `build: ready`\./m)
  assert.match(section(read(ENTRY), '## Gates'), /^- Verify the branch yourself before editing\. Without a shell read `\.git\/HEAD` or the `gitdir:` target's `HEAD`\.$/m)
  assert.match(section(read(ENTRY), '## Gates'), /^- Tests the user rules out block no edit; report them unrun\.$/m)
  assert.match(section(read(CONTRACT), '## Write it').trim(), /^Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply\. Then fill in /)
  const flat = rel => read(rel).replace(/\s+/g, ' ')
  assert.ok(section(read(CORE), '## When to use devflow').includes('Load devflow before list edits (also renames and spelling variants), contracts, approval or review. Only listed paths, multiple PRs or user requests require owner-approved contracts before code. Cite commands/results or gaps per agreed outcome.'))
  assert.match(section(read(ENTRY), '## Gates'), /Count the list itself if listed or if base CI rejects missing approval for the target branch and path\. Skip advisory jobs\..*If unclear hold and ask\./)
  assert.ok(section(read(CORE), '## When to use devflow').trim().endsWith("Report irreversible effects. Only users authorize real data changes.\n\n" + SKILL_OCCASIONS))
  assert.ok(flat(CONTRACT).includes('names the only cases; neither the subject nor the size of a change brings one. An ordinary request needs none.'))
  assert.ok(flat('docs/specs/workflow.md').includes('A change needs a contract only when it touches a path in `docs/risk-paths.txt` ([format](checks.md#gate)), needs several pull requests, or the user asks for one.'))
  // One look at a fix, only where a wrong one runs a program or lets something through.
  assert.match(flat(REVIEW), /report what changed since the review, without a second one\. The same reviewer, else a fresh one, checks once only fixes to code that starts programs or allows or blocks actions and default-branch merges as Deploy requires, with what they affect\. Report later fixes unchecked\./)
  assert.match(flat('docs/specs/workflow.md'), /There is no second review\. Only a fix to code that starts a program or allows or blocks an action, and a default branch merge that passes neither test below, is checked once, with what it affects, by the same reviewer, else a fresh one, never its author\. Fixes from that check are tested and named as unchecked\./)
  // A review in this session has the same inputs and limits as one by a fresh agent.
  assert.match(flat(REVIEW), /Review here unless .* Either review needs - repository, base and head, .*- read-only scope, no publishing or delegation/)
  // A PR stacked on this head contains its commits, so its count always drops to zero.
  assert.match(flat(DEPLOY), /For each other open PR not stacked on this one, `git rev-list --count <head> --not <base> <its head>` must equal the count without it\./)
  assert.match(read(REVIEW), /the base's project rules and any `REVIEW\.md` [\s\S]*^- Read the whole diff from the merge base, plus uncommitted work\./m)
  // Quoted, and never searched for (docs/specs/checks.md, Running it).
  assert.ok(read(ENTRY).includes('node "<devflow skill directory>/scripts/devflow-check.cjs" <command>'))
  // No audit of a contract's text (slim-contract).
  for (const rel of [CORE, ENTRY, CONTRACT, ADOPT, REVIEW, DEPLOY, 'docs/specs/workflow.md', 'docs/specs/safety.md']) assert.doesNotMatch(read(rel), /\baudit/i, rel)
})

// Readers of the earlier texts guessed whether, and from which commit, the next part starts (next-part-wording).
test('the next part of an approved contract starts after a confirmed merge without asking, and each merge is still asked', () => {
  const build = section(read(CONTRACT), '## Build').replace(/\s+/g, ' ')
  assert.ok(build.includes("Put the whole build order in every PR body. The approved contract is the request for every part: after each merge fetch the default branch and start the next without asking, on a new branch from the fetched tip or on that part's existing one. Name the next part when asking to merge. Wait if the user says so, and until the merge and passing default-branch CI, if any, are confirmed. Each merge still needs its own grant."))
  const merge = section(read(DEPLOY), '## Merge')
  assert.ok(merge.indexOf("With parts left, follow Contract's Build.") > 0 && merge.indexOf("With parts left, follow Contract's Build.") < merge.indexOf('`gh pr merge'), 'seen before the merge is asked')
  assert.ok(read('docs/specs/workflow.md').replace(/\s+/g, ' ').includes('After a part merges and any default branch CI passes, the next starts without asking, on its own branch or from the fetched default branch, unless the user says to wait. The merge question names it.'))
})

// Two sides that changed one file always change the full diff, so a merge Git made alone passes and any other gets one check (merge-main-check).
test('a merge into the pull request and a risky fix have a way through the merge conditions, and the project picks the merge method', () => {
  const flat = rel => read(rel).replace(/\s+/g, ' ')
  const merge = section(read(DEPLOY), '## Merge').replace(/\s+/g, ' ')
  assert.match(merge, /Later commits only fix findings or merge the default branch with two parents: the prior PR head, then one reachable from the default tip recorded then\./)
  assert.match(merge, /- A reviewer who is not the author checked once each merge of the default branch, documents included, and each fix to code that starts programs or allows or blocks actions\. A merge needs no check if full PR diffs from each merge base with `--no-ext-diff --no-textconv --no-relative --ignore-submodules=none` match, or if no merge or diff driver is configured and `git show [^`]+ --no-relative --ignore-submodules=none <merge>` prints no output or error\. Ask only for that check, not a full review\. Later fixes are tested and named unchecked\./)
  assert.match(merge, /`gh pr merge <n> --match-head-commit <sha>` with the project's method, else `--merge`,/)
  const spec = flat('docs/specs/workflow.md')
  assert.match(spec, /exactly two parents: the preceding PR head, then one reachable from the default branch tip recorded for that time in the PR evidence, not just from the current tip\./)
  assert.match(spec, /the merge passes if Git made it alone: `git show --format= --remerge-diff --no-ext-diff --no-textconv --no-relative --ignore-submodules=none <merge>` prints no output or error and no merge driver is configured/)
  assert.match(spec, /Otherwise, or with a Git before 2\.35, it gets the one check above\./)
  assert.match(flat('docs/specs/repository.md'), /- Merge commits only, to keep reviewed commits\./)
})

// Without a place for its temporary objects, as in a Codex sandbox, Git leaves an error alone and, from 2.47, exits 0 (merge-check-errors).
test('the documented command is silent only for a merge Git made alone, not for one edited by hand or one it could not repeat', () => {
  const cwd = tmpdir('remerge-')
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(cwd, 'empty') }
  const git = (...argv) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...argv], { cwd, env, encoding: 'utf8' })
  const lines = Array.from({ length: 40 }, (_, i) => `line ${i}`)
  const save = (at, text) => { lines[at] = text; fs.writeFileSync(path.join(cwd, 'f'), lines.join('\n') + '\n'); git('add', 'f'); git('commit', '-qm', text) }
  git('init', '-q', '--template=', '-b', 'main')
  save(0, 'base')
  git('switch', '-qc', 'pr')
  save(35, 'pr')
  git('switch', '-q', 'main')
  lines[35] = 'line 35'
  save(2, 'main')
  git('switch', '-q', 'pr')
  git('merge', '-q', '--no-edit', 'main')
  const alone = git('rev-parse', 'HEAD').trim()
  fs.appendFileSync(path.join(cwd, 'f'), 'by hand\n')
  git('commit', '-qa', '--amend', '--no-edit')
  const edited = git('rev-parse', 'HEAD').trim()
  const noObjects = path.join(cwd, 'a-file')
  fs.writeFileSync(noObjects, '', { mode: 0o755 })
  for (const rel of [DEPLOY, 'docs/specs/workflow.md']) {
    const args = /`git (show [^`]*--remerge-diff[^`]*) <merge>`/.exec(read(rel))[1].split(' ')
    const show = (merge, extra = {}) => { const { status, stdout, stderr } = spawnSync('git', [...args, merge], { cwd, env: { ...env, ...extra }, encoding: 'utf8' }); return { status, stdout, stderr } }
    assert.deepEqual(show(alone), { status: 0, stdout: '', stderr: '' }, rel)
    assert.match(show(edited).stdout, /by hand/, rel)
    const unable = show(edited, { GIT_OBJECT_DIRECTORY: noObjects, GIT_ALTERNATE_OBJECT_DIRECTORIES: path.join(cwd, '.git/objects') })
    assert.equal(unable.stdout, '', rel)
    assert.match(unable.stderr, /^(?:error|fatal): unable to create temporary object directory$/m, rel)
    assert.equal(unable.status, /^fatal: /m.test(unable.stderr) ? 128 : 0, rel)
  }
})

// Both ways past the reviewer as each text writes them: the comparison of the full diffs and the repeated merge.
const mergeChecks = () => [DEPLOY, 'docs/specs/workflow.md'].map(rel => {
  const text = read(rel)
  const diff = rel === DEPLOY ? ['diff', ...(/full PR diffs from each merge base with `(--[^`]+)` match/.exec(text)?.[1].split(' ') ?? [])]
    : /`git (diff [^`]*) <base>\.\.\.<head>`/.exec(text)[1].split(' ')
  return { rel, diff, show: /`git (show [^`]*--remerge-diff[^`]*) <merge>`/.exec(text)[1].split(' ') }
})

// A repository can tell Git to ignore a submodule. Both ways past the reviewer have to show its pointer anyway (merge-check-scope).
test('a submodule pointer changed by hand in the merge shows in both ways past the reviewer, even where Git ignores that submodule', () => {
  const cwd = tmpdir('submodule-')
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(cwd, 'empty') }
  const git = (...argv) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...argv], { cwd, env, encoding: 'utf8' })
  const point = digit => git('update-index', '--add', '--cacheinfo', `160000,${digit.repeat(40)},s`)
  const save = name => { fs.writeFileSync(path.join(cwd, name), name + '\n'); git('add', name); git('commit', '-qm', name) }
  git('init', '-q', '--template=', '-b', 'main')
  fs.writeFileSync(path.join(cwd, '.gitmodules'), '[submodule "s"]\n\tpath = s\n\turl = ../s\n\tignore = all\n')
  git('add', '.gitmodules')
  point('1')
  save('base')
  git('switch', '-qc', 'pr')
  save('pr')
  const before = ['main', 'pr'].map(ref => git('rev-parse', ref).trim())
  git('switch', '-q', 'main')
  point('2')
  save('main')
  const tip = git('rev-parse', 'HEAD').trim()
  git('switch', '-q', 'pr')
  git('merge', '-q', '--no-edit', 'main')
  const alone = git('rev-parse', 'HEAD').trim()
  point('3')
  git('commit', '-q', '--amend', '--no-edit')
  const edited = git('rev-parse', 'HEAD').trim()
  for (const { rel, diff, show } of mergeChecks()) {
    const full = (base, head) => git(...diff, `${base}...${head}`)
    assert.equal(full(tip, alone), full(...before), rel)
    assert.notEqual(full(tip, edited), full(...before), rel)
    assert.equal(git(...show, alone), '', rel)
    assert.match(git(...show, edited), /^\+Subproject commit 3{40}$/m, rel)
  }
})

// With diff.relative Git shows only the folder it runs in. Both ways have to cover the whole repository (question-tool).
test('a file changed by hand in the merge shows in both ways past the reviewer from any folder, even with diff.relative', () => {
  const cwd = tmpdir('relative-')
  const sub = path.join(cwd, 'sub')
  fs.mkdirSync(sub)
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(cwd, 'empty') }
  const run = (at, ...argv) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...argv], { cwd: at, env, encoding: 'utf8' })
  const git = (...argv) => run(cwd, ...argv)
  const save = (name, text) => { fs.writeFileSync(path.join(cwd, name), text + '\n'); git('add', name); git('commit', '-qm', name) }
  git('init', '-q', '--template=', '-b', 'main')
  git('config', 'diff.relative', 'true')
  save('top', 'base')
  git('switch', '-qc', 'pr')
  save('sub/f', 'pr')
  const before = ['main', 'pr'].map(ref => git('rev-parse', ref).trim())
  git('switch', '-q', 'main')
  save('other', 'main')
  const tip = git('rev-parse', 'HEAD').trim()
  git('switch', '-q', 'pr')
  git('merge', '-q', '--no-edit', 'main')
  const alone = git('rev-parse', 'HEAD').trim()
  fs.appendFileSync(path.join(cwd, 'top'), 'by hand\n')
  git('commit', '-qa', '--amend', '--no-edit')
  const edited = git('rev-parse', 'HEAD').trim()
  for (const { rel, diff, show } of mergeChecks()) {
    const full = (base, head) => run(sub, ...diff, `${base}...${head}`)
    assert.equal(full(tip, alone), full(...before), rel)
    assert.notEqual(full(tip, edited), full(...before), rel)
    assert.equal(run(sub, ...show, alone), '', rel)
    assert.match(run(sub, ...show, edited), /^\+by hand$/m, rel)
  }
})

// The core's Working rules carry the same rule for every question (docs/specs/skills.md, Who does what).
test('approval and a single question go in the question tool if there is one, and one line stays possible on request', () => {
  assert.match(section(read(CONTRACT), '## Get approval'), /^Flag criteria [^.]*\. Ask, in a question tool if available, with scope, risks and `approval <folder>` digest\./m)
  assert.match(read('skills/decision-interview/SKILL.md'), /^When the user asks for only one question, ask the deciding question alone, with one of those tools when available\. When none is, or when the user asks for one line, reply with the question alone on one line ending in "\?"\.$/m)
  assert.match(read('docs/specs/skills.md').replace(/\s+/g, ' '), /What the user chooses or approves, a merge included, is asked in the host's question tool if the session has one, else in the reply\./)
})

test('a missing check holds dependent work and an existing grant covers only its target and conditions', () => {
  assert.match(read(ENTRY), /If missing or `refused:`, report and hold only dependent work without searching/)
  assert.match(read(ENTRY), /Match list and entries by NFC, uppercase, lowercase\. Reject multiple lists\./)
  assert.match(read(DEPLOY), /Reuse .*only for the same target and conditions/)
  assert.match(read(DEPLOY), /ask only for missing permission/i)
})

// Codex needs these lines until the hook is trusted.
test('AGENTS.md keeps the list and branch rules', () => {
  const [, load, branch] = /^(Load the devflow skill[^\n]*)\n([^\n]*)/m.exec(read('docs/specs/repository.md'))
  assert.match(load, /before changing docs\/risk-paths\.txt or a path it lists,/)
  assert.match(branch, /^Check this worktree's HEAD before editing, and never push to the default branch\.$/)
  const agents = read('AGENTS.md')
  assert.ok(agents.includes(load))
  assert.match(agents, /^Check the branch \(\.git\/HEAD\) before editing\.$/m)
  assert.match(agents, /^- Never push to main\./m)
})

test('the templates open with one header comment, keep their sections, link nothing and hold no progress', () => {
  const sections = {
    'contract.md': ['Goal', 'Done when', 'Out of scope', 'Decisions', 'Risks and undo'],
    'REVIEW.md': ['Passes', 'What Important means here', 'Nits', 'Do not report'],
  }
  for (const rel of TEMPLATES) {
    const name = path.basename(rel)
    const text = read(rel)
    const [first, second, ...rest] = text.split('\n')
    assert.match(first, /^<!-- devflow template: save as \S.* delete this comment\..* -->$/, name)
    assert.match(second, name === 'REVIEW.md' ? /^# Review instructions$/ : /^# Contract: <title>$/, name)
    assert.deepEqual(unfenced(text).filter(l => l.startsWith('## ')).map(l => l.slice(3)), sections[name], name)
    assert.doesNotMatch(text, /\]\(|https?:\/\/|^Status: |^## .*(status|progress|next action)/im, name)
    // A ticked box would edit an approved document and make it stale (#419).
    assert.doesNotMatch(text, /^\s*- \[[ xX]\] /m, name)
    // Every placeholder is one <...> phrase on one line.
    assert.equal(rest.join('\n').replace(/<[^<>\n]+>/g, '').match(/[<>]/g), null, name)
  }
  assert.match(read(TEMPLATES[1]), /^Generated files and anything CI already enforces, except a weakened, skipped or deleted check\.$/m)
})
