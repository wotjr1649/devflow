# Contract: tidy rows in the session band, also in the desktop app

## Goal
Where the session band does not fit on one row, it breaks where it reads well: the stage first, then the figures. Today the desktop app breaks it
anywhere, which leaves one figure alone on a second row behind a stray `│`.

## Done when
1. In the desktop app the band stays one row when it fits. Otherwise it takes two, as in the terminal: the stage with what it needs, then the
   figures. Example:
   `✅ Done`
   `🧠 86K/1M │ 🧊 45K to cache again │ 📅 54% │ 🪙 133K │ 💰 $150.92`
   Check: tests of the rows at the width where all fits, one cell less, and without a stage.
2. When the figures alone are still too wide, they go on in a further row, broken between two figures and never inside one. In the terminal
   the model is dropped before that, as today. Check: tests in both surfaces at small widths.
3. No row starts or ends with `│`, and no figure is lost apart from the terminal's model. Check: a test over every width from 1 to 200 cells.
4. The desktop app draws proportional text, so the width it reports may not match what it draws. Before the code is final, a trial copy of the
   band shows in the owner's desktop app that the reported width can be relied on, also after the window is resized. If it cannot, the desktop
   band breaks before the figures at every width whenever there is a stage, and the figures are spaced without `│`.
   Check: the result of the trial in the pull request.
5. The texts, their order, colours, the stages, the `band` option, what the band reads and starts, and a terminal line that fits today stay as
   they are. Check: the existing tests, of which only the one that pins a single desktop row changes.
6. The band spec tells the new rows. Codex, the core, the edit guard, `hooks/hooks.json` and the merge gate keep their bytes.
   Check: the diff, `claude plugin validate`, `claude plugin test .` and `sh scripts/verify.sh`.
7. The owner looks at a wide and a narrow desktop window before the merge. No paid model run is made for it.

## Out of scope
Shorter texts, other figures, the text size, the version, the release and host updates.

## Decisions
- The owner showed the broken line and allows two rows in the desktop app (2026-12-31).
- Technical: the same function lays out both surfaces, so the terminal's rare third row breaks cleanly too. No dependency is added.
- Technical: a pull request of its own, because the merge gate takes one change each and this one can be undone without the review rules.

## Risks and undo
- The band takes one more line above the prompt in a narrow desktop window.
- A wrong width would break the line too early or leave the app to wrap it as today. Criterion 4 covers it.
- The trial copy lives outside the repository, loads only in the owner's own session and is removed after the check.
- Undo by turning the option off, or by reverting the pull request and releasing again. Nothing is irreversible.
