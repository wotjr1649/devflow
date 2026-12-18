# Intent: Evidence-first Build and Test with a shared diagnosis reference

## Problem

- The Build text asks for a failing check before a defect fix. It does not say what makes the check credible, when
  earlier evidence may be reused, or that an unrelated tool error is no red result. New behavior, refactors and
  documentation share that wording, and no rule sizes a check to the task type.
- The Test text gives every fresh independent review the whole merge-base diff. It has no rule for a bounded later
  review or for checking each criterion in reverse.
- Build, Test and Maintain share no failure method, and the skill text keeps no record of failed attempts across
  handoffs.
- The Build text has no room under its stage cap for these rules, and it carries rare Git-free and `unverified`
  recovery details that most Build runs never use.

Agents running Build, Test and Maintain, and the maintainers of those skills, are affected.

## Outcome

- Build asks for credible failing evidence for the right reason before it fixes a defect or adds verifiable behavior,
  reruns the same check unchanged afterwards, and sizes checks by task type.
- Test reviews the full merge-base diff first, allows a later fresh review on a bounded delta only when it cites an
  adequate complete earlier review, and checks each criterion in reverse.
- One short reference gives Build, Test and Maintain the same diagnosis method for failures. It permits no fix in a
  read-only diagnosis or review and keeps each finding's failed-fix count.
- The three rare Build recovery details move unchanged into a second short reference that Build must resolve first
  whenever the work is Git-free or a gate reads `unverified`.

## Affected users and systems

Build, Test and Maintain skills, the optional reference `skills/devflow/references/diagnosis.md`, the recovery reference
`skills/devflow/references/recovery.md`, the budget script, the package allowlist in `scripts/build-plugin-package.cjs`,
the skills, workflow and packaging specs, and the tests that pin them (`tests/skills.test.js`,
`tests/plugin-package.test.js`, `tests/devflow-token-budget.cjs`). The [spec](spec.md) lists the exact expectations and
other consumers. The entry, Plan, Design and Deploy skills, the helper, the delegation reference, the repository spec
and every runner stay untouched.

## Constraints

- Keep the seven lifecycle skills and every current cap (stage 600, entry plus stage 1,300, delegation 400, documents
  under 5,000). Add no skill, hook, code graph or persistence.
- Move only the Git `unverified` re-approval, the Git-free approval provenance and the Git-free evidence restart out of
  Build, word for word. Build keeps the ordinary approval check, the READY trust audit, the small change that needs no
  document gate, every branch guard, the two-fix stop and the normal evidence and review rules.
- Keep every rule the spec's [Preservation](spec.md#preservation) section lists, including the two-fix stop and
  Git-free restarts.
- Build implements the smallest complete change without unrelated churn. It works directly on small or tightly coupled
  tasks and delegates isolated or clearly parallel work, with explicit roles. A role the user assigns wins, and direct
  work never replaces the mandatory independent review or fresh audit.
- The change adds no gate, state file or log. Failed attempts travel in the existing report.
- A parallel change, `small-request-routing`, also edits `docs/specs/workflow.md` and `tests/skills.test.js`. This
  change edits no entry, Plan, Design or Deploy skill and no clause of a shared file outside its own sections. It
  leaves that change's branch alone and rebases nothing automatically.
- Committed text is public English with no private paths, raw logs or results.

## Decisions

The owner decided to keep the seven skills and caps, give Build and Test the evidence and review-scope rules above, add
one shared failure reference that is read only when a failure needs it, run offline checks only, and give any paid eval
its own approval and cap. The [spec](spec.md) holds the rule wording.

The following proposals await approval and are not yet decided.

- A 350-token cap for the reference (`o200k_base`), separate from the stage caps.
- The wording of the reuse, delta-review and reverse-check rules, including the full-review triggers.
- Carrying the failed-attempt record in the existing delegation report and brief, with no change to the delegation
  reference.
- Limiting the fix step of the diagnosis reference to tasks that allow edits.
- Moving the three rare Build recovery details to `references/recovery.md` (plain, link-free, one hop, proposed
  180-token cap), which Build links on one mandatory conditional line and resolves before it applies the Git-free
  fallback or decides any edit.
- Extending the package allowlist, the reference directory expectation and the link allowlist for the new files, keeping
  every old entry and guard, and moving only the three direct recovery text checks and the existing rerun mutation from
  Build to the shipped reference.
- Linking the diagnosis reference from Build, Test and Maintain only, and the recovery reference from Build only.

This change alters what an independent review reads, which is an approval and safety rule. A fresh read-only READY audit
that names the exact design digest runs on the final drafts before the combined approval question and is shown with it.
A HOLD is fixed and re-audited. Any later edit of these documents makes the audit stale.

## Open questions

None.

## Acceptance criteria

1. Build states the evidence-first rules, the reuse conditions, the task-type check sizing, the unchanged rerun and the
   direct-or-delegated rule. A skills test passes on it and fails on copies that drop a clause or add a contrary one.
2. Test states the full first review, the bounded later review with its citation and escalation, and the reverse check.
   A skills test passes on it and fails on such copies.
3. `diagnosis.md` exists and holds at most the approved cap (proposed 350 tokens). It names the six steps and the
   per-finding record in the existing report, adds no storage, and is linked from Build, Test and Maintain and from no
   other skill file. It permits a fix only where the task allows edits and keeps each finding's failed-fix count.
4. The budget script caps both new files (proposed 350 and 180 tokens) and still enforces every current cap. Stages stay
   within 600 and entry plus each stage within 1,300.
5. The package build, the package test, the reference-directory expectation and the link allowlist include both new
   files with every old entry kept. The workflow, skills and packaging specs own the new rules. The README stays
   unchanged unless this change makes it false.
6. Every preserved rule listed in the spec still passes its existing test. Only the exact expectation extensions of spec
   rule 7 and the move of the three recovery pins of spec rule 9 change a test, and each keeps its old entries and pins.
   The two-fix stop is unchanged.
7. This change edits no entry, Plan, Design or Deploy file and no unrelated clause of a shared file. A routine
   integration rehearsal on a disposable combined copy of this branch and the parallel change runs the full test suite
   and the token budget, in addition to this branch's separate local checks. It reports every exclusion and conflict
   and weakens no rule to resolve one. It counts a skipped test, including a Windows skip, as skipped. It adds no gate.
8. `sh scripts/verify.sh` passes locally. The required CI jobs and the token budget check pass on the reviewed head. An
   unrun check is reported as unrun.
9. `recovery.md` exists as a plain, link-free reference of at most the approved cap (proposed 180 tokens) that holds the
   three moved details word for word. Build links it on one conditional line and resolves it before any Git-free
   fallback or edit decision when the work is Git-free or a gate reads `unverified`, and keeps every other guard. Tests
   read the exact shipped reference and fail on an omitted, wrong, misplaced or conditionless link, a dropped guard, a
   missing file and an altered detail.

## Scope, exclusions, dependencies and permissions

In scope are the files the [plan](plan.md) names. Out of scope are the untouched files above, hooks, new features, a
code graph and any agent trial or paid eval. The branch is based on a local Build branch-check hardening commit
(`build-branch-check`, PR #463) that is not on main yet. Integration waits for it.

The owner authorized implementation of this change locally. Integration, a push, a pull request, publishing and any paid
run each need a separate instruction, and these documents grant none of them. The approval of the intent and design
gates and the audit above still come before implementation. No host installation or dependency install is part of this
change. Project Issue linkage is optional and outside this design decision. The repository PR rules stay as they are.
