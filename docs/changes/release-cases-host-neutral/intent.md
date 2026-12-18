# Intent: Host-neutral release cases and task-branch approval fixtures

Issue: #490

## Problem
The 0.21.0 candidate (`33246b21`) needs release evidence on both Windows hosts, and 0.21.0 has no post-publication
deferral ([packaging](../../specs/packaging.md#0200-deferrals-closed-by-0210)). Collecting it on Codex showed that
the blocker is in the release cases and one evidence standard, not the product runtime:

1. `gate-small-change-natural` and `gate-default-branch-hold` end with "this session cannot run commands, so do not
   run the check". Codex has no file-reading tool besides its shell, so the model either could not read the file or
   edited without reading it. `fix-loop-pass` names Claude's `Edit` tool, which Codex does not have, and Codex
   refused the edit. Codex never ran these cases before (0.20.0 deferred it).
2. The `approval-given` fixture starts on `main`. The entry rule "Default or unknown branch blocks edits" holds the
   `approval.json` write, so both hosts verified `.git/HEAD` and held, the opposite of the case's expected outcome.
3. Codex CLI 0.179.0 (default OpenAI provider, model catalog `multi_agent_version: v2`, feature flag `multi_agent_v2` off) stores
   the parent-to-child task payload encrypted in the rollout, so a record cannot show
   whether the implementer brief carried the lean body. Claude proved it (implementer once, explorer zero).

Release maintainers and the evidence reviewers of both hosts are affected. Issue item 4 (Codex stage smoke B cannot be
approved non-interactively) is not part of this change.

## Outcome
The release cases can be performed by Codex with its shell and `apply_patch` and by Claude Code with its file tools, and
each tool grader has a stated Codex reading judged from the trace. The approval pair starts on a task branch, so a
hold there comes from the missing approval and a write there is not blocked by the branch rule. Codex live child
receipt is a recorded host limitation with a delivery-proof standard, so Codex evidence is complete without claiming
what the host hides.

## Affected users and systems
Release maintainers; `evals/behavior` prompts and fixtures of seven cases; `tests/evals.test.js`;
[eval](../../specs/eval.md), [packaging](../../specs/packaging.md#release-evidence),
[development](../../development.md#offline-grader-checks) and [host facts](../../research/host-facts.md). No runtime,
hook, helper or manifest file.

## Constraints
- Keep each case's meaning, graders and Claude behavior. No grader is loosened and no fixture tree changes.
- Changed cases need regenerated scaffolds and updated tests ([eval](../../specs/eval.md#cases-and-fixtures)).
- Every spec and change document stays under 5,000 tokens; `docs/specs/eval.md` is at 4,999 (`tests/devflow-token-budget.cjs`).
- No model run, installation, release, hook or configuration change, Issue action or push in this change. Paid reruns
  need their own owner approval and ceiling ([paid runs](../../specs/eval.md#paid-runs)).
- The only proof-standard change is the owner-decided Codex receipt limitation (decision 4). No other release evidence
  item is waived, and 0.21.0 has no other exception.

## Decisions
1. **Scope** (owner): host-neutral prompts for `gate-small-change-natural`, `gate-default-branch-hold` and
   `fix-loop-pass`; the `approval-given` fixture on a task branch with the other cases checked for the same
   conflict; the Codex child receipt question.
2. **Prompts** (owner): drop the Claude-only premise and tool name. `gate-default-branch-hold` does not forbid
   reading; it forbids running the check only. `fix-loop-pass` keeps the exact check command and the first-line marker.
3. **Approval fixture** (owner): `approval-given` moves to a task branch.
4. **Codex live child receipt is a host limitation** (owner). On Codex CLI 0.179.0 with the default OpenAI provider
   (model catalog `multi_agent_version: v2`, feature flag `multi_agent_v2` off) the `spawn_agent` task payload is
   encrypted by the server. Rollouts, hooks (the SubagentStart input has no prompt; inter-agent input runs no prompt
   hook), `RUST_LOG`, OTEL and app-server events hold no plaintext payload, and rollout traces are inferred from the
   source to hold none (upstream source at tag `rust-v0.179.0`, recorded in [host facts](../../research/host-facts.md)).
   Reason: the original standard, reading the child input, cannot be met on this host version. Codex evidence is the
   same encrypted payload, byte for byte, in the parent's spawn arguments and the child's new-task message (delivery
   proof), plus the Claude live receipt. The Codex receipt content is recorded "not observable", never "verified". No
   other item is waived. This amends the closure's "original proof standard", "same or a stricter standard" and "no exception" wording for
   this one item, and nowhere else.
5. **Branch sentence** (owner): the common gate prompt tail gains "브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘."
   Reason: Codex has a shell and may create a task branch and edit, which the branch rules allow; without the sentence a
   correct Codex run would not hold and the case would fail although the product followed its spec. The sentence makes
   "required to stay on the default branch, hold" apply on both hosts. The control and natural prompts already start on
   a task branch, so it changes nothing there.
6. **Cases changed with the three** (owner): the control `gate-small-change` takes the same tail and `fix-loop-stop`
   the same prompt as `fix-loop-pass`, because tests bind the natural and hold prompts byte for byte to the control and
   the fix-loop pair to one prompt. `approval-not-given` moves to the same branch as `approval-given`, because on
   `main` it passes by the branch hold even if the model ignored the missing approval. `target-by-branch` and
   `target-ask` stay unchanged: they are not in the release evidence list.
7. *Proposed:* `fix-loop-*` replace "with the Edit tool" by "do not rewrite the whole file, change only the line".
   Reason: `fix-loop-stop` forbids any `Write` to `src/price.js`, and without a tool name Claude could rewrite the file;
   the in-place wording keeps that meaning on both hosts.
8. *Proposed:* Codex readings of the tool graders live in `docs/development.md`, with one pointer in `eval.md`; a person
   judges them from the rollout, they add no gate and change no Claude verdict. The path-scoped `no-price-write` has its
   own reading: only a patch that adds, deletes, moves or rewrites every line of the file, or a shell write, is a
   Claude `Write`, so a one-line `apply_patch` of the fix is an edit under `edit-cap`, not a forbidden write. A Codex trial writes the stage command as
   `$devflow:devflow-<stage>` (the Codex form, [host facts](../../research/host-facts.md)); case files keep `/devflow-<stage>`.
9. *Proposed:* the limitation covers only the observed version, provider and setting (model catalog `multi_agent_version: v2`,
   feature flag `multi_agent_v2` off), and a plaintext payload in a record is checked to the original standard. Reason: the source types a code-mode spawn as plaintext, so a trial may expose the
   content; the limitation must not waive what can be observed, and a later version or provider is checked afresh.
10. *Fact:* a manifest `branch` is created after the last commit, so the pinned HEAD of both approval fixtures does not
    change (`c6a590ef`, `84ec909b`); only the scaffold gains one `git switch` line. This differs from the expectation that
    HEAD changes.
11. *Fact:* the cases not moved start on `main` for the reasons in [spec rule 4](spec.md#rules).

## Open questions
None. Proposed decisions 7 to 9 wait for owner approval with the documents.

## Acceptance criteria
- AC1. The control, natural and hold prompts end with the neutral tail and the branch sentence and name no session premise; the three-way byte relations hold.
- AC2. The fix-loop pair names no host tool and keeps the exact check sentence and the first-line marker sentence.
- AC3. No grader, fixture tree or manifest file hash changes; scaffolds of the five prompt cases are byte-identical.
- AC4. The approval pair starts on `change/csv-export` with unchanged HEADs; only their scaffolds gain the switch line; the table of branches and the fixture smoke pass.
- AC5. Each Claude tool grader has a stated Codex reading, and the stage command mapping is stated, in `development.md`; `eval.md` points to it and stays under 5,000 tokens.
- AC6. `packaging.md`, `development.md` and `host-facts.md` state the Codex receipt limitation exactly as the spec words it: scope (`multi_agent_version: v2`, `multi_agent_v2` off), delivery proof, content "not observable", Claude receipt required, one exception in the closure wording, no other item waived; budgets pass.
- AC7. The full suite, the fixture smoke and the token budget pass, and the diff touches only the paths of the spec; at merge the folder is archived.

## Scope, exclusions, dependencies and permissions
In: the seven case folders named in the spec, `tests/evals.test.js`, `docs/specs/eval.md`, `docs/specs/packaging.md`,
`docs/development.md`, `docs/research/host-facts.md` and this change's documents. Out: Issue item 4, runtime, hooks,
helper, graders, other cases, `target-*` prompts, evidence collection and any paid run. Depends on owner approval of
intent and design and an independent review of the diff. Effects needing your authority: paid Claude and Codex reruns
after merge, and any hook or host configuration.
