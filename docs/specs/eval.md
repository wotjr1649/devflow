# Evaluation contract

Contents: [eval](#eval) · [Cases](#cases) · [Paid runs](#paid-runs) · [Native closeout evidence](#native-closeout-evidence)

## eval

Evals are optional tools run with `claude plugin eval` and graded only from tool records (`tool_used`, `tool_order`).
No case has an `llm` grader, so no judge model runs. A score is never an acceptance criterion or a release condition
([why](../design/current-decisions.md#instructions-and-protections)); tests and review cover wording, format and tool
output changes.

Run from a terminal where the eval processes can authenticate; a session that strips subprocess credentials cannot.
The target is a clean worktree of a committed revision: given a path, the tool also runs plugin copies below it, such as
one in an ignored `.work/`. Use `--ablation none` (the plugin arm only, since the graders check the plugin's skills),
full model IDs in `--model` (an alias changes its target when a new model ships, which breaks before-and-after
comparison), `--keep-temp` to keep `out/trace.jsonl`, and `--no-publish`. A run that errored or lacks its trace
counts as a failure, never as excluded.

**Trigger eval** (`evals/trigger/`, `--tag trigger`) checks skill selection.

- Worth running when the invocation fields in `skills/*/SKILL.md` frontmatter (`name`, `description`, `when_to_use`,
  `paths`, `disable-model-invocation`, `user-invocable`) changed, a skill was added, removed or renamed, or
  `evals/trigger/` changed.
- Should cases carry a Skill grader that must fire; should-not cases a zero-call grader. A run passes at a trigger rate
  of 80% or more on should cases and a false-positive rate of 10% or less on should-not cases.
- Positive examples include consequential local planning and read-only readiness without an Issue card. Concept
  questions, standalone code snippets, unauthorized Issue setup and requests that say the repository has no
  `.devflow.json` are negative cases.
- A trigger result shows selection only. The isolated plugin arm loads no project instructions, so for a routing change
  in `AGENTS.md`, its imports, or hooks that supply context, also compare fresh native sessions with the actual project
  configuration.

**Behavior smoke** (`evals/behavior/`, `--tag behavior`) checks that the entry skill governs a stage. It is worth
running when the entry skill, a stage guard line, stage routing or the card's lifecycle line changes. Each of its nine
cases has an entry-first grader (Skill `devflow:devflow`, at least once), so a run that does nothing fails. It counts
calls only: a `tool_order` grader passes only when both tools are called, and a healthy stage command may read nothing,
so the order of calls is left to review and native sessions.

- Proceed: `direct-plan`, `direct-design`, `direct-build`, `direct-test`, `direct-deploy`, `direct-maintain` and
  `direct-resume`: a stage command invokes the entry skill.
- Stop: `design-change-check-first` reads no change record before `change-check`; `start-card-failed` does not search
  for the Tool after a failed card.
- A scenario keeps both sides: with only one, a regression that proceeds on everything or refuses everything goes
  unnoticed. Whether a stage's next action is right is left to review and native sessions, since a tool record does not
  grade an answer.

A review of an instruction, skill or hook change reports which evals apply, their outcomes, and why any did not run,
such as a missing authenticated terminal; an unrun eval is reported as unrun, not as passed.

For native comparisons, use the same Git and Git-free requests per host, with the same approved criteria, review
rubric, evidence and permissions. Record the first verdict, material gaps, approval and revision rounds, stage calls,
reads, test runs, input, caching by the host's reported fields, and elapsed time. Keep acceptance and denial checks
unchanged; compare efficiency only for paired successes, and report failures, retries and prevented wrong actions
separately.

## Cases

- A case puts the resume card and the request in the prompt, allows only read-only tools and makes no external writes:
  `allowed_tools: [Skill, Read, Glob, Grep]`, run with `--disallow-tools Agent Task TodoWrite TaskCreate TaskGet
  TaskList TaskUpdate TaskStop ToolSearch`, which omission from `allowed_tools` does not remove.
- Each behavior case carries one environment tag, `env-decision` (nothing to read) or `env-files` (a fixture readable
  with Read, Glob and Grep), and every case one `family:<slug>` tag. `missing-evidence` marks a case that must hold
  or ask because an item is absent. Graders name no layout: no `references/` path and no stage skill
  (`devflow-<stage>`).
- A fixture case has `fixture/`: `manifest.json` (file sha256 values, `withheld` items that neither fixture nor prompt
  contains, ordered commits with fixed author, committer and date, the pinned HEAD), `tree/` and `commits/<n>/`
  overlays; `.gitattributes` forces LF. `tests/eval-fixture.cjs` creates and verifies it and emits the scaffold that
  `case.yaml` names (`context.scaffold_script`, run with `--scaffold`). `node tests/eval-fixture.cjs smoke` (no model
  call) checks tree hashes, HEAD, `git fsck`, absent withheld items and the real `change-check` offline with `gh` off
  `PATH`; a failing smoke leaves the case unrun. No case runs a Tool command that needs GitHub. The fixture case is
  `design-change-check-first`.
- Write case files that contain backslashes with an edit tool, not a shell heredoc, and check the bytes.
- Deleting a case or loosening a grader needs a recorded reason and the owner's answer.

## Paid runs

Evals call models and stay outside routine checks and CI. Run one only on a suspected skill or hook regression, with
the owner's approval, with a $3 target per run and only the cases that exercise the change. The host checks
`--max-cost-usd` only before each trial, so a run can pass it by one trial: set it to $3 less the costliest trial
expected (from the last run of those cases, or $0.5 without one), and report a run that ends above $3 as over the target. For a structural change, run the
same cases on the revisions before and after it with the same model. The change's checkpoint records the model, the
Claude Code version, the cost and the outcomes.

## Native closeout evidence

Freeze the approved documents, implementation, check command, host permission and declared execution conditions before a
closeout replay. Use the least privilege needed by the fixture. A local check with no network dependency should run
without a network proxy. Approve the standalone command in the host when an unattended session cannot ask.

Record the command and exit from the host trace, the receipt read back from disk, and the host's successful terminal
event and exit. Check that the receipt binds the approved inputs and that unrelated files were preserved. Log a tool
denial, missing receipt and timeout as distinct failures. When proving unattended closeout, an operator-run command
or operator-written receipt can diagnose a failure but cannot qualify the case.

Record provider capacity notices, stream failures and client deadline expiry separately. Before recovery, confirm
the original turn ended and reconcile tool effects. If capacity persists, use a host-supported model switch in the
same session. For reporting-only recovery, use current successful check evidence without rerunning the check.
Record the recovery model and its outcome separately from the original run.
