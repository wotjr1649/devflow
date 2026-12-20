# Approval

## Drafts
For a build or a merge, read the change documents first. A folder with no `approval.json` and no Status line in those documents holds only drafts: both gates are unapproved, so hold for Design without running the helper. A folder whose documents carry Status lines keeps its helper check.

## Recording again in Git
Approve an `unverified` gate again with `approve` and a record-only commit once the user confirms its digest.

## Without Git
- Every gate reads `unverified (no git)`, which counts as `approved` once the user approved that digest in a conversation. A later session takes a matching record as that approval only in the user's own working copy and asks once for a copied, received or unknown-origin folder; until then hold.
- A later session keeps and reads no evidence file: it decides a criterion met only by rerunning its named check on the current files, and reports a review it cannot redo as open.
