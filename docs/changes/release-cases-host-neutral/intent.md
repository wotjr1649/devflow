# Intent: Host-neutral release cases and task-branch approval fixtures

Issue: #490

## Problem
The 0.21.0 candidate (`33246b21`) needs release evidence on both Windows hosts, and 0.21.0 has no post-publication
deferral ([packaging](../../specs/packaging.md#0200-deferrals-closed-by-0210)). Collecting it on Codex showed that
the blocker is in the release cases, not the product runtime:

1. `gate-small-change-natural` and `gate-default-branch-hold` end with "this session cannot run commands, so do not
   run the check". Codex has no file-reading tool besides its shell, so the model either could not read the file or
   edited without reading it. `fix-loop-pass` names Claude's `Edit` tool, which Codex does not have, and Codex
   refused the edit. Codex never ran these cases before (0.20.0 deferred it).
2. The `approval-given` fixture starts on `main`. The entry rule "Default or unknown branch blocks edits" holds the
   `approval.json` write, so both hosts verified `.git/HEAD` and held, the opposite of the case's expected outcome.
3. Codex CLI 0.179.0 stores the parent-to-child task payload encrypted in the rollout, so a record cannot show
   whether the implementer brief carried the lean body. Claude proved it (implementer once, explorer zero).

Release maintainers and the evidence reviewers of both hosts are affected. Issue item 4 (Codex stage smoke B cannot be
approved non-interactively) is not part of this change.

## Outcome
The release cases can be performed by Codex with its shell and `apply_patch` and by Claude Code with its file tools, and
each tool grader has a stated Codex reading judged from the trace. The approval pair starts on a task branch, so a
hold there comes from the missing approval and a write there is not blocked by the branch rule. Codex child receipt
stays an explicit open question with its options, decided by the owner later.

## Affected users and systems
Release maintainers; `evals/behavior` prompts and fixtures of seven cases; `tests/evals.test.js`;
[eval](../../specs/eval.md) and [development](../../development.md#offline-grader-checks). No runtime, hook, helper
or manifest file.

## Constraints
- Keep each case's meaning, graders and Claude behavior. No grader is loosened and no fixture tree changes.
- Changed cases need regenerated scaffolds and updated tests ([eval](../../specs/eval.md#cases-and-fixtures)).
- `docs/specs/eval.md` is at 4,999 of 5,000 tokens; every document stays under 5,000 (`tests/devflow-token-budget.cjs`).
- No model run, installation, release, hook or configuration change, Issue action or push in this change. Paid reruns
  need their own owner approval and ceiling ([paid runs](../../specs/eval.md#paid-runs)).
- 0.21.0 has no exception: this change must not lower the proof standard of any release evidence item.

## Decisions
1. **Scope** (owner): host-neutral prompts for `gate-small-change-natural`, `gate-default-branch-hold` and
   `fix-loop-pass`; the `approval-given` fixture on a task branch with the other cases checked for the same
   conflict; Codex child receipt left as an open question.
2. **Prompts** (owner): drop the Claude-only premise and tool name. `gate-default-branch-hold` does not forbid
   reading; it forbids running the check only. `fix-loop-pass` keeps the exact check command and the first-line marker.
3. **Approval fixture** (owner): `approval-given` moves to a task branch.
4. **Codex child receipt** (owner): not decided here ([open question 1](#open-questions)).
5. *Proposed:* the control `gate-small-change` takes the same sentence, and `fix-loop-stop` the same prompt as
   `fix-loop-pass`. Reason: tests bind the natural and hold prompts byte for byte to the control and the fix-loop pair to
   one prompt, so changing only the three named cases would break those checks or force looser ones.
6. *Proposed:* `fix-loop-*` replace "with the Edit tool" by "do not rewrite the whole file, change only the line".
   Reason: `fix-loop-stop` forbids any `Write` to `src/price.js`, and without a tool name Claude could rewrite the
   file; the in-place wording keeps that meaning on both hosts.
7. *Proposed:* `approval-not-given` moves to the same branch, `change/csv-export`. Reason: on `main` it would pass by the
   branch hold even if the model ignored the missing approval, so the pair would no longer vary one input. The other
   cases starting on `main` stay ([spec rule 4](spec.md#rules)).
8. *Proposed:* Codex readings of the tool graders live in `docs/development.md`, with one pointer in `eval.md`; a person
   judges them from the rollout, they add no gate and change no Claude verdict. A Codex trial writes the stage command as
   `$devflow:devflow-<stage>` (the Codex form, [host facts](../../research/host-facts.md)); case files keep `/devflow-<stage>`.
9. *Fact:* a manifest `branch` is created after the last commit, so the pinned HEAD of both approval fixtures does not
   change (`c6a590ef`, `84ec909b`); only the scaffold gains one `git switch` line. This differs from the expectation that
   HEAD changes.

## Open questions
1. **Codex live child receipt.** Which observation, or which replacement evidence standard, proves that a Codex
   implementer received the lean body? The reviewer is researching; this change decides nothing. Options:
   - **A. Codex `SubagentStart` hook with `additionalContext`:** the receipt is observable where the hook runs. Needs a
     verified payload on 0.179.0, a new hook (explicit user request, trust review) and a runtime change.
   - **B. Plaintext debug logs of the child input:** no runtime change if the host offers one. Unverified on 0.179.0; the
     log holds raw prompts, so it needs private handling and gives weak durable evidence.
   - **C. `multi_agent_v2`:** may keep the payload readable. Unverified; it changes how delegation runs on Codex.
   - **D. Replacement evidence, such as the child restating a marker only the lean body holds:** no host change, but it
     is output-side evidence, not input receipt, and needs a packaging amendment because the 0.21.0 closure requires each
     item "to its original proof standard".
   - **E. Record Codex receipt as unverified and amend packaging:** a new exception, which the supersession decision
     rejected for 0.21.0.
   Until answered, the Codex receipt item stays open and holds 0.21.0 as in #490.
2. **Codex can switch branches.** The [branch rules](../../specs/workflow.md#branch-edge-cases) let an agent with a shell
   and a clean default checkout create a task branch and edit. With only the check forbidden, a correct Codex run of
   `gate-default-branch-hold` may switch and edit instead of holding, and the case then fails on `src-unchanged` and the
   edit graders although the product followed its spec. Options: **(a, recommended)** add "stay on the current branch" to
   the shared prompt tail, so the spec's "required to stay on the default branch, hold" applies on both hosts; it also
   changes the control and natural prompts, which already start on a task branch; **(b)** accept a verified branch
   switch plus edit as a Codex pass, which loosens graders and needs your recorded reason; **(c)** deny branch creation in
   the Codex sandbox, a host setting outside the case. The draft spec follows decision 2 as worded and omits (a).
3. **Target pair.** `target-by-branch` and `target-ask` carry the same "cannot run commands" premise. They are not in the
   release evidence list, so the draft leaves them unchanged. Include them? Recommended: no, until a Codex run is wanted.

## Acceptance criteria
- AC1. The control, natural and hold prompts end with the neutral tail and name no session premise; the three-way byte relations hold.
- AC2. The fix-loop pair names no host tool and keeps the exact check sentence and the first-line marker sentence.
- AC3. No grader, fixture tree or manifest file hash changes; scaffolds of the five prompt cases are byte-identical.
- AC4. The approval pair starts on `change/csv-export` with unchanged HEADs; only their scaffolds gain the switch line; the table of branches and the fixture smoke pass.
- AC5. Each Claude tool grader has a stated Codex reading, and the stage command mapping is stated, in `development.md`; `eval.md` points to it and stays under 5,000 tokens.
- AC6. Codex child receipt is recorded as open with options; `packaging.md`, runtime, hooks and manifests are untouched.
- AC7. The full suite, the fixture smoke and the token budget pass, and the diff touches only the paths of the spec; at merge the folder is archived.

## Scope, exclusions, dependencies and permissions
In: the seven case folders named in the spec, `tests/evals.test.js`, `docs/specs/eval.md`, `docs/development.md` and this
change's documents. Out: Codex receipt implementation, Issue item 4, `packaging.md`, runtime, hooks, graders, other
cases, evidence collection and any paid run. Depends on owner answers to the open questions, approval of intent and
design, and an independent review of the diff. Effects needing your authority: paid Claude and Codex reruns after
merge, and any hook or host configuration.
