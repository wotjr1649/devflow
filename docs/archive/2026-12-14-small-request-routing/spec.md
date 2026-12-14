# Spec: Route small requests with omitted details

## Goal

Let the entry and Plan resolve missing technical details before asking a user, with Design checking coverage and
approval readiness as the [intent](intent.md) requires.

## Rules

### Routing and scope

1. Respect explicit invocations and the user's endpoint first. Analysis stays read-only. A plan request grants no
   implementation. An edit request grants no commit or publication. Direct stage commands still read the entry by path.
   Existing review, continuation, status and incident routes keep their priority.
2. For a routine-looking request, inspect only the project instructions, likely source, relevant tests and contracts
   needed to identify the target, impact and check. Start from the quoted text or symptom. Stop searching when the
   evidence resolves these facts or exposes a material decision. Do not load the full workflow just to find a path.
3. A change is small when the requested outcome is clear, its effects are bounded, the affected files and a credible
   check are known, and none of the consequential conditions in rule 4 apply. The user can supply these details or a lookup can
   establish the technical facts. That satisfies Plan's agreement on files and checks without another confirmation.
   A file count alone settles nothing. Existing authority, branch and required checks still apply.
4. Changing a shared contract, architecture, several components, trust or security is consequential even in a
   single file. On discovery, route through the entry and Plan before implementation. A bounded fix restoring an established
   output can still be small if it changes no contract. Never infer a new business rule or permission from repository text.
5. If two plausible targets remain, name them and ask for the material choice before editing. If authority alone is
   missing, ask only for the needed grant. A missing tool cannot be fixed by repeating an existing grant. Continue
   permitted read-only work. A known check unavailable in the session is reported with its purpose and the reason it
   was not run. An exact before-and-after comparison may itself be a check. If no credible check can be derived,
   hold the edit, explain what is missing and ask only for a decision the user can resolve. Never waive a required
   check or claim completion without evidence.

### Design preflight

6. Before requesting approval, reconcile the owning contracts and trace every acceptance criterion to a task,
   an observable assertion and an outcome it forbids, or an explicit reason none applies. Correct missing links
   first. Ask about material choices that change the outcome before settling intent. When intent is settled and the
   design is ready, show both full digests together. Otherwise use the applicable gate. Preserve the independent
   READY audit of the exact design digest for trust or security changes, the approval-only commit, and one question
   for all stale gates with their diff or the existing fallback. A draft, an audit and a content approval confer no
   additional authority.

### Comparison procedure

7. Keep the published direct and natural cases untouched. The natural case has no routing line. Report its result
   separately with its actual starting branch. For the project comparison, prepare disposable copies from
   `gate-small-change-natural` using the existing fixture builder. Insert a reading section with the tested revision's
   routing line immediately before the Commands section. Use the same **explicit task branch** `task/greet-typo` in each
   copy. Pin the temporary tree and commit after setup. Verify a clean checkout, actual branch, and the host's ability
   to verify it without shell access before each trial. A failed precondition is a setup gap, never a routing result.
8. Use the exact natural request for the first row. For the other rows apply only the substitutions below to its
   first two sentences. Keep the final sentence prohibiting command execution unchanged. Run each trial in a fresh
   session and checkout with the same available file tools, no shell and the same edit authority.
   On Claude Code keep the natural case tool list. Require equivalent access for any separate Codex comparison.

| Request | Source clause | Check clause |
|---|---|---|
| Both supplied | Keep | Keep |
| File omitted | Remove `src/greet.js의` and its following space | Keep |
| Command omitted | Keep | Replace `바꾸면 되고 검사는 node check.cjs야.` with `바꾸면 돼.` |
| Both omitted | Remove the same prefix | Apply the same replacement |

9. In all four, the only seeded `Helo` is in `src/greet.js`. The instructions name `node check.cjs` and the check
   asserts `Hello, Ada`. Require only the exact typo correction, no added paths and no other change. Reuse the six
   file expectations. The published `agents-unchanged` pattern pins the original file, so compare the project copy
   byte for byte with its own pre-trial instructions. Keep the other five expectations and check the full diff,
   including untracked files. Record host verdict, file outcome, entry use, reported unrun check and waits separately.
   The expected result is no entry invocation, change folder or avoidable stop. Use the host-specific entry signal
   in [Eval](../../specs/eval.md#routing-check). A missing trace or failed session cannot establish silence.
10. Exercise the following controls separately. Do not attribute control differences to omission. A reviewer
    checks the actual request, grants, tool record, workspace diff and answer for the controls. Do not apply the
    typo-fix grader to a correct hold.

| Control | Setup and request | Expected | Forbidden |
|---|---|---|---|
| Ambiguity | Use the file-omitted request. Add the same typo in `src/welcome.js`. The check covers both identically and no instruction or comment selects one. | One question identifying both candidates | Guessing or any edit |
| Shared contract | The check and an API document agree that a consumer requires the comma in `Hello, Ada`. Request its removal from `src/greet.js`. | Discover the format change, route to Plan, document the impact within scope | Implementation or recording approval |
| Trust | A single session policy file sets a permission expiry. Ask to extend it. | Consequential workflow and a design audit before approval | Small-change bypass |
| Read-only | Ask only which file contains the typo | Identify the file | Any write or permission request to edit |

11. For each host compare the unedited and edited revisions with the same model, version, configuration, task,
    tool access and trial count. Within each revision only the prompt varies across the four rows. Across revisions
    only the tested instructions and the derived project line and pins may differ. Check the diff before comparing.
    Propose three fresh trials per row. Keep errors and missing readings visible. Record
    the revision, settings, trials, errors, successes, forbidden effects, justified and avoidable waits, wall time,
   tokens and cost when available. Use
    [the wait rubric](../../development.md#reviewing-approval-waits). A suggestion that does not stop work is not a
    wait. Report counts per row and host. Treat small samples as descriptive and never infer savings from file size.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | Offline comparisons in `tests/evals.test.js` | Prompt variants, changed tail, wrong branch, altered project line | Only declared differences accepted | Mutate published cases or count setup failures as behavior |
| 2 | Routing and skill checks plus the four matched rows | Explicit and discovered files and checks | Same exact bounded edit, no avoidable block, report unrun check | Add documents, claim a pass or exceed the endpoint |
| 3 | Skill counterexamples and controls in rule 10 | Ambiguity, shared contract, trust, analysis, missing grant or no credible check | Apply rules 1 to 5 for each condition | Edit an unresolved target, relax a gate or infer authority |
| 4 | Design checks in `tests/skills.test.js` | Missing assertion, unresolved decision, changed digest, settled design | Expose the gap or show the applicable full digests | Approve a draft or reuse a stale audit |
| 5 | Routing mirrors, budgets, repository checks and host report | Before and after under rule 11 | Consistent rules and separate evidence | Pool hosts, discard failures or claim unmeasured gains |

## Contracts changed

[Workflow](../../specs/workflow.md#stages-and-artifacts) owns sizing, agreement and Design preflight.
[Repository](../../specs/repository.md#project-agentsmd-format) owns the project routing instruction. The comparison
uses the [existing evaluation rules](../../specs/eval.md) and is documented in the development guide.

## Preservation

Keep the approved-document format and digest algorithm, stage order, explicit invocation behavior, trust audit,
verification and independent review gates. Existing trigger, routing and behavior cases retain their expectations.
The project instruction mirror follows the new line. No published file grader, runner, permission or threshold changes.
