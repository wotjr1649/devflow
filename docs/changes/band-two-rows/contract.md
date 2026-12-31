# Contract: tidy rows in the session band, also in the desktop app

## Goal
Where the session band does not fit on one row, it breaks where it reads well: the stage first, then the figures. Today the desktop app breaks it
anywhere, which leaves one figure alone on a second row behind a stray `│`.

## Done when
1. In the desktop app the band takes two rows, the stage with what it needs and then the figures, spaced without `│`. Example:
   `✅ Done`
   `🧠 86K/1M   🧊 45K to cache again   📅 54%   🪙 133K   💰 $150.92`
   It takes one row only where that needs at most four fifths of the width the app reports, or where there is no stage.
   Check: tests at that width, one cell less, and without a stage.
2. Figures too wide even for a row of their own go on in a further row and are never broken inside. The desktop app wraps them itself. In the
   terminal the model is dropped before that, as today, and the band breaks the row between two entries. Check: tests at small widths.
3. No row starts or ends with `│`, and no figure is lost apart from the terminal's model. Check: a test over every width from 1 to 200 cells,
   and a drawing test that the desktop row holds no `│`.
4. The texts, their order, colours, the stages, the `band` option, what the band reads and starts, and a terminal line that fits today stay as
   they are. Check: the existing tests, of which only the checks change that pin a single desktop row, its `│`, or an unbroken second
   terminal row.
5. The band spec and the README tell the new rows. Codex, the core, the edit guard, `hooks/hooks.json` and the merge gate keep their bytes.
   Check: the diff, `claude plugin validate`, `claude plugin test .` and `sh scripts/verify.sh`.
6. The owner looks at a wide and a narrow desktop window before the merge. No paid model run is made for it.

## Out of scope
Shorter texts, other figures, the text size, the version, the release and host updates.

## Decisions
- The owner showed the broken line and allows two rows in the desktop app (2026-12-31).
- A trial copy in the owner's desktop app settled the layout (2026-12-31): the app reported 75 cells and wrapped a row of 75. It draws proportional
  text, so a count of cells cannot tell what fits.
- Technical: without `│` a row that the app wraps on its own still reads well, so a wrong width does no harm. The signs already set the figures
  apart. The terminal counts exactly and keeps `│`.
- Technical: in the trial 62 of the 75 reported cells fit on a row and 75 did not, so four fifths (60) is on the safe side for that font.
- Technical: a pull request of its own, because the merge gate takes one change each and this one can be undone without the review rules.

## Risks and undo
- The band takes one more line above the prompt in all but wide desktop windows.
- A font much wider than the one tried can still leave one figure alone on the next row, without a stray `│`.
- The trial copy lives outside the repository, loads only in the owner's own session and is removed after the check.
- Undo by turning the option off, or by reverting the pull request and releasing again. Nothing is irreversible.
