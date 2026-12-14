# Intent: Evidence-first Build and Test with a shared diagnosis reference

## Problem

- The Build text asks for a failing check before a defect fix but does not say what makes it credible, when earlier
  evidence may be reused, or that an unrelated tool error is not a red result. New behavior, refactors and documentation
  share that wording, and no rule sizes a check to the task type.
- The Test text gives every fresh independent review the whole merge-base diff and has no rule for a bounded later
  review or for checking each criterion in reverse.
- Build, Test and Maintain share no failure method, and the skill text keeps no record of failed attempts across
  handoffs.

Agents running Build, Test and Maintain, and the maintainers of those skills, are affected.

## Outcome

- Build asks for credible failing evidence for the right reason before a fix of a defect or verifiable new behavior,
  reruns the same check unchanged afterwards, and sizes checks by task type.
- Test reviews the full merge-base diff first, allows a later fresh review on a bounded delta only when it is tied to an
  adequate complete earlier review, and checks each criterion in reverse.
- One short reference gives Build, Test and Maintain the same diagnosis method for failures.

## Affected users and systems

Build, Test and Maintain skills, the optional reference `skills/devflow/references/diagnosis.md`, the budget script, the
package allowlist in `scripts/build-plugin-package.cjs`, the skills, workflow and packaging specs, and the tests that pin
them (`tests/skills.test.js`, `tests/plugin-package.test.js`, `tests/devflow-token-budget.cjs`). The [spec](spec.md) lists the
exact expectations and other consumers. The entry, Plan, Design and Deploy skills, the helper, the delegation reference,
the repository spec and every runner are not touched.

## Constraints

- Keep the seven lifecycle skills, no new skill, hook, code graph or persistence, and every current cap: stage 600,
  entry plus stage 1,300, delegation 400, documents under 5,000.
- Keep authorization, branch guards, approval gates, trust and security audits, templates, deadlines, the mandatory
  independent review, the head-specific and stale-review rules and the two-fix stop. Keep Git-free restarts working and
  every stop the text already allows.
- Build implements the smallest complete change without unrelated churn. It works directly on small or tightly coupled
  tasks and delegates isolated or clearly parallel work, with explicit roles. A role the user assigns wins, and direct
  work never replaces the mandatory independent review or fresh audit.
- The change adds no gate, state file or log: failed attempts travel in the existing report.
- Shared files: a parallel change (`small-request-routing`) also edits `docs/specs/workflow.md` and
  `tests/skills.test.js`. This change edits neither the entry nor the Plan, Design or Deploy skills, nor any clause of a
  shared file outside its own sections. It does not edit that change's branch and rebases nothing automatically.
- Committed text is public English with no private paths, raw logs or results.

## Decisions

Direction from the owner: keep the seven skills and caps, give Build and Test the evidence and review-scope rules above,
add one shared failure reference read only when a failure needs it, run offline checks only, and give any paid eval its
own approval and cap. The [spec](spec.md) holds the rule wording.

Proposals for approval (not yet decided):

- A 350-token cap for the reference (`o200k_base`), separate from the stage caps.
- The wording of the reuse, delta-review and reverse-check rules, including the full-review triggers.
- Carrying the failed-attempt record in the existing delegation report and brief, with no change to the delegation
  reference.
- Extending the package allowlist, the reference directory expectation and the link allowlist for the new file, keeping
  every old entry and guard.
- Linking the reference from Build, Test and Maintain only.

Audit: this change alters what an independent review reads, an approval and safety rule. A fresh read-only READY audit
that names the exact design digest runs on the final drafts before the combined approval question and is shown with it. A
HOLD is fixed and re-audited. Any later edit of these documents makes the audit stale.

## Open questions

None.

## Acceptance criteria

1. Build states the evidence-first rules, the reuse conditions, the task-type check sizing, the unchanged rerun and the
   direct-or-delegated rule. A skills test passes on it and fails on copies that drop a clause or add a contrary one.
2. Test states the full first review, the bounded later review with its citation and escalation, and the reverse check.
   A skills test passes on it and fails on such copies.
3. `diagnosis.md` exists, holds at most the approved cap (proposed 350 tokens), names the six steps and the per-finding
   record in the existing report, adds no storage, and is linked from Build, Test and Maintain and from no other skill
   file.
4. The budget script caps the new file and still enforces every current cap. Stages stay within 600 and entry plus each
   stage within 1,300.
5. The package build, the package test, the reference-directory expectation and the link allowlist include the new file
   with every old entry kept. The workflow, skills and packaging specs own the new rules. The README is unchanged unless
   this change makes it false.
6. Every preserved rule listed in the spec still passes its existing test. Only the exact expectation extensions of spec
   rule 7 change a test, and each keeps its old entries and pins. The two-fix stop is unchanged.
7. This change edits no entry, Plan, Design or Deploy file and no unrelated clause of a shared file. A routine
   integration rehearsal on a disposable combined copy of this branch and the parallel change runs the full test suite and
   the token budget, in addition to this branch's separate local checks. It reports every exclusion and every conflict and
   weakens no rule to resolve one; a skipped test, including a Windows skip, is not a pass. It is not a new gate.
8. `sh scripts/verify.sh` passes locally. The required CI jobs and the token budget check pass on the reviewed head. An
   unrun check is reported as unrun.

## Scope, exclusions, dependencies and permissions

In scope are the files the [plan](plan.md) names. Out of scope are the entry, Plan, Design and Deploy skills, the helper,
hooks, runners, new features, a code graph and any agent trial or paid eval. The branch is based on a local Build
branch-check hardening commit (`build-branch-check`, PR #463) that is not on main yet; integration waits for it.

The owner authorized implementation of this change locally. Integration, a push, a pull request, publishing and any paid
run each need a separate instruction. These documents are not grants. The approval of the intent and design gates, with
the audit above, still comes before implementation. No host installation or dependency install. Project Issue linkage is
optional and outside this design decision; the repository PR rules stay as they are.
