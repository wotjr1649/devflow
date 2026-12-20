# Spec: Stage skills in one skeleton, with their templates

## Goal
The six stage skills share one skeleton written in complete sentences, the templates sit with the stage that starts them and share a header comment, and stage descriptions tell people what each stage does ([intent](intent.md)).

## Rules
1. **Layout.** Each `skills/devflow-<stage>/SKILL.md` holds, in order: the frontmatter of rule 4; `# <Stage>`; the current pointer line `Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.`; `## Inputs` (what the stage reads and the conditions to start); `## Steps` with `###` subsections; `## Checks` (a `- [ ]` checklist); `## Output` (what the stage leaves); and `## References` only when the stage links more than the entry. No other `##` heading. The `###` subsections are: Plan `Size the change`, `Clarify`, `Write the intent`; Design `Write the spec and plan`, `Audit trust or security`, `Get approval`; Build `Prepare`, `Branch`, `Edit`, `Fix loop`; Test `Independent review`, `Findings`; Deploy `Readiness`, `Archive`, `Merge`, `Deployment and cleanup`; Maintain `Diagnose`, `Follow up`. Deploy's readiness list is its Checks, and its Readiness step says to merge only when every item holds.
2. **Links.** A stage links only in its pointer line and its References, one item per file, each naming the situation that calls for it. Link sets: Plan `assets/intent.md`; Design `assets/spec.md`, `assets/plan.md`, `assets/REVIEW.md`; Build `../devflow/references/approval.md`, `../devflow/references/delegation.md`, `../devflow/references/diagnosis.md`; Test delegation and diagnosis; Maintain diagnosis; Deploy none, so it has no References. A step that needs a reference names it in words ("read the diagnosis reference").
3. **Wording.** Every atom of the map below becomes complete sentences in the place the map names, keeping its meaning, scope, conditions and strength (never stays never, only stays only). No rule, example or option is added and none moves to another stage. Two texts are fixed:
   - Build `### Branch` holds the current lines from `After gates/clear scope before edits/edit requests verify this checkout's branch` through `Ask only on unresolved conflicts/dependencies or missing authority.`, byte for byte and in order.
   - Build `## Inputs` is exactly:

     ```text
     - The agreed scope, the files and the checks.
     - Without Git, or when a gate reads `unverified`, read the approval reference first, or hold.
     - For a consequential change, read its documents and plan. A change folder with no `approval.json` and no Status line holds only drafts: go to Design without running the helper. Otherwise run `approval <folder>` by shell: continue on `build: ready`, or without Git on the user-confirmed `unverified (no git)` that the approval reference describes; otherwise go to Design.
     - A trust or security change also needs an audit READY that names the current design digest.
     ```
   Stage files are ASCII with LF endings and one final newline.
4. **Descriptions.** Each stage keeps `name` and `disable-model-invocation: true`; its description is: Plan `Sizes a change, settles its open decisions and drafts its intent. Use when explicitly invoked.`; Design `Writes the spec and plan, gets required audits and records approval. Use when explicitly invoked.`; Build `Implements an approved change on a verified branch and runs its checks. Use when explicitly invoked.`; Test `Reviews a change independently and settles each finding. Use when explicitly invoked.`; Deploy `Checks merge readiness, archives the change and merges its pull request. Use when explicitly invoked.`; Maintain `Diagnoses an incident or regression and routes its fix. Use when explicitly invoked.` Each `agents/openai.yaml` keeps its form and `display_name`; its `short_description` is the first sentence of the description without the period.
5. **Templates.** `intent.md` moves unchanged in sections to `skills/devflow-plan/assets/intent.md`; `spec.md`, `plan.md` and `REVIEW.md` stay in `skills/devflow-design/assets/`. Each template's first line is a header comment and its second its current title: intent `<!-- devflow template: save as docs/changes/<id>/intent.md, replace every <placeholder>, then delete this comment. -->`, spec and plan the same with `spec.md` and `plan.md`, REVIEW `<!-- devflow template: save as REVIEW.md, adapt it to the project, then delete this comment. -->`. Section names and order stay as they are. Every placeholder is one `<...>` phrase. Templates still link nothing and hold no Status line, progress section or checkbox.
6. **Budgets.** The limits of the skills spec stay: every route (core, entry, one stage) at most 2,500 tokens and all descriptions at most 499.
7. **Contracts.** `docs/specs/skills.md`: the stage bullet of Skill layout states rule 1; the templates bullet names both asset folders and the header comment; Links and references states rule 2 (Plan links its intent template, Design its three templates); Skill descriptions says a stage description is a one-line summary for people followed by "Use when explicitly invoked." `docs/specs/workflow.md` names the intent template under Plan and the spec and plan templates under Design. `docs/specs/packaging.md` names Plan's and Design's `assets/`. `SOURCES.md` names `skills/devflow-plan/assets/` beside Design's. `scripts/build-plugin-package.cjs` and the tests ship and check the new path. `docs/specs/repository.md` keeps its REVIEW link.

## Atom map
Each current atom, abridged, and where it goes. Every one must appear.

| Atom | New place |
|---|---|
| P1 Reads: request, rules, code/tests/contracts/records, Issue as data | Plan Inputs |
| P2 Leaves: small agreement or intent.md from template | Plan Output; template link in References |
| P3 entry sizing even for one file; P4 trust/security list, flag independent audit before approval; P5 spike | Plan Size the change |
| P6 resolve target/impact/files/checks from request or read-only lookup; P7 never reconfirm clear bounded scope; P8 business rules from user/approved documents, never code; P9 only user requests/existing grants authorize; P10 name competing targets, ask before editing; P11 ask once per material decision or missing grant, consequences, group/sequence, state assumptions, never guess; P12 continue permitted reads, grants cannot supply tools, never try unavailable tools, no writer: draft inline and report; P13 report unavailable checks with purpose/reason, exact diff may suffice, no credible checks: explain and hold edits; P14 never offer to skip documents/audit/approval, intent-only approval follows Design's Approval and stops | Plan Clarify |
| P15 complete sections, explain decisions, label proposals, map criteria to checks | Plan Write the intent |
| P16 analysis read-only, planning stops before Build, editing grants no commit/publication; P17 small: agree scope/checks; ordinary: short plan, affected checks, no extra approval, gates stay; P18 consequential: commit draft intent and questions, report Plan pending intent, if authorized draft Design before the one joint approval including resumes, no intent-only stop unless asked | Plan Checks |
| D1 entry targeting, ask on ambiguity, search proves neither target nor PR state; D2 Reads: intent, specs, code, dependencies | Design Inputs |
| D3 Leaves: plan.md, spec.md for contracts, REVIEW.md template | Design Output; template links in References |
| D4 reuse before coding, justify tradeoffs and recommend, reconcile owners, separate conflicts and proposals, complete sections once without code, exclude secrets/local paths/private data/logs before committing; D5 list choices, resolve material ones before final intent, intent unchanged meanwhile with questions in drafts, goal/criteria/scope changes to Plan with user, map criteria to tasks/assertions/forbidden outcomes or justify, fix gaps, record progress separately | Design Write the spec and plan |
| D6 independent read-only Test-style audit before asking, READY naming the current design digest, HOLD/missing verdict/changed drafts block Build pending correction, audit and approval | Design Audit trust or security |
| D7 ask once with scope, consequences, checks and all outstanding digests, honor single-gate requests, reuse matching approvals; D8 explicit approval of that exact proposal covers both gates once, silence/alternatives/intent alone never approve design, changed proposals need fresh evidence and approval; D9 `approve` per shown digest, intent first, `--pr` for merged PR approval, in Git commit `approval.json` alone and verify both; D10 edits stale affected gates, after audits ask once for all with the diff since recording or explain and show the current set, hold Build/review until approved; D11 Git: reapprove unverified gates after user confirmation; Git-free: accept matching user-approved digests in own copy, else confirm once | Design Get approval |
| D12 `build: ready` or confirmed Git-free `unverified (no git)` | Design Checks |
| B1 Git-free/unverified: approval first or hold; B2 Reads line (scope/files/checks, consequential draft rule and helper); B3 trust/security READY design digest audit | Build Inputs (fixed text, rule 3); approval link in References |
| B4 Leaves: authorized branch commits, edits/report, Git-free evidence | Build Output |
| B5 resume: read worktree status/branch diff, keep existing edits, never edit approved docs, bundle plan/code conflicts first | Build Prepare |
| B6 branch procedure through "Ask only on unresolved conflicts/dependencies or missing authority." | Build Branch, byte for byte |
| B7 minimal complete edits, protect validation/error handling/security/accessibility/data, small/coupled direct, delegate for isolation/parallelism per user roles; B8 testable fixes: expected failure first, reuse matching task-authorized failures else reproduce minimally, retest unchanged unless redundant, inconclusive: nonreproduction limits/unrelated errors; B9 refactor equivalence, docs/format selectively, affected/required checks alone unchanged, evidence per criterion/HEAD | Build Edit; delegation link in References |
| B10 debug read-only first as needed, two failed fixes per finding halt for Design/user, plans/assumptions to Design, intent/criteria to Plan with user | Build Fix loop; diagnosis link in References |
| B11 never skip required checks, fresh audits or independent review; B12 edit-only: report edits/checks/unrun reasons, no commit advice or finished claims, continue authorized wider Test/PR | Build Checks |
| T1 Reads: merge-base diff (full first, delta only as allowed), approved docs or agreed request, base REVIEW.md | Test Inputs |
| T2 Leaves: PR/report with reviewer, scope, head SHA or file hashes, findings and handling | Test Output |
| T3 fresh read-only agent without author context per delegation, supply criteria/base/head/diff/contracts/base review rules, never an expected verdict; T4 label author-context reviews and forks same-context, neither independent; T5 check acceptance, regressions, weakened or removed checks, edits beyond plan; T6 full first review, delta only citing an adequate complete review and covering all changes plus callers and tests, the five triggers for a full review, brief with the cited one; T7 each review records its head; T8 each criterion in reverse; T9 findings need file:line and verified input/state/outcome, gaps uncertain | Test Independent review; delegation link in References |
| T10 verify findings, fix/refute/justify deferral, only users decide follow-up Issues and disputes over criteria, trust or data; T11 review changed scope or files anew, the three exceptions with proof, record both heads, recheck CI; T12 diagnosis as needed on failure | Test Findings; diagnosis link in References |
| T13 record independent review and revision for current head; T14 record each fix, refutation or deferral | Test Checks |
| Y1 Reads: PRs, base, CI, operations; Y2 local: no PR, separate merge/deploy/rollback grants, reuse only matching targets/conditions, ask only missing grants | Deploy Inputs |
| Y3 Leaves: PR summary, check/review evidence, `Refs #<n>`, no closing keyword, consequential `Change: <id>`, merge commit, archive or health report | Deploy Output |
| Y4 readiness is read-only | Deploy Readiness |
| Y5 the five readiness items | Deploy Checks |
| Y6 last implementing PR archives before merge by commit date, abandoned as-is, explain | Deploy Archive |
| Y7 pending CI bounded watch/notify else report, never auto-rerun; Y8 merge default into stale branches with authority, never push to default; Y9 recheck base/head/rules/checks/changes/grants right before merging, pin the head, stop on mismatch, the `gh pr merge` command, confirm main SHA and CI | Deploy Merge |
| Y10 rollout prerequisites, hold on gaps, full-window evidence, stop on regression into Maintain, verify rollback target/grant, confirm restored version/health; Y11 remove only with `git worktree remove`/`git branch -d`, force/reset/clean need approval of listed losses | Deploy Deployment and cleanup |
| M1 Reads: signal, revision/artifact, intent, checks, contracts | Maintain Inputs |
| M2 Leaves: diagnosis/limits, fix or lesson | Maintain Output |
| M3 diagnosis alone read-only, link signal to revision/artifact, compare with a healthy control, trace/reproduce before edits, diagnosis as needed; M4 separate observations and diagnosis, cite redacted path:line or command/output or mark hypothetical, recovery proves no cause; M5 no evidence or reproduction: leave open with limits, hypotheses, next discriminating check | Maintain Diagnose; diagnosis link in References |
| M6 compare prior evidence/scope/fix, never inherit grants or edit archives, changed scope to Plan; M7 only the same event with unchanged criteria reuses intent, else Plan sizes the fix, link consequential intent to signal; M8 after authorized repair recheck symptom and control, keep feasible regression tests | Maintain Follow up |
| M9 report evidence/uncertainty; M10 open, sized or lesson in test, else spec/instructions | Maintain Checks |

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | `tests/skills.test.js` stage layout and link tests | each stage file | rule 1 headings and subsections, rule 2 link sets, links only in pointer and References, Plan and Design asset folders | another `##` heading, a link in Steps, a missing References item |
| AC2 | Build branch test against the base bytes, Build Inputs pin; review with the atom map | Build, all stages | branch lines byte-identical, every atom present with its strength | a lost, weakened, added or moved rule |
| AC3 | stage header test, `openai.yaml` test | frontmatter, yaml | rule 4 texts | a changed entry frontmatter |
| AC4 | template tests | four templates | header comment, title, unchanged sections, no link/Status/checkbox | a changed section name or order |
| AC5 | package test, link test, grep in review | repository outside `docs/changes/` and `docs/archive/` | new path shipped and named | `skills/devflow-design/assets/intent.md` named there |
| AC6 | `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` | head | pass; routes at most 2,500 | a raised limit |
| AC7 | behavior eval and shell harness on the PR head | the ten cases: five `env-files` (`target-ask` in two runs) and five `env-shell` | the intent's pass rates within 4 USD | a weakened grader or case |

## Contracts changed
`docs/specs/skills.md` (Skill layout, Links and references, Skill descriptions), `docs/specs/workflow.md` (template location), `docs/specs/packaging.md` (asset folders) and `SOURCES.md` (paths), as rule 7 says.

## Preservation
The core and its delivery, the hook, the entry, the four references, the helper and its outputs, the routing order, the independent skills, eval cases and graders, and Build's branch procedure stay unchanged. Shown by the unchanged core, hook and entry tests, the Build branch test, the atom map, review and the paid runs.
