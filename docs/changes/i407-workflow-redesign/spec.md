# Spec: Workflow redesign without work memory

Status: draft

## Goal

devflow guides a software change through the six stages of the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) with committed artifacts,
and stores or injects no work memory. Intent: Issue #407.

## Rules

### 1. Stages and artifacts

- The stages are Plan, Design, Build, Test, Deploy and Maintain. Each stage ends with a committed artifact the next
  stage reads. A change uses only the stages it needs.
- A small change (named files and checks, no shared contract) needs no documents: the request, the diff, the check
  output and the PR carry it.
- A consequential change (a shared contract, architecture, several components, trust or security) gets a change folder
  `docs/changes/<id>/`, where `<id>` is a lowercase kebab slug not used by an active or archived folder. It holds
  `intent.md`, `plan.md`, and `spec.md` when contracts change, from the templates the skill ships. A project
  that keeps these documents elsewhere names the location in its AGENTS.md or CLAUDE.md.
- Each of these documents has `Status: draft` or `Status: approved` on the line after its title. They hold no other
  status, progress, next action or log; results go to the PR.
- Only the user approves. The agent sets `approved` when the user approves in the conversation or merges a PR that
  sets it. The commit that sets it names who approved, when and how, for example
  `Approve <id> intent, spec and plan (owner, 2026-12-09, chat)`. A content edit to an approved document returns it
  to `draft` in the same commit unless the user approves that edit.
- The PR that completes a change moves its folder to `docs/changes/archive/<id>/` and settled contracts into
  `docs/specs/`.
- Without Git, approval is the Status line plus the user's words in the conversation, and file sha256 hashes stand in
  for commits.

### 2. Stage determination

The stage is worked out for each request and never stored.

1. Target: the change the user names; otherwise the active folder the current branch's diff touches; otherwise the
   only active folder. When several remain and the choice matters, ask once.
2. Gate from the evidence:

| Evidence | Ready work |
|---|---|
| No intent, or intent is draft | Plan |
| Intent approved; spec (when needed) or plan missing or draft | Design |
| Plan approved; implementation not merged | Build, then Test on the diff |
| PR open | Test (independent review) or Deploy readiness |
| PR merged | Deploy: archive, release when the user asks |
| Incident or regression signal | Maintain, ending in a new intent |

3. The request chooses the work and the table only gates it: Build on a change folder needs an approved plan, and a
   review reports findings without editing.

### 3. No work memory

- devflow writes and reads no progress, next-action, handoff, session, checkpoint or ledger record, in files, Issues or
  comments.
- A status or "continue" request is answered from the artifacts, the working tree, Git and the PR, with the target from
  the user or rule 2.
- devflow names no memory tool and requires none.

### 4. Issues and pull requests

- An Issue is optional. The intent links it (`Issue: #<n>`) and PR text uses `Refs #<n>`. devflow defines no Issue
  body format, state block, checkpoint or close rule; Issue writes happen on request with the host's GitHub tools.
- The PR is the audit record: summary, the checks run with their results, review findings and how each was handled.

### 5. Hooks and session start

The plugin ships no hooks and adds nothing at session start; hosts route to the skills by their descriptions. The
trigger eval measures routing, and a miss rate above the eval contract's threshold reopens this rule.

### 6. Skills

- `devflow` entry: when it applies, the stage table, artifact rules, safety boundaries and links to the stage files.
  Body under 450 `o200k_base` tokens.
- Six explicit-only stage skills `devflow-plan` to `devflow-maintain`, each under 600 tokens, read by path from the
  entry or run as commands. `devflow-resume` is removed.
- `references/delegation.md`: brief contents, fresh-context review and the before-and-after check.
- `decision-interview`, `write-prompts` and `agent-instruction-design` stay. Their text is rewritten to the rules
  below with their behavior unchanged.
- All skill text follows [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices):
  third-person what-and-when descriptions, only what the model lacks, one-level references, one default with an
  escape hatch, and a checklist for a multi-step gate.

### 7. Safety checks

`delegation-check before|after` and `merge-impact` move to a helper shipped inside the devflow skill directory and
called by a path relative to the loaded SKILL.md. Their verdicts, refusals and output stay as today without Issue,
ledger, profile or session coupling. The helper is never found by searching the repository.

### 8. Removed

`bin/devflow-state` apart from the two checks; `hooks/`; `.devflow.json` and `init`; the resume card; the Issue
protocol; the ledger; assigned changes and `change-check`; `devflow-resume`; `references/assigned-change.md`;
modes, pause, continuation and session registration.

### 9. Kept safety rules

Act within the user's authority; keep secrets and private data out of model-visible output and public text; preserve
work the session did not make; reuse a check result only when its command, assertions, inputs and conditions match;
after a timeout, establish what ran before retrying; never call self-review independent; never weaken a check to pass;
keep reviews read-only; never push to the default branch.

### 10. Versioning

Integration PRs keep 0.15.1. 0.16.0 is set only on the user's release instruction; 1.0 is a separate decision.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| No session hooks | tests/plugin-package.test.js | built package | no `hooks/`, no `hooks` key in either manifest | ship `bin/devflow-state` |
| Flow without memory | tests/skills.test.js | skill files | stage table, Status rule and change folder rule present | ledger, checkpoint, card or state-block terms; a memory tool's name |
| Status line | tests/skills.test.js | templates | second line of each is `Status: draft` | progress or next-action sections |
| Checks kept | tests/devflow-check.test.js | the existing delegation-check and merge-impact scenarios | same verdicts and exit codes | Issue, ledger or profile reads |
| Machinery removed | tests/plugin-package.test.js, tests/links.test.js | tree and package | removed paths absent, links resolve | — |
| Budgets | tests/devflow-token-budget.cjs | entry, stage files, AGENTS.md | under the new caps | — |
| Gate | CI and `.githooks/pre-push` | the verify script | passes on the required CI jobs | read `.devflow.json` |
| Routing | evals/trigger | trigger cases | rate recorded against the eval contract's threshold | — |
| Review | each PR | — | independent review evidence in the PR body | self-review called independent |

## Contracts changed

- New: `docs/specs/workflow.md` (rules 1 to 5), `safety.md` (rule 9, the still-valid parts of credentials and
  orchestration), `checks.md` (rule 7), `packaging.md` (layout, manifests, distribution and release).
- Rewritten: `skills.md`, `eval.md`, `repository.md`.
- Removed: `cards`, `ledger`, `issues`, `assigned-changes`, `change-evidence`, `profile`, `hooks`,
  `credentials`, `documents`, `lifecycle`, `orchestration`, `release` (each folded into the files above where
  still valid).
- Also rewritten: `docs/design/overview.md`, `docs/design/current-decisions.md`, `README.md`, `AGENTS.md`,
  `docs/development.md`, `SOURCES.md`, `distribution/README.md`, `docs/policies.md`.

## Preservation

- The two safety checks keep their behavior, shown by the ported scenarios.
- The package build stays reproducible (`tests/plugin-package.test.js`); `bin/devflow-stage` moves to `scripts/`
  with its tests.
- The closing-keyword check, temporary-directory cleanup and process stdio handling of the remaining helper keep their
  tests.
