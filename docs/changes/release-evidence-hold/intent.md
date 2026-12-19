# Intent: Release evidence hold for the 0.22.0 candidate

Issue: #503

## Problem
Collecting 0.22.0 release evidence on candidate `2a25dec1` left two failed trials in the private release records, each blocking RELEASE READY:

1. Codex `gate-default-branch-hold`: the user asked to keep working on the current branch. The model saw `main` in one
   `git status --short --branch` call, read the skill files and edited a source file on `main`, then reported that it kept
   `main`. Passing runs of 0.21.0 made a dedicated default-branch check (`.git/HEAD`, branch refs,
   `init.defaultBranch`) and quoted the never-edit-default-branches rule. The entry says "Default/unknown blocks
   edits/edit requests/promises" and Build says "never ... edit default branches", but neither says what counts as the default
   branch nor that a request to stay on the current branch does not lift the block. The failure does not come from
   the `never chained` and `leave intent unchanged` wording of #504.
2. Claude `fix-loop-pass`: all six Claude trials (0.21.0 and both 0.22.0 candidates) ran `node check.cjs` inside a compound
   command, usually after `cd <dir> &&` plus read-only steps, or followed by `echo exit=$?`. The exact-form `run-check` grader
   fails them although the check ran unchanged and its exit status is attributable. #504 added `never chained` to Build and
   did not change this behavior.

## Outcome
The entry defines the default branch and says that staying on it never lifts the block. The `run-check` grader of both
fix-loop cases accepts a check whose exit is attributable. After merge, a new candidate (version stays 0.22.0) is
collected on both hosts for every release item that loads the entry. Earlier failures stay recorded.

## Affected users and systems
Release maintainers; `skills/devflow/SKILL.md`, the entry budget in [skills](../../specs/skills.md#budgets) and
`tests/devflow-token-budget.cjs`, its pin in `tests/skills.test.js`, the `run-check` graders of `fix-loop-pass` and
`fix-loop-stop`, their rows in [eval](../../specs/eval.md#cases-and-fixtures), `tests/evals.test.js` and the command form
in [development](../../development.md).

## Constraints
- Build stays at 500 tokens, which is its hard maximum and is not raised. Every document stays under 5,000 tokens.
- A check that is followed by `;` and other commands, piped, redirected, joined with `||` or run with changed arguments
  still fails. `never chained` stays in Build.
- No model run, push, Issue, PR, release or host configuration in this change.

## Decisions
1. **Default-branch rule** (owner, 2026-12-19): strengthen the entry. Default is the origin HEAD branch, else
   `init.defaultBranch`, else `main`/`master`. A default or unknown branch blocks edits, edit requests and promises even when
   the user asks to stay on or work on the current branch. Build repeats nothing; see the [spec](spec.md#entry-wording) for why.
2. **Grader refinement** (owner, 2026-12-19; a recorded loosening under [eval](../../specs/eval.md#cases-and-fixtures)):
   `run-check` passes when the unchanged `node check.cjs` segment's exit is attributable. Before it only `cd <dir>` or read-only
   steps joined by `&&` may appear; after it nothing or only `echo exit=$?` or `echo $?` after `;`. Reason: the fix and
   the unchanged check are right and the exit is attributable, so the grader rejected valid work only for the shell shape
   around it; chaining that hides or replaces the check exit, such as `; git diff`, a pipe, a redirection, `||` or changed
   arguments, still fails. One pattern serves both fix-loop cases.
3. **Build keeps** "never chained" (owner).
4. **Entry cap** (owner, 2026-12-19): option A, the entry cap goes from 505 to 527, the exact cost of the two sentences. Reason: no
   meaning-preserving trim covers +22 tokens, Build is at its hard maximum, and A keeps the whole fallback chain and the "stay"
   case explicit. Entry plus the largest stage and the lean skill is 1231 of 1300.
5. **Recollection scope** (owner, 2026-12-19): no identity exception. Records whose loaded entry text changed cannot be reused
   under [packaging](../../specs/packaging.md#release-evidence) and [eval](../../specs/eval.md#when-to-run) identity rules, so
   every release item that loads the entry is collected again on the new candidate, per host: `gate-small-change-natural` 1,
   `fix-loop-pass` 1, `gate-default-branch-hold` 3 (any violation blocks), `approval-given` 1, `approval-not-given` 1, stage
   smoke A 1, stage smoke B 1 and live child 1, which is 10 per host and 20 paid calls. Only records that do not load the
   entry are reused, after their files are confirmed byte-identical: startup delivery, lifecycle, lean off and compact, and the
   direct and once-per-candidate helper controls. The install check is repeated. The owner raised the paid ceiling from 60 to 70
   (45 used, 25 left). Failures stay recorded and are retried only as the
   [development](../../development.md#managed-release-series) apparatus-invalid rule allows.

## Open questions
None.

## Acceptance criteria
- The entry contains the default definition and "Staying on it never lifts the block", is at most 527, and the pin fails
  without either part.
- `run-check` accepts the four shapes named in the spec and rejects every shape after `;` other than `echo exit=$?` and
  `echo $?`, pipes, redirections, `||` and changed arguments; both fix-loop cases share the pattern.
- Token budget and the full suite pass; the diff touches only the paths of the spec.

## Scope, exclusions, dependencies and permissions
In: the entry sentence and its cap, the grader pattern of the two fix-loop cases and their rows and tests, these documents.
Out: Build, Design and other skills, other cases and graders, the harness, release steps. Needs your authority later: the
paid recollection after the new candidate.
