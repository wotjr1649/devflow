# Contract: the session band's cost without a tilde

## Goal
People who use Claude Code read the session's cost in the band as a plain amount, `💰 $12.40`, without a mark that adds nothing for them.

## Done when
1. The band shows the cost as `💰 $0.00` from zero on, in the terminal and in the desktop app, without `~`. Check: the tests of the line
   and the drawing tests, changed first and failing before the code changes.
2. The amount, its source, its place, its colour and when it is left out stay as they are, and so does every other part of the band. Check: the
   existing tests, changed only where they expect `~`.
3. The band spec and both READMEs still say that the cost is Claude Code's estimate at list price and not a bill. The spec and the example in
   the README no longer show the mark. Check: the diff.
4. `sh scripts/verify.sh`, the drawing tests and `claude plugin validate` pass.

## Out of scope
Any other figure or stage, another way to compute the cost, the version, the release and host updates.

## Decisions
- The owner finds the tilde needless (2026-12-31).
- Technical: this replaces only the `~` that the finished contract `session-band` asked for. That contract stays as the record of its time.
- Technical: `0.35.0` is not published, so the change can go into it without another version.

## Risks and undo
- The band itself no longer tells that the amount is an estimate, and a subscriber could read it as a charge. The spec, both READMEs and
  the release notes say it is not.
- Undo by reverting the pull request. Nothing is irreversible.
