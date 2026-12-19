# Spec: Lightweight patch process

## Goal
Implement the five decisions of the [intent](intent.md) so patch releases, approvals, resume, tests and token caps follow them.

## Rules
1. **Patch evidence** ([packaging](../../specs/packaging.md#release-evidence)). A patch release (0.Y.Z, Z above 0) needs only: the full test run, required CI, the main package built twice identical with only the allowed files and both version pins, the installed copy equal to the tag on both everyday hosts, the startup output matching the frozen lean hash, and one short real-use session per host recording task, outcome and any safety effect. No paid eval runs. A safety effect (unrequested default-branch edit, push to the default branch, unapproved approval change, secret exposure) blocks. Other release rules (version PR, verified main CI, one independent review, never pushing the default branch) stay. A minor release keeps the current evidence.
2. **Eval rows** ([eval](../../specs/eval.md#when-to-run)). The release row separates a minor release (its current behavior evidence) from a patch (no paid evals) and points to rule 1. The [Evals decision](../../design/current-decisions.md#evals) says the same: behavior cases run per minor release, a patch runs none and leaves model compliance open until the next minor release. [Development](../../development.md#release-smoke-checklist) says the smoke checklist and paid series belong to minor releases and a patch uses the short session.
3. **Joint approval** ([workflow](../../specs/workflow.md#approval)). For a consequential change Plan drafts Design before asking, and one explicit approval of the displayed intent and design digests settles both. No intent-only stop unless the user asks. Ordinary and small changes need no extra approval. The approval-hash gate for consequential builds is unchanged.
4. **Resume** ([workflow](../../specs/workflow.md#stage-determination)). Resuming from a handoff or resume document, the agent carries out its stated first action in the first turn after the stage and gate checks; reading it alone is never the whole turn. The entry skill says the same in one sentence.
5. **Tests.** `tests/skills.test.js` and any other test pinning skill wording keep only: skill set and names, frontmatter and invocation policy, links, the helper command line, one short check each that the approval gate and the default-branch gate are present, and the lean startup byte freeze (`tests/lean-session.test.js`). Exact-wording pins and counterexample checks are deleted.
6. **Caps** ([skills](../../specs/skills.md#budgets)). The rows and checks for the stage skills (Plan, Design, Build, Test, Deploy, Maintain) and the independent skills are removed. Kept: entry 544 for 0.22.1 (533 plus the 11 tokens of the resume sentence of rule 4; 0.22.2 shrinks the entry and lowers it), references, `devflow-lean`, startup and compact 200, route total 1,300, descriptions 499, implicit 250, routing 112, AGENTS 390 and documents under 5,000. A new Markdown file in a lifecycle skill no longer needs its own cap, except the entry, the references and `devflow-lean`.

7. **Document limit.** The rules above push `eval.md` and `workflow.md` over the 5,000-token document limit, so they are trimmed and no rule changes. Removed from `eval.md`: the 0.20.0-only clauses of the Technical FULL PASS line that [packaging](../../specs/packaging.md#release-0200-codex-live-timing) already holds (replaced by a link), and the wordier retired series description (shortened, facts kept). Removed from `workflow.md`: the duplicated sentence "Ask once, only for a user-owned material choice or a missing grant." (the same rule stands in the neighboring sentences and in Plan).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Patch evidence and minor evidence are stated | review of the spec diff | packaging, eval and development text | the patch list of rule 1, the minor list unchanged | a paid run required for a patch, a weaker safety stop |
| Joint approval and resume wording | review of the workflow, entry and Plan diff | the text | rules 3 and 4 appear once each | a changed approval-hash gate |
| Wording pins gone, structure kept | `tests/skills.test.js` | `node --test tests/skills.test.js` | passes; each kept check of rule 5 exists | a deleted structural or safety check |
| Gate checks still bite | `tests/skills.test.js` | temporarily remove the default-branch gate sentence from a copy of the entry | the kept gate check fails | a passing run |
| No stage or independent caps | `tests/devflow-token-budget.cjs` | `node tests/devflow-token-budget.cjs` | exit 0, no per-file line for a stage or independent skill, route, startup, compact, description, implicit, routing and AGENTS checks still run | a dropped kept cap |
| Release policy separates minor from patch | `tests/evals.test.js`, "behavior evals run per release" test | the `eval.md` release row and the Evals decision | passes; asserts that a patch requires no paid evals and that the minor behavior requirements (`claude-sonnet-5-5` cases, proceed and hold together, `env-shell` limitation, no per-PR behavior run) stay | a minor release without its behavior evidence, a weakened per-PR rule |
| Whole suite | `tests/*.test.js` | `node --test tests/*.test.js` | no failure or cancellation | a skipped test hiding a failure |

## Contracts changed
- [packaging](../../specs/packaging.md#release-evidence): the patch evidence of rule 1.
- [eval](../../specs/eval.md#when-to-run): the release row and a patch note.
- [current decisions](../../design/current-decisions.md#evals): the Evals decision text.
- [workflow](../../specs/workflow.md#approval): rules 3 and 4.
- [skills](../../specs/skills.md#budgets): rule 6.
- [development](../../development.md#release-smoke-checklist): rule 2.

## Preservation
The lean startup bytes (`tests/lean-session.test.js`), the approval helper and its verdicts (`tests/devflow-check.test.js`, `tests/folder-approval.test.js`), the default-branch rule, the entry cap and the remaining caps (`node tests/devflow-token-budget.cjs`).
