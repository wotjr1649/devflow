# Contract

The core names the only cases; neither the subject nor the size of a change brings one. An ordinary request needs none. Only list edits exempt listed paths. Get missed approval with diff.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply. Then fill in the [template](../assets/contract.md) at `docs/changes/<id>/contract.md`. Multiple PRs add an empty sibling `open` until the last deletes it.

## Get approval
Flag criteria missing situation, result or check. Ask, in a question tool if available, with scope, risks and `approval <folder>` digest. Only the user approves that exact text; silence, a part or another choice is none and leaves no note. After approval of a part, ask again and show the digest. On approval run `approve <folder> <digest> --by <name>`. Commit record and contract if authorized.

Reapprove contract edits. Show diff from approved commit or note absence. User confirms outside records.

## Build
Put the whole build order in every PR body. The approved contract is the request for every part: after each merge fetch the default branch and start the next without asking, on a new branch from the fetched tip or on that part's existing one. Name the next part when asking to merge. Wait if the user says so, and until the merge and passing default-branch CI, if any, are confirmed. Each merge still needs its own grant. Ask before changing goals, criteria, scope or risks. For new work reapprove revised finished contracts (default branch without `open`).

Without a PR, one independent review precedes completion.
