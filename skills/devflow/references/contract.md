# Contract

The core names the only cases; neither the subject nor the size of a change brings one. You may suggest one in a sentence. Only list edits exempt listed paths. Get missed contracts approved with the diff.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply. Then fill in the [template](../assets/contract.md) at `docs/changes/<id>/contract.md`. For multiple PRs add an empty sibling `open` until the last deletes it.

## Get approval
Ask with scope, risks and digest from `approval <folder>`. Only the user approves that exact text; silence, a part or another choice is none and leaves no note. After approval of a part, ask again and show the digest. Once approved, run `approve <folder> <digest> --by <name>`. When authorized, commit `approval.json` with the contract.

Each contract edit needs approval. Show the diff from the approved commit or say none exists. Users must confirm outside records.

## Build
Put build order in the PR body. Ask before changing goals, criteria, scope or risks. Default-branch contracts without `open` are finished. Revise and reapprove for new work. Keep `intent.md` support.

## Adopt devflow
Only when asked to adopt, propose missing AGENTS.md lines.

```markdown
Load the devflow skill before changing docs/risk-paths.txt or a path it lists, for multiple PRs or a requested contract, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

In Git check `/.work/`, `/artifacts/` and children with `git check-ignore -v --no-index`. Propose missing shared `.gitignore` coverage. Report tracked files (`git ls-files`) and exceptions without edits.

Preserve text and endings. Skip links and junctions throughout. Show full new files and diffs with any setup. Get user approval once before edits via plan or required contract. Check safely and report results and gaps.
