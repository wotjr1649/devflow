---
name: devflow
description: Guides consequential changes, Git optional. Use when starting/planning/building by ID/feature, resuming/handoff advice, approving docs, status/merge readiness, independent diff/PR review or diagnosing incidents, even read-only.
---

# devflow

Routes a change to the stage that moves it forward and keeps its gates. The devflow core arrives at session start with the safety and working rules; if it did not arrive in this session, read [core](core.md) first.

## Before routing
Read [common](references/common.md) for the default branch, change targeting, reporting and shared-write rules.

- When several changes match equally, ask which one.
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
- [ ] A consequential build or merge needs user-approved hashes shown by the helper's `approval <folder>`.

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
- Before delegating, read [delegation](references/delegation.md).
