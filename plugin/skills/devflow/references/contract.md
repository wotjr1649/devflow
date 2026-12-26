# Contract

The core names the only cases; neither the subject nor the size of a change brings one. You may suggest one in a sentence. Only list edits exempt listed paths. Get missed contracts approved with the diff.

## Write it
Until the user answers the open decisions, change no draft, not even to fill an obvious gap; name the gap in your reply. Then fill in the [template](../assets/contract.md) at `docs/changes/<id>/contract.md`. For multiple PRs add an empty sibling `open` until the last deletes it.

## Get approval
Ask with scope, risks and digest from `approval <folder>`. Only the user approves that exact text; silence, a part or another choice is none and leaves no note. After approval of a part, ask again and show the digest. Once approved, run `approve <folder> <digest> --by <name>`. When authorized, commit `approval.json` with the contract.

Each contract edit needs approval. Show the diff from the approved commit or say none exists. Users must confirm outside records.

## Build
Put build order in the PR body. Ask before changing goals, criteria, scope or risks. For new work revise and reapprove finished contracts (default branch without `open`). Support `intent.md`.

## Adopt devflow
Only when asked to adopt, propose missing AGENTS.md lines.

```markdown
Load the devflow skill before changing docs/risk-paths.txt or a path it lists, for multiple PRs or a requested contract, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

At Git root run `git check-ignore -v --no-index .work/ .work/x artifacts/ artifacts/x`. Require four positive matches from committed `.gitignore`. Propose missing `/.work/`, `/artifacts/`. Report local changes, exceptions and tracked files (`git ls-files`) without edits.

Keep text and endings. Skip links and junctions. Show full new files and diffs including setup. Edit after one approval (plan or required contract). Verify safely and report.
