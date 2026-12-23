# Plan: one gate at the pull request, one contract, fewer documents and tests

Four pull requests deliver [the spec](spec.md), each from current `main`, on branches ending in `/simplify-workflow`. This
change follows the present rules until the last one merges.

## Files and order
1. **Tests.** These documents. The evaluation tools and their tests move to `evals/`; `scripts/verify.sh`; repeated shell
   combinations in `tests/core-hook.test.js`; `docs/development.md`. The slowest file sets the elapsed time: today
   `core-hook` (254 s), `eval-fixture` (243 s) and `change-approval` (165 s), measured under load.
2. **Helper and gate.** `devflow-check.cjs`, `devflow-gate.cjs` and their tests; `docs/risk-paths.txt`; `checks.md`; the
   file lists in `tests/skills.test.js`, `scripts/build-plugin-package.cjs` and `packaging.md`. CI still runs the old script.
3. **Gate in CI.** The `change-approval` workflow runs the base's `devflow-gate.cjs`; the old script and its tests end; the
   gate part of `repository.md`.
4. **Flow and text.** Core, entry, three references, two templates; the six stage skills and three old references end;
   `workflow.md`, `safety.md`, `skills.md`, the rest of `repository.md`, `branching.md` removed; `hooks/core.json`
   regenerated; eval cases and fixtures that use the old documents or commands; wording tests reduced to the safety rules;
   the package list, both manifests' texts, `distribution/README.md`, README, SOURCES, AGENTS.md, policies, development
   guide, design overview and current decisions. It archives this folder, the last archive move.

## Commands and expected assertions
- `sh scripts/verify.sh` and `node tests/devflow-token-budget.cjs`: exit 0. The four required checks pass on every pull
  request.
- `node skills/devflow/scripts/devflow-check.cjs approval docs/changes/simplify-workflow`: `build: ready`.

## Risks
- A shorter branch rule changed Codex behavior once before. The core's safety lines stay word for word, and the two hold
  cases run before the release. A failure restores the longer Build wording.
- A wrong direction in an ordinary change shows only at the pull request. The large-change rule covers the costly cases.
- An approval record is a file an agent can write, as today. The owner's approval is in the conversation, and the merge
  question is the last look.
- Users lose the stage commands. The release notes map each old name to the new document.
- Undo: revert the pull requests in reverse order. Contracts approved in between need the new helper.

## Rejected alternatives
- Keep six stages and only drop repeated reviews: saves little and keeps documents for steps that no longer exist.
- Keyword-style text: saves about 90 tokens per document over short sentences, and test rewrites lost words such as
  "only" and widened an exemption.
- No review for ordinary changes: nothing would catch what tests miss.
- Size or file count as the risk signal: misses a one-line permission change.
- A mark on finished changes: a forgotten mark would leave an old approval usable. A forgotten `open` only stops a later
  pull request.
- `pull_request_target` for the gate, which a pull request could not edit: a separate change, because it runs with the
  base repository's rights.
