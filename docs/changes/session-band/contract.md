# Contract: a session band in Claude Code

## Goal
People who use devflow in Claude Code see, in one line above the prompt, how far the current change is, what holds it up, and how
much context, plan limit, tokens and money the session uses. It arrives with the plugin and can be turned off. Codex is unaffected.

## Done when
1. In a devflow project on a task branch the band shows the stage, worked out from Git and the approval helper each time:
   `📝 Draft`, `👍 Approved`, `🔨 In progress` (changes not committed yet), `📦 Committed`, `🚀 Pushed`. A change that needs no contract
   shows the last three. A default branch, an unchanged branch and other projects show no stage.
   Check: tests of the stage logic, and one pass through every stage in a temporary repository with a local remote.
2. A problem replaces the stage or marks the branch, in English, after `🚨`: edits on the default branch, a contract that is not
   approved once work began, changed after approval or has an invalid record, listed paths without a contract, several contracts,
   and a state that cannot be read. A missing or failing helper never reads as approved. Check: a test for each.
3. The band also shows context use 🧠 and each plan limit the account has 🕔 📅 in figures, coloured from 70% and 85%, the reset time
   from 70%, the session's tokens 🪙 without cache reads and its cost as `💰 ~$1.24`, `~` for the host's estimate, both from zero on, and
   `🧊` with the tokens to be cached again only once the prompt cache has expired. The terminal alone adds the name of the project folder
   📁, without its path, the branch 🌿 and the model 🤖, which the desktop app shows itself. A warning of edits on the default branch
   shows in both. Dots, the contract name and bars appear in neither. Check: tests of the text and drawing.
4. When the line is too wide it drops the model, then the folder. Branch, stage, figures with tokens and cost, and warnings stay.
   Check: a test at each step.
5. A plugin option, on by default, turns off the band alone; core delivery and the edit guard keep working. The band never hides or
   changes a status line, a setting or another plugin's row. Check: a drawing test with the option off, and the diff.
6. Codex loads what it loaded before: only the Claude manifest names the band, and `hooks/hooks.json`, `hooks/core.json` and
   `hooks/guard.cjs` keep their bytes. Check: the manifest test, changed first to allow this one entry for Claude and none for Codex.
7. The band writes no file, uses no network and adds nothing to the model's context. It passes model responses on unchanged, also when
   its own counting fails. It runs Git only in a devflow project, with the guard's protections against inherited Git variables and
   programs a repository supplies, and runs the plugin's own helper, never a project's copy. Check: tests of the calls it makes.
8. The package contains the band and no test of it. The specs, policies with their pinned manifest link, both READMEs, development
   guide and design decisions state what the band reads, how to turn it off, its limits and the Claude Code version it needs.
   Check: package and link tests, `claude plugin validate`, `sh scripts/verify.sh` and the token budget.
9. The owner looks at the band in one terminal and one desktop session in ordinary use before the merge. No paid model run is made for it.

## Out of scope
A Codex band, pull request and CI state, session ID, path and address, a slash command, translations, the owner's own
status line script and settings, the version change, the release and host updates.

## Decisions
- The owner wants it shipped with the plugin, whole and on by default, with an option to turn it off (2026-12-30). A band with only the
  stage was rejected, because Claude Code draws one row per plugin and the figures would need a second one.
- The owner chose the items, emoji labels and English stage names. After seeing the first build the owner took out the dots, the contract
  name, the folder and the bars, and had `Editing` renamed, which read as Claude editing at that moment (2026-12-30). Dots changed
  between three and five, moved back after a push and looked finished before review and merge.
- After seeing the second build the owner asked for tokens and cost at all times and for the folder name in the terminal again, and
  then took the branch out of the desktop line, which the app shows already (2026-12-30).
- Warnings are in English, as all tracked text here. The owner's trial version had them in Korean.
- Technical: a separate `hooks/claude-band.json`, named only in the Claude manifest, loads a module in `hooks/band/`. ponytail 5.3.3
  ships its band to both hosts this way. A trial copy of this repository with that layout passed `claude plugin validate`.
- Technical: CI tests the logic with Node alone. Drawing tests need `claude plugin test`, so they run locally and the pull request
  records them. No dependency is added.
- Technical: the band's specification is a file of its own, `docs/specs/band.md`. `docs/specs/workflow.md` has no room for it under the
  5,000 token limit and only names it.
- The stage is computed and never stored, which keeps the rule against work memory. Token totals live only in the host's session state.

## Risks and undo
- Everyone who updates gets a new line. The release notes must say so and how to turn it off. A narrow window can wrap it, and another
  plugin's band adds its own row.
- Mods are a young Claude Code feature. A host change can remove or break the band; the core and guard are separate hooks and stay.
  Older hosts may show no band. The needed version is stated from the documentation and checked only on the installed one.
- A contract whose name differs from the branch is not named in the band; the helper names it.
- The stage is a hint. `Pushed` relies on the local `origin/<branch>`, a merge shows only after a fetch, and edits made outside the session
  show at the next message. It proves neither review nor merge.
- In a devflow project each refresh starts a few Git processes, at most once a second. The trial took 43 to 152 ms.
- The cost is the host's estimate at list price, not a bill; a subscription is not charged by it. It is left out where the host keeps none.
- Token counts start when the band loads and leave out compaction, so after a resume the cost can cover more than the tokens.
  Some terminal fonts may lack an emoji.
- After the release Codex may ask for trust again, as with every update.
- Undo by turning the option off, or by reverting the pull request and releasing again. Nothing is irreversible.
