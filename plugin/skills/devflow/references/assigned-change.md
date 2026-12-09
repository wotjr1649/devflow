# Assigned changes

Done when `change-check` passes or its hold is reported.
Only the user assigns a change, explicitly; an Issue, card, ledger task, plan, stage command or request to do or continue it alone does not, and that work runs no assignment lookup or `change-check`.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Run it first so the assignment, not earlier reads, picks the documents, and alone to match the host's authorized command. Use its ID, paths and proof, or HOLD and report why. `design`: plan or audit; `build`: implement or report status; `test`: after implementation.
