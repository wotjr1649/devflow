---
name: devflow-design
description: "Runs devflow's Design stage: spec, plan, audits and approval. Use when the user runs this command."
disable-model-invocation: true
---

# Design

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.

Reads: the approved intent, owning specs (`docs/specs/` or the project's equivalent), the code and dependencies involved.
Leaves: `spec.md` when contracts change and `plan.md`, from [spec](assets/spec.md) and [plan](assets/plan.md), each
approved by the user; [REVIEW.md](assets/REVIEW.md) is a template for a project's review rules.

## Spec and plan

- Before new code, search the repository and its dependencies for a helper or pattern to reuse; record what is reused
  or why not. For a material choice, compare viable alternatives with trade-offs and a recommendation.
- Spec: rules, a criterion-to-assertion table (input, expected effect, what must not happen), contracts changed,
  preservation. One fact in one place.
- Plan: files and order, interfaces, commands with expected assertions, risks and undo. No code bodies, no results.
- Reconcile intent, spec and plan with owning specs; tell a proposed contract change from a contradiction. Every
  criterion maps to a task and an assertion.
- Committed documents hold only publishable text: no secrets, local absolute paths, raw logs or private content. Check
  before the first commit, since history keeps it.

## Trust or security

An independent read-only audit, briefed like a Test review, of intent, spec and plan must return READY on the current approved hashes
before Build. HOLD, a missing verdict or a content change holds Build until fixed, re-audited and re-approved.

## Approval

After the user approves the committed content of named documents in the conversation:
1. Replace each Status line with `Status: approved <YYYY-MM-DD> by <approver> (chat); sha256 <hex>`; `PR #<n>`
   replaces `chat` when approval is merging that PR. The hash covers the file without its Status line, line endings
   LF, for example `grep -v '^Status: ' <file> | tr -d '\r' | sha256sum`.
2. Run `approval` on the files; every one must report `approved`. Fix and rerun until it does.
3. Commit the Status lines alone.

An edit after approval makes the file `stale`: dependent work and affected audits hold until the user approves again.

## Exit

- [ ] Needed documents approved per `approval`; a trust or security change has a current READY audit.
