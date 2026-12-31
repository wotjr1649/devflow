# Contract: choices and approvals go in the question tool, and a subfolder hides nothing from the merge check

## Goal
The owner gets each choice and approval as options to pick instead of a question at the end of a long reply. A merge changed by hand is seen even when
the check runs in a subfolder of a repository that sets `diff.relative`. The skill texts have room for both without cutting other duties.

## Done when
1. When an agent needs the user to choose or approve something, such as a merge, the core tells it to use a question tool if it has one.
   `references/contract.md` says the same for contract approval. Without such a tool the agent asks in its reply as before. The rule is in
   `docs/specs/skills.md`. Check: a test of the texts, and `hooks/core.json` generated from the new core.
2. When the user asks `decision-interview` for only one question, it asks in the question tool if there is one. It replies with one line when there is
   none or when the user asks for one line. Check: a test of the text. The eval case `decision-question-only` stays as it is.
3. Both ways a merge passes without a reviewer cover the whole repository: `references/deploy.md` and `docs/specs/workflow.md` each name
   `--no-relative` for the comparison of the full diffs and for `git show --remerge-diff`. Check: a test in a real repository with
   `diff.relative=true`, run in the subfolder the pull request changed, where the merge changed a file outside it by hand: both ways show it, and a
   merge Git made alone still passes. The test fails before the change.
4. `references/deploy.md` again asks to reproduce an incident minimally only when possible, as the spec does. Check: the text.
5. The limit for the core, the entry and the four references together is 3,000 tokens instead of 2,600, in `docs/specs/skills.md` and in the token
   budget test. Every other limit stays, 700 for the core and for its delivered text included. Check: the diff and the token budget in CI.
6. No other rule changes, and any text cut to fit keeps its meaning; the pull request lists each cut. The edit guard, the band and the version
   0.37.0 stay. Check: the diff by the independent reviewer, `sh scripts/verify.sh` and CI.

## Out of scope
The words "Ask the user" in the edit guard's reason, other skills, sentences cut in earlier changes, a rule against weakened tests, paid model runs,
tags, releases and host updates.

## Decisions
- The owner chose these three items for one contract and one pull request, and the places for the question rule (2026-12-31).
- The owner raised only the total, because the room made on 2026-12-26 was used up in five days (2026-12-31). The limits per file add up to 2,950, so
  from now on they are what holds the texts short.
- The owner chose one plain line when the user asks for one line, and the question tool for any other single question (2026-12-31).
- Technical: the rule says "if there is one", since Codex by default offers `request_user_input` only in Plan mode.
- Technical: `--no-relative` in the commands holds wherever they run. A rule to run them at the root could be missed. Git has the option since 2.28.
- Technical: the reasons go to `docs/design/current-decisions.md`, and `SOURCES.md` records the change to `decision-interview`.

## Risks and undo
- A model may still ask in plain text. In one session it did so 9 times although its instructions already named the tool. No paid run measures the
  effect here.
- The delivered core stays within a token or two of its limit of 700, so the next addition to it needs a cut.
- The core changes, so Codex users have to trust the plugin's hooks again after the next release, and that release needs a real-use run on each host.
- Undo by reverting the pull request, and by a release once it is published. Nothing is irreversible.
