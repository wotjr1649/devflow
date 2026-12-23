# Contract

## Does the change need one
Yes, when it
- touches a path in `docs/risk-paths.txt`;
- affects authentication, permissions, secrets, untrusted input, data exposure, deletion or migration, approval or safety rules, or an interface other systems rely on;
- cannot be undone; or
- is large: it needs several pull requests, or has competing designs the owner would want to choose between.

You and the reviewer may raise a change. Only the owner lowers one, and a listed path only by changing the list. Without a list, say your judgment in one line of the report.

## Write it
On a task branch, fill in the [template](../assets/contract.md) as `docs/changes/<id>/contract.md`. For several pull requests add an empty file `open` beside it; the last one deletes it.

If it concerns authentication or permissions, secrets, data deletion or migration, or approval or safety rules, get one audit of the text, no second one, by a fresh read-only agent briefed as a reviewer.

## Get approval
Run `approval <folder>` and ask the user once, with the scope, the risks, the audit's findings, what you changed for them, and the digest. Only the user approves; silence or another choice is no approval. Then run `approve <folder> <digest> --by <name>` and commit `approval.json` with the contract when commits are authorized.

Any edit to the contract needs approval again. Show the diff since the approved commit, or say that no approved copy exists. A record received from elsewhere counts only after the user confirms it.

## Build
Ask first when the goal, the criteria, the scope or a risk would change. After two failed fixes for one finding, return to the user.

A contract on the default branch without `open` is finished: new work needs a changed contract and a new approval. An older folder with `intent.md` works as before and moves unchanged to `docs/archive/<YYYY-MM-DD>-<id>/` when done.
