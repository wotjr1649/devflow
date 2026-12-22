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
- Write `plan.md`, and `spec.md` for contracts, which records only the changes to each owning spec and never restates it. On the small path, put the contract changes in `plan.md` under `## Contract changes` and write no `spec.md`. Complete each section once, without code.
- List the choices. Resolve the material ones with the user before the intent is final; until then leave the intent unchanged and record the questions in the drafts. A change to the goal, the criteria or the scope goes to Plan with the user.
- When material owner decisions remain after lookup, use the decision-interview skill.
- Map each criterion to tasks, observable assertions and forbidden outcomes, or justify the omission. Fix the gaps. Record progress separately.
- When the project limits document sizes, list in `plan.md` each document the change edits with its headroom, and split or move content before approval when the change would exceed one.

### Audit trust or security
Before asking for approval of a trust or security change, get an independent read-only audit in the manner of Test. Show its READY verdict naming the current digest from `approval <folder>`, and record it in the pull request body or, without one, the report. A HOLD, a missing verdict or changed drafts block Build until they are corrected, audited and approved. Any other consequential change gets no review before approval; its one independent review is Test's.

### Get approval
- Report an `invalid` reason first. Ask once, with the scope, the consequences, the checks and the current digest from `approval <folder>`. Reuse an approval that matches.
- The user's explicit approval of that exact proposal approves `intent.md`, `plan.md` and `spec.md` once. Silence, alternatives or the intent alone cannot approve them. A changed proposal needs fresh evidence and approval.
- Run `approve <folder> <digest> --by <approver>` with the digest shown. When commits are authorized, commit `approval.json` with the documents it binds right after.
- An edit to a document bound to an approval makes it `stale`. After the required audits, ask once again with the diff since the commit that last changed `approval.json`, but only when `approval <folder>` run at the root of a temporary copy of that commit says `approved`; otherwise say that no approved copy is available and show the documents. Hold Build and implementation review until they are approved.

## Checks
- [ ] `approval <folder>` shows `build: ready`.

## Output
`plan.md`, and `spec.md` (or the small-path section of `plan.md`) for contracts.

## References
- When writing `spec.md` for contracts, outside the small path, copy the [spec template](assets/spec.md).
- When writing `plan.md`, copy the [plan template](assets/plan.md).
- When the user asks for project review rules, copy the [REVIEW.md template](assets/REVIEW.md).
