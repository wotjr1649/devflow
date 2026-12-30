# Session band contract

This spec owns the line `hooks/band/` draws above the prompt (tests in `tests/band.test.js` and `tests/band/`).

Claude Code 2.1.304 or later draws one line above the prompt, in the terminal and the desktop app. Codex has none. It informs the user only:
the model does not see it, and no gate, approval or review relies on it.

- **Stage.** On a task branch of a project with `docs/risk-paths.txt` or `docs/changes/`: `📝 Draft`, `👍 Approved`,
  `🔨 In progress`, `📦 Committed`, `🚀 Pushed`. `In progress` means that files differ from the default branch and something is not committed,
  not that the model is editing now. A change without a contract shows the last three. The default branch, a detached HEAD and an unchanged
  branch show none.
  The stage is worked out from Git and the [helper](checks.md) at each refresh and never stored.
- **Problem.** `🚨` takes the place of the stage: edits on the default branch, a contract not approved once work began, changed after
  approval or with an invalid record, listed paths without a contract, several contracts, or a state that cannot be read. A helper that
  is missing or fails never reads as approved.
- **Figures.** The context 🧠, each plan limit the account has 🕔 📅 with its reset time 🔄 from 70%, and the tokens 🪙 since the
  band loaded or `/clear`, without cache reads. The cost 💰 is the host's estimate at list price, marked `~`: not a bill, and no charge
  inside a subscription. Both show from zero on. Context and limits change colour at 70% and 85%. `🧊` appears once the prompt cache has
  expired, with the tokens to be cached again. The terminal adds the name of the project folder 📁, the
  branch 🌿 and the model 🤖, which the desktop app shows itself. A warning of edits on the default branch shows in both.
- **Width.** A line that is too wide drops the model, then the folder.
- **Switch.** The plugin option `band`, on by default and listed in `/config`, turns off the band alone. It hides no status line, setting or other plugin's row.
- **Limits on itself.** It writes no file and uses no network. Model responses pass on unchanged even when counting them fails. Only in a
  devflow project does it start a process, at most once a second: the plugin's own `hooks/band/state.cjs`. That runs Git like the
  [edit guard](workflow.md#edit-guard), without inherited Git variables or programs the repository names (fsmonitor, clean filters, Git LFS
  extensions, hooks), and the plugin's own helper, never a project's copy. It leaves the index as it is and follows no `.git` file to
  a network share.

It is a hint. `Pushed` relies on the local `origin/<branch>`, a merge shows only after a fetch, and changes made outside the session show at
the next message. A Git LFS file can read as edited where the repository configures the
filter or an extension. The state is unknown without `origin/<default branch>` and in a reftable repository. A narrow window can wrap the line, and
another plugin's band adds its own. The contract is not named, so one whose name differs from the branch shows only by its state.
[Checks](../development.md#session-band).
