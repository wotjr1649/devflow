# Spec: Evidence-first Build and Test with a shared diagnosis reference

## Goal

Implement the [intent](intent.md) with sharper Build evidence rules, a narrower Test review scope and one short
diagnosis method and one recovery reference for rare Build details, within the existing caps. The wording below is
proposed until the owner approves it.

## Rules

1. Build carries these rules in its own text and does not depend on a spec at run time.
   - A defect or verifiable new behavior needs a credible check that fails for the expected reason before the fix. Keep
     the check proportional and use the smallest reproduction that shows the failure.
   - Earlier evidence is reused only when the earlier run was permitted for this task and its failure facts, inputs,
     assertions and applicable conditions (revision, environment) are the same. Otherwise run the smallest
     reproduction. A pass counts only for the head it ran on. Without Git, the restart rule of the recovery
     reference (rule 9) applies ([workflow](../../specs/workflow.md#issues-pull-requests-and-evidence)).
   - After the fix, rerun the same check unchanged. A redundant rerun never blocks. A tool or environment error
     unrelated to the criterion gives no red or green result.
   - A defect that does not reproduce is reported with its limits and is no pass. A stop the text already allows stays.
   - A refactor runs a behavior-preservation check. Documentation and format changes run focused checks.
   - Widen affected checks by task and run every required check at the mandated points. Keep the conditions of each
     evidence record and weaken no test.
   - Implement the smallest complete change without unrelated churn. Work directly on small or tightly coupled tasks
     and delegate isolated work or a clear parallel gain, with explicit roles. A role the user assigns wins. Direct
     work never replaces the independent review or a required fresh audit.
   - When the work is Git-free or a gate reads `unverified`, resolve the recovery reference
     (`skills/devflow/references/recovery.md`) before applying the Git-free fallback or deciding any edit. A missing
     shell never means Git-free.
   - On a failure, read the diagnosis reference (`skills/devflow/references/diagnosis.md`) as needed.
2. Test carries these rules in its own text.
   - The first independent review reads the full merge-base diff.
   - A later fresh review may read a delta only if it cites an earlier complete review judged adequate (reviewer, scope,
     base, reviewed head or file hashes, evidence conditions) and covers every change since that revision plus
     affected callers and tests. A scope or contract change, a changed REVIEW.md, a different base, an evidence gap or
     an uncitable earlier review makes it full. Every existing full-scope trigger stays.
   - Each review records its own head. The stale-review rules, the independent-review requirement and the audit gates
     are unchanged.
   - Check each criterion in reverse for the forbidden outcome, the boundary and the omitted effect.
   - On a failure, read the diagnosis reference as needed.
3. Maintain keeps incident and prevention ownership and reads the diagnosis reference as needed.
4. `skills/devflow/references/diagnosis.md` is a plain reference with no frontmatter and at most the approved cap
   (proposed 350 `o200k_base` tokens) counted by the budget script. It holds these items in order.
   - a minimal reproduction compared with a good control
   - one falsifiable hypothesis
   - a check that tells the hypothesis from its rivals
   - the minimal fix, only where the task allows edits, then verification with the same check. A read-only diagnosis or
     review stops at the verified diagnosis or finding and makes no fix
   - each failed attempt recorded per finding in the existing report and kept when work moves to another worker, with
     no new file, store or log
   - the existing stop after two failed fixes of one finding, counted per finding and not reset by a change of worker

   It links no other reference and carries no emphasis wording.
5. Each of the three stage files links the diagnosis reference with one line and no other skill file links it. Only
   Build links the recovery reference. No new skill, hook, code graph or persistence exists. The delegation reference is
   unchanged.
6. `tests/devflow-token-budget.cjs` gains the caps of both references and keeps every other cap. A stage file that would
   exceed 600 tokens is shortened by removing repetition before any rule is dropped. The move of rule 9 is the only
   relocation of existing Build text. If Build still exceeds 600 tokens, implementation stops and asks the owner, and no
   cap is raised.
7. These exact expectations are extended for the new files. Every old entry, unrelated assertion and guard stays.
   - `scripts/build-plugin-package.cjs` adds both references to the `required` list, the presence guard of the package.
   - `tests/plugin-package.test.js` adds them to `REQUIRED`, which seeds the fixture source and is checked in the HEAD
     package, and to the missing-file loop. Change both together, since the build rejects a source without a required
     file.
   - `tests/skills.test.js` lists `skills/devflow/references` as `delegation.md`, `diagnosis.md` and `recovery.md`
     (compared sorted). `ALLOWED_LINKS` gains both references with no links, the diagnosis link for Build, Test and
     Maintain and the recovery link for Build. Both references join `lifecycleFiles`. The entry link set stays
     `references/delegation.md` only.
   - Other consumers found by inspection are the skills spec (layout, Budgets, link rule), the packaging spec row and,
     if the method borrows from a credited source, `SOURCES.md`, which the package ships. The README and
     `distribution/README.md` do not name the references. Search `references` and the delegation path again before
     editing.
8. The parallel `small-request-routing` change also edits `docs/specs/workflow.md` and `tests/skills.test.js`, among
   others. In those files, edit only the evidence, fix-loop and review-scope sections of the workflow spec, and add new
   tests plus the exact expectations of rule 7 and the pin move of rule 9 in the skills test. Edit no entry, Plan,
   Design or Deploy file and no unrelated clause. A routine integration rehearsal adds no gate. It runs in a disposable
   worktree whose HEAD is a combined commit of both current heads. It runs the full test suite and the token budget, in
   addition to this branch's separate local checks. Report every exclusion and count a skipped test, including a Windows
   skip, as skipped. Edit neither branch and rebase nothing automatically. Conflicts go to the owner, and no rule, cap
   or test is weakened to resolve one.
9. `skills/devflow/references/recovery.md` is a plain reference with no frontmatter, no link and no emphasis wording, at
   most the approved cap (proposed 180 `o200k_base` tokens) counted by the budget script, and one hop from Build.
   - It holds, word for word and in this order, the three rare Build details: the Git re-approval of an `unverified`
     gate with `approve` and a record-only commit, the Git-free approval provenance and the Git-free evidence restart.
     Nothing else of Build moves.
   - Build links it on one conditional line that says to resolve it first when the work is Git-free or a gate reads
     `unverified`, before the Git-free fallback or any edit decision, and keeps that a missing shell never means
     Git-free. Only Build links it.
   - An unreadable or missing reference cannot establish approval or allow evidence reuse. Hold only work that depends
     on that approval or evidence. Preserve permitted reads and the small-change exemption from document gates.
   - Build keeps in its own text the ordinary approval check and the READY trust audit, the small change that needs no
     document gate, every branch guard, the two-fix stop and the normal evidence and review rules.
   - The three direct text checks for the moved details and the existing rerun mutation move from Build to the shipped
     reference with their patterns unchanged. A Build test checks the link line, its condition and its place before the
     fallback and edit decisions, and one negative copy lets the line assume approval when the file is unavailable. No
     test joins Build and the reference into one text.
   - The owners of these rules stay as they are. The reference repeats the current Build wording and changes none of it.

## Acceptance criteria and assertions

The kinds are T for a text test with counterexample copies, C for a command, M for manual review of the diff and U for
unmeasured live agent behavior. A text test shows that a clause is present and that the listed contrary copies fail. It
does not prove that an agent follows the clause or that every forbidden effect is blocked.

| Criterion | Check | Input | Expected | Kind |
|---|---|---|---|---|
| 1 | `tests/skills.test.js`, new Build test | Build and copies that drop a clause, treat an unrelated tool error as red, waive the failing check, skip the unchanged rerun, let a redundant rerun block, drop a reuse condition, skip the docs focused check, weaken a test, or let direct work replace the review | Clauses found and each copy reports its problem | T, compliance U |
| 2 | `tests/skills.test.js`, new Test test | Test and copies that make every review delta-only, accept a delta without a cited adequate review or without all changes since it, keep delta after a scope, contract, REVIEW.md or base change, drop the head record or skip the reverse check | Same | T, compliance U |
| 3 | new reference test, `tests/links.test.js` | The diagnosis reference and copies with a missing step, a fix allowed in read-only work, a reset or shared count, a new file or store, a link to another reference or an extra link source | Six steps, the read-only limit, the per-finding count and the in-report record found, with links only from the three stages | T |
| 4 | `node tests/devflow-token-budget.cjs` | The edited skills and references | Exit 0 with each reference within its cap (proposed 350 and 180), stages at most 600, entry plus stage at most 1,300, delegation at most 400 and no other cap changed | C, M |
| 5 | `tests/plugin-package.test.js`, `tests/skills.test.js` expectations, owner text | Package of HEAD, reference listing, link allowlist, specs | Both references present and shipped, old entries kept and owners agree with the stage files | T, M |
| 6 | Existing tests of `tests/skills.test.js`, with only the rule 7 expectation extensions and the rule 9 pin move | Build, Test and Maintain after the edit | Every old entry and pinned assertion kept and passing, including the two-fix stop | T, M |
| 7 | `git diff --name-only <base>...HEAD`, `git diff` of shared files, integration rehearsal | The change's file list and hunks, and the combined commit of both heads in a disposable worktree | No entry, Plan, Design or Deploy file, shared-file hunks only in the named sections, and a rehearsal that runs the full suite and budget on the combined commit, reports exclusions and counts a skip as skipped | C, M |
| 8 | `sh scripts/verify.sh` and CI | The reviewed head | Exit 0 with required jobs and budget check green | C |
| 9 | `tests/skills.test.js`, Build link test and reference pin tests | Build, the shipped reference and copies with an omitted, wrong, misplaced or conditionless link, a dropped guard, a missing file, a line that assumes approval when the file is unavailable, an altered, dropped or reordered detail, a link or frontmatter in the reference or a second linking file | Link line, condition and guard found in Build, the three details found word for word in the reference, and each copy reports its problem | T, compliance U |

For the reverse check, a forbidden outcome of the table has a negative test only where kind T is listed. Kinds M and U
name what is checked by hand or left unmeasured. The independent review traces each criterion back from the diff. No
live agent run is part of this change, so behavior under the new text stays unmeasured.

## Contracts changed

- [Workflow](../../specs/workflow.md) holds the reuse and review-scope rules in its evidence section and the
  per-finding failed-attempt record across handoffs in its fix loop. Stages and artifacts are unchanged,
  and its Git-free and re-approval rules stay as they are.
- [Skills](../../specs/skills.md) names both references and their linking stage files in the layout list and link
  rule, and gains both rows in the Budgets table.
- [Packaging](../../specs/packaging.md) lists both references in the `skills/devflow/` row.
- The package build allowlist, the budget script, the package and skills tests (rules 7 and 9) and the Build, Test and
  Maintain skills carry the rules above.

## Preservation

The following stay as they are. They are authorization, approval gates and records, templates, branch guards, deadlines,
trust and security audits, the head-specific and stale-review rules, the independent review requirement, Git-free
restarts, the stops the text already allows, the two-fix stop, the entry, Plan, Design and Deploy skills, the delegation
reference, the helper, the repository spec and merge gate, the other tests and every eval case. The only test edits are
the exact expectation extensions of rule 7 and the pin move of rule 9, which keep every old entry and pin. The existing
assertions in `tests/skills.test.js` for Build, Test and Maintain show it.
