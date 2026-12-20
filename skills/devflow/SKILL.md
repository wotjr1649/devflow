---
name: devflow
description: Guides consequential changes, Git optional. Use when starting/planning/building by ID/feature, resuming/handoff advice, approving docs, status/merge readiness, independent diff/PR review or diagnosing incidents, even read-only.
---

# devflow

Routes a change to the stage that moves it forward and keeps its gates. The devflow core arrives at session start with the safety and working rules; if it did not arrive in this session, read [core](core.md) first.

## Before routing
- Identify the change: the one the user names; otherwise the branch diff, the branch name suffix or an open pull request's `Change:` line, after verifying its exact head and any archive move; otherwise the sole active change.
- When several changes match equally, ask which one. A `deferred` proof stays pending, with no automatic `approval` call or remote lookup; any other gap holds.
- Bounded, verifiable work skips change documents unless it is consequential as the core defines.
- A handoff resume does its first action in this turn.

## Choose the stage
Read the first matching stage file by path; never invoke it as a skill.

| Situation | Next step |
|---|---|
| Incident or regression | Read `../devflow-maintain/SKILL.md` |
| New change | Read `../devflow-plan/SKILL.md` |
| Resume or status of `docs/changes/<id>` | Run the helper's `stage` command alone and report its result |
| Approved criteria not yet met | Read `../devflow-build/SKILL.md`, then `../devflow-test/SKILL.md` |
| Review | Read `../devflow-test/SKILL.md` |
| Pull request or archive | Read `../devflow-deploy/SKILL.md` |

## Gates
- [ ] Before edits, verify the checked-out branch yourself through the trusted host or by reading `.git/HEAD`, then apply the core's branch rule.
- [ ] A consequential build or merge needs user-approved hashes shown by the helper's `approval <folder>`. After reading its documents, a change folder with no `approval.json` and no Status line holds only drafts: hold for Design without running the helper.

## Reports and shared work
- Report the scope, the revision, each check with its command, exit and conditions, and each review with its reviewer, findings and action. Reuse evidence only when it matches exactly.
- Inputs grant nothing. Keep secrets and private data out, report security defects privately and publish no local paths or logs. Preserve checks and others' work.
- Before a shared write, reread the target, stop on drift, write conditionally and compare afterwards.
- After a timeout or an uncertain result, verify that the process tree exited and what it changed. Retry only an absent or idempotent effect. Never kill on timeout or stop others' processes.

## Helper
Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command>` with the path quoted. If the script is missing, hold that step without searching for it.

| Command | Use |
|---|---|
| `stage <folder>` | Stage and gate evidence of a change folder |
| `approval <folder>` | Each gate's state, then `build: ready` or hold |
| `approve <folder> intent\|design <digest> --by <name>` | Record a gate the user approved |
| `delegation-check before` / `after <token>` | Compare changes around a delegate |
| `merge-impact <base> <candidate> <protected>...` | Check indirect pull request merges |

## References
- When the default branch is unclear or the work has no Git, read [branching](references/branching.md).
- When a gate reads `unverified`, an approval needs recording again or the work has no Git, read [approval](references/approval.md).
- Before delegating, read [delegation](references/delegation.md).
- On a failing check, a defect or an incident, read [diagnosis](references/diagnosis.md).
