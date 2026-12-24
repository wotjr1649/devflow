# Contract

## Does the change need one
The core (`../core.md`) names the cases. A shared interface is one other systems rely on. Large means several pull requests, or competing designs the owner would choose between.

You and the reviewer may raise a change. Only the owner lowers one, and a listed path only by changing the list. Without a list, report your judgment in one line.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap. Then fill in the [template](../assets/contract.md) as `docs/changes/<id>/contract.md`. For several pull requests add an empty file `open` beside it; the last one deletes it.

If it concerns authentication or permissions, secrets, data deletion or migration, or approval or safety rules, get one audit of the text, no second one, by a fresh read-only agent briefed as a reviewer.

## Get approval
Run `approval <folder>` and ask the user once, with the scope, risks, audit findings, your changes for them, and the digest. Only the user approves that exact text; silence, a part or another choice is none. Then run `approve <folder> <digest> --by <name>` and commit `approval.json` with the contract when commits are authorized.

Any edit to the contract needs approval again. Show the diff since the approved commit, or say that no approved copy exists. A record received from elsewhere counts only after the user confirms it.

## Build
Build order goes in the pull request body. Ask first when the goal, criteria, scope or a risk would change.

A contract on the default branch without `open` is finished: new work needs a changed contract and new approval. An older `intent.md` folder works as before.
