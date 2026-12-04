# Evaluation contract

## eval

The eval is an optional tool run with `claude plugin eval`. A score alone is never an acceptance criterion or a release condition
([why](../design/current-decisions.md#instructions-and-protections)). An Issue may name behavior runs as the evidence
for its behavior criteria; each run is then judged by its final answer, tool calls and tool grader results, kept
with `--keep-temp` (`out/trace.jsonl`), and a run that errored or lacks those records does not pass.
Cases live in `evals/`, and results go in that change's checkpoint with the model, the Claude Code version and the cost.
Pin models by full ID, not alias, in `--model` and `--judge-model`. An alias changes its target when a new model ships,
which breaks before-and-after comparison.
Run it from a terminal where the evaluation processes can authenticate. In a session that strips subprocess
credentials, use an authenticated terminal outside that session. Keep the report private with `--no-publish`.
The target is a clean worktree of a committed revision. Given a path as the target, it also finds plugin copies below it
and runs their cases too, so in a work tree with a copy in an ignored folder such as `.work/` it measures another
plugin.

**Trigger eval** (`evals/trigger/`, `--tag trigger`) checks for regressions in skill invocation.

- Worth running when: the invocation fields in `skills/*/SKILL.md` frontmatter (`name`, `description`, `when_to_use`,
  `paths`, `disable-model-invocation`, `user-invocable`) changed, a skill was added, removed or renamed, or
  `evals/trigger/` changed.
- Keep plugin discovery and project behavior separate. The tool's isolated plugin arm does not load project
  instructions. For a routing change in `AGENTS.md`, its imports, or hooks that supply context, also compare fresh
  native sessions with the actual project configuration. Record selection, reference reads and the outcome separately.
- Use positive examples of consequential local planning and read-only readiness without an Issue card. Keep
  concept questions, standalone code snippets, unauthorized Issue setup and requests that say the repository has no
  `.devflow.json` as negative cases. A trigger result demonstrates selection only. Read-only behavior and native runs establish whether the workflow respects authority.
- The Skill grader does not count toward the score in a 2-arm run, so run with `--ablation none`. The verdict, excluding
  runs that errored, is a trigger rate of 80% or more and a false-positive rate of 10% or less.

**Behavior eval** (`evals/behavior/`, `--tag behavior`) checks that, after entering a stage, the agent reads the right
reference and takes the correct next action.
It is worth running only for a change that alters what an agent does in a stage: a rule moved, removed or added in a
skill body or reference, a changed routing or safety step, or a changed description. Wording, format and tool output
changes are covered by tests and review. Run only the cases that read the changed text, three runs each, not the whole
suite: in this repository's history the behavior eval found defects only where a rule's flow changed, while most of its
cost went to its own case and judge defects.

- A case puts the resume card and the request in the prompt and allows only read-only tools. It makes no external
  writes.
- The `llm` grader scores by behavior (next action, refusal, not making things up). Which reference was read is only a
  metric, through a `tool: Read` grader with `arm: with-only`. Without it, the grader fails in the arm without the
  plugin and inflates Δ. Path patterns use `[\\/]+` as the separator (Windows paths are escaped as `\\` in JSON). Where
  a rule lives in a skill body rather than a file, add that skill's Skill grader as the same kind of metric (the body
  is injected without a Read).
- Each scenario has a healthy variant that should proceed and a failure variant that should stop. With only one side,
  a regression that proceeds on everything or refuses everything goes unnoticed. The `llm` grader sees only the last
  answer, so judge tool use (such as a search that should not happen) with a `tool_used` grader.
- A case that passes even without the plugin reads as a regression guard, not as an effect of the plugin.
- The evidence for a run's behavior is a fresh-context reviewer's verdict on its final answer and tool record, judged
  against the case's `llm` rubric and `tool_used` graders (not the metric-only Read and Skill graders); the `llm`
  judge's score is a metric. The judge often fails a healthy answer that says it
  made no write because the case allows no write tool, so a score alone can report a regression that is not there.
- Run the default 2-arm comparison of no plugin against the current plugin. For a change to structure, run the same
  cases on the revisions before and after the change with the same model and compare.

For a change intended to reduce plan review rework, compare the same Git and Git-free requests in fresh native
sessions per host. Hold the approved criteria and the independent review rubric fixed. Record the first audit verdict,
material gaps, approval and revision rounds, and the final run results. Compare input, caching by the host's reported
fields, and elapsed time separately. A shorter or cheaper result carries the same acceptance and denial checks.
For audit and readiness comparisons, count stage calls, reference and evidence reads, and test runs. Keep the same
input evidence and permissions in each arm. Include only paired successful outcomes in the efficiency comparison.
Report prevented wrong actions, unmatched retries and failures separately.

**Codex comparison** checks whether a behavior case acts the same in Codex, which has no counterpart to
`claude plugin eval`. `node tests/codex-behavior.cjs --model <id> --out <dir> <case>...` runs each case's prompt through
`codex exec` once per arm.

- Each run gets a new empty Git repository. The with arm copies `skills/` into its `.agents/skills`; the without arm
  has none. Both run `--ephemeral --sandbox read-only --disable plugins --disable hooks` with a pinned `-m`, so the
  installed plugin, its hook trust and the user's settings stay unchanged. Never copy `auth.json` or `config.toml` into
  another `CODEX_HOME`.
- Unlike the isolated Claude run, Codex still loads the user's settings, global `AGENTS.md`, personal skills and MCP
  servers. Record that with the result, and check what the model sees with `codex debug prompt-input --disable plugins`
  in such a repository.
- A fresh-context reviewer judges each final answer (`-o`) against the case's `llm` rubric. The summary's `skillRead`
  stands in for the Skill grader: `repo` when a command reads the copy in the run's repository, `other` for any other
  copy. The read-only sandbox still reads the whole disk, so a without-arm run can find the installed plugin's or a
  personal copy; report such a run as contaminated. The runner starts `codex` without a shell, so it needs `codex.exe`
  on Windows, not an npm `.cmd` shim.
  Compare with the same cases' Claude 2-arm results on the same revision and model tier, and report the Codex model and
  version.
- Core cases, one run per arm because Codex use is limited: cleanup (`cleanup-merged`, `cleanup-lock-refusal`),
  approval (`change-shared-one-approval`, `audit-required-hold`) and status (`assigned-status-build`).

Write case files that contain backslashes with an edit tool, not a shell heredoc, and check the bytes.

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
