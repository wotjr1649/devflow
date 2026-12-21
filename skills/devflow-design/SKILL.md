---
name: devflow-design
description: Writes the spec and plan, gets required audits and records approval. Use when explicitly invoked.
disable-model-invocation: true
---

# Design

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

## Inputs
- The intent, the specs, the code and its dependencies.
- A search proves neither the target nor a pull request's state.

## Steps

### Write the spec and plan
- Justify each tradeoff and recommend one option.
- Reconcile the contract owners. Keep conflicts apart from proposals.
- Write `plan.md`, and `spec.md` for contracts, which records only the changes to each owning spec and never restates it. On the small path, put the contract changes in `plan.md` under `## Contract changes` and write no `spec.md`. Complete each section once, without code. Before committing, exclude secrets, local paths, private data and logs.
- List the choices. Resolve the material ones with the user before the intent is final; until then leave the intent unchanged and record the questions in the drafts. A change to the goal, the criteria or the scope goes to Plan with the user.
- When material owner decisions remain after lookup, use the decision-interview skill.
- Map each criterion to tasks, observable assertions and forbidden outcomes, or justify the omission. Fix the gaps. Record progress separately.
- When the project limits document sizes, list in `plan.md` each document the change edits with its headroom, and split or move content before approval when the change would exceed one.

### Audit trust or security
Before asking for approval of a trust or security change, get an independent read-only audit in the manner of Test. Show its READY verdict naming the current design digest from `approval <folder>`. A HOLD, a missing verdict or changed drafts block Build until they are corrected, audited and approved. Any other consequential change gets no review before approval; its one independent review is Test's.

### Get approval
- Ask once, with the scope, the consequences, the checks and every outstanding digest from `approval <folder>`. Honor a request for a single gate. Reuse approvals that match.
- The user's explicit approval of that exact proposal covers both gates once. Silence, alternatives or the intent alone cannot approve the design. A changed proposal needs fresh evidence and approval.
- Run `approve <folder> intent|design <digest> --by <approver>` for each approved digest shown, intent first; add `--pr <n>` for an approval given on a merged pull request. In Git, add `--commit` to the last `approve` so the helper commits `approval.json` alone, or commit it alone yourself, then verify both gates with `approval <folder>`. Read the `commit:` line: after `skipped` or `failed` commit by hand; after `unexpected` or `unknown` retry nothing, a manual commit included, until you have checked that no Git process you started still runs and inspected `HEAD`, the index and the record, and report the state.
- An edit to a document bound to an approval makes the affected gates stale. After the required audits, ask once for all of them with the diff since they were recorded, or explain why that history is unavailable and show the current set. Hold Build and implementation review until they are approved.

## Checks
- [ ] `approval <folder>` shows `build: ready`, or without Git the user confirmed `unverified (no git)`.

## Output
`plan.md`, and `spec.md` (or the small-path section of `plan.md`) for contracts. The REVIEW.md template.

## References
- When writing `spec.md` for contracts, outside the small path, copy the [spec template](assets/spec.md).
- When writing `plan.md`, copy the [plan template](assets/plan.md).
- When leaving the REVIEW.md template, copy the [REVIEW.md template](assets/REVIEW.md).
