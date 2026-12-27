# Contract

The core names the only cases; neither the subject nor the size of a change brings one. May suggest one briefly. Only list edits exempt listed paths. Get missed approval with diff.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply. Then fill in the [template](../assets/contract.md) at `docs/changes/<id>/contract.md`. For multiple PRs add an empty sibling `open` until the last deletes it.

## Get approval
Flag criteria missing situation, result or check. Ask with scope, risks and `approval <folder>` digest. Only the user approves that exact text; silence, a part or another choice is none and leaves no note. After approval of a part, ask again and show the digest. On approval run `approve <folder> <digest> --by <name>`. If authorized, commit record and contract.

Reapprove contract edits. Show diff from approved commit or note absence. User confirms outside records.

## Build
Put build order in the PR body. Ask before changing goals, criteria, scope or risks. For new work revise and reapprove finished contracts (default branch without `open`). Support `intent.md`.

## Adopt devflow
Only when asked to adopt, propose for AGENTS.md:
```markdown
Load the devflow skill before changing docs/risk-paths.txt or a path it lists, for multiple PRs or a requested contract, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

Read-only: session core, documented check/source, risk list, required gate per target rules. Flag unknowns/no Git.
Git root `git check-ignore -v --no-index .work/ .work/x artifacts/ artifacts/x`: four positive matches from committed `.gitignore`. Propose missing `/.work/`, `/artifacts/`. Report edits/exceptions/tracked paths.
Keep text/endings, skip links/junctions. Show full new files/diffs with setup. Edit and verify after one plan/contract approval.
