# Contract

## Does the change need one
The core (`../core.md`) names the only cases; neither the subject nor the size of a change brings one. You or a reviewer may suggest one in a sentence; the user decides. A listed path is lowered only by changing the list. If one was changed without a contract, the owner approves one together with the diff.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply. Then fill in the [template](../assets/contract.md) as `docs/changes/<id>/contract.md`. For several pull requests add an empty file `open` beside it; the last one deletes it.

## Get approval
Run `approval <folder>` and ask the user, showing the scope, the risks and the digest. Only the user approves that exact text; silence, a part or another choice is none and leaves no note. After approval of a part, ask again and show the digest. Once approved, run `approve <folder> <digest> --by <name>` and commit `approval.json` with the contract when commits are authorized.

Any edit to the contract needs approval again. Show the diff since the approved commit, or say that no approved copy exists. A record received from elsewhere counts only after the user confirms it.

## Build
Build order goes in the pull request body. Ask first when the goal, criteria, scope or a risk would change.

A contract on the default branch without `open` is finished: new work needs a changed contract and new approval. An older `intent.md` folder works as before.
