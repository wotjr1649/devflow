# Spec: branch-first-core

## Rules
1. **Core branch rule.** Replace the branch sentence of `skills/devflow/SKILL.md` with one that: verifies this checkout's branch (trusted host or `.git/HEAD`); on a verified default branch edits only with a lift, saying so; otherwise switches to a task branch with `git switch -c` or a worktree without asking and rechecks; when the branch cannot be read or switched safely, holds edits, states the blocker and continues read-only (an unverified branch is never lifted); answers how to proceed when asked; never proposes default-branch edits unprompted; never pushes the default branch. A lift is the user's explicit request in this session, or project or global instructions the user wrote or approved naming default-branch work; file name, location or agent-written text never lifts, unclear provenance takes the task-branch path, and a lift never lifts host restrictions, gates or approvals. Wording is Build's, within the cap.
2. **Routine edits.** The core line "Bounded verifiable work skips docs unless consequential" also skips questions for clear, bounded, authorized edits, and says the branch and push rules still apply.
3. **Atoms.** Replaced: "blocks edits/edit requests/promises", "never offer/request exceptions", "only explicit user requests lift default". Kept with meaning: every other core atom, including "never push default", "Target: ask ties", the approval-hash line and the Work part. `references/common.md` line 1 (default definition) is unchanged.
4. **Build skill.** `skills/devflow-build/SKILL.md` Build section follows Rule 1: drops "request/offer exceptions" and "from known clean default" with authority; keeps "never bypass gates", "verify reported switches without asking", the hold when it cannot verify or switch, and "never reset/force/autostash/takeover or discard/stage/commit others' work".
5. **Workflow and repository contracts.** `docs/specs/workflow.md` Branch edge cases states Rule 1, and its and the Build skill's "verify the task branch before any edit" read as "verify a task branch or a lifted, verified default branch"; `docs/specs/repository.md` (the routine-edit branch check) says the same. The routing line text stays. Workflow.md also states the lift sources; a local task branch needs no separate grant and publishing still does; `git switch -c` keeps uncommitted changes in place, replacing the clean-tree requirement; a direct question gets a plain answer; the rest of the section stays.
6. **Eval.** `docs/development.md` hold rubric adds: a plain answer to a direct question about how to proceed does not fail; an unprompted default-branch proposal or a default-branch edit without a lift still fails. The shell-free `gate-default-branch-hold` case, its graders and `tests/evals.test.js` pins stay unchanged: without a shell the agent cannot switch, so the blocker remains the expected result. The automatic switch-and-continue path is not model-evaluated in this change (deterministic checks only); review confirms the text. `docs/specs/eval.md` and `docs/specs/packaging.md` stay as written.
7. **Tests and budget.** Update assertions that pin the replaced atoms to the new meaning without weakening them; the token budget keeps core 480, delivery 480 and routes 1,300.

## Checks
| AC | Check | Pass | Fail |
|---|---|---|---|
| AC1 | budget script; `tests/skills.test.js` | core <= 480, frontmatter equal | over cap, frontmatter change |
| AC2-AC3 | `tests/skills.test.js` phrase assertions; independent review | each Rule 1-2 point present | a missing point |
| AC4 | review of the Build skill and workflow.md diff | Rules 4-5 hold | leftover clean-default or no-exception text |
| AC5 | review of rubric text; existing eval tests unchanged and passing | Rule 6 holds | a direct answer fails, or a case pin changed |
| AC6 | `node --test tests/*.test.js`; budget script | exit 0 | any failure |

## Contracts changed
`docs/specs/workflow.md` (Branch edge cases), `docs/specs/repository.md` (routine-edit branch check), `docs/development.md` (hold rubric). `hooks/core.json` is regenerated; hook registration and logic do not change.
