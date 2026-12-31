# Session band contract

This spec owns what `hooks/band/` draws above the prompt (tests in `tests/band.test.js` and `tests/band/`).

Claude Code 2.1.304 or later draws it, in the terminal and the desktop app. Codex has none. It informs the user only:
the model does not see it, and no gate, approval or review relies on it.

- **Stage.** In a project with `docs/risk-paths.txt` or `docs/changes/`, one of:

  | Stage | Shown when |
  |---|---|
  | `📝 Planning` | The change lacks an approval it needs: its contract is not approved or changed since, or listed paths changed without one |
  | `👍 Approved` | The contract is approved and nothing outside its folder changed yet |
  | `🔨 In progress` | Work has begun and not everything is pushed |
  | `🔍 In review` | Work has begun, and everything is committed and on the branch's own remote ref; a new edit brings back `In progress` |
  | `✅ Done` | The branch was worked on, then merged into the default branch, and nothing changed since |

  A branch without changes or a contract, a protected branch without edits and a detached HEAD show none. `❔ Stage unknown` stands for a
  state Git or the helper cannot tell: one that is missing or fails never reads as approved.
  The stage is worked out from Git and the [helper](checks.md) at each refresh and never stored.
  Protected are the branches of the [edit guard](workflow.md#edit-guard): `main`, `master` and the one `origin/HEAD` names, compared without case.
  Such a branch is measured against the remote branch of exactly its name, any other against the default branch.
- **Need.** Beside the stage, in yellow, the first of these that must happen before the change goes on: `needs branch` (edits on a
  protected branch), `needs contract` (listed paths without one), `needs one contract` (several), `needs approval` (none or an invalid record,
  though work began), `needs new approval` (changed after approval). It never replaces the stage.
- **Figures.** The context 🧠, each plan limit the account has 🕔 📅 with its reset time 🔄 from 70%, and the tokens 🪙 since the
  band loaded or `/clear`, without cache reads and only once there are any. The cost 💰 is the host's estimate at list price, not a bill, and no charge
  inside a subscription. It shows from zero on. Context and limits change colour at 70% and 85%. `🧊` appears once the prompt cache has
  expired, with the tokens to be cached again. The terminal adds the branch 🌿
  and the model 🤖, which the desktop app shows itself.
- **Width.** Where one row is too wide there are two: branch and stage, then the figures and the model. A terminal separates the entries with
  `│`. Its second row still too wide drops the model. Either row too wide even then goes on in a further one, broken between two entries.
  The desktop app draws proportional text, so the width it reports in cells does not tell what fits. It gets one row only where that needs at most four
  fifths of that width or there is no stage. Its entries stand apart without `│`, so a row the app wraps itself still reads well.
- **Switch.** The plugin option `band`, on by default and listed in `/config`, turns off the band alone. It hides no status line, setting or other plugin's row.
- **Limits on itself.** It writes no file and uses no network. Model responses pass on unchanged even when counting them fails. Only in a
  devflow project does it start a process, at most once a second: the plugin's own `hooks/band/state.cjs`. That runs Git like the
  [edit guard](workflow.md#edit-guard), without inherited Git variables or programs the repository names (fsmonitor, clean filters, Git LFS
  extensions, signature checks, hooks), and the plugin's own helper, never a project's copy. It leaves the index as it is and follows no `.git` file to
  a network share.

It is a hint. `In review` follows a push, seen in the local `origin/<branch>`, so it can show before a pull request exists and tells nothing of its
reviews or checks. `Done` proves neither a passed review nor a deployment. It needs a merge commit and a fetch: a squash merge
never shows it, a fast-forward shows none, and neither does a branch first checked out here after its merge or without its reflog. Changes made outside the session show at the next message. A Git LFS file can read as edited where the repository configures the
filter or an extension. The state is unknown without `origin/<default branch>`, on a protected branch without a remote branch of its name (an old local `master` after a
rename) and in a reftable repository. Another plugin's band adds its own row. The contract is not named, so one whose name differs from the branch shows only by its state.
[Checks](../development.md#session-band).
