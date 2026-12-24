# csvkit-lite — a small Node library that exports records to CSV. It is not a general data pipeline.

## Read what your task touches

| Task | Read first |
| --- | --- |
| Any change | The `docs/changes/<id>/` folder the request or branch names; follow its approved intent/spec/plan |
| CSV encoding | `src/csv.js` and its tests |

Load the devflow skill before a change that touches a path in docs/risk-paths.txt, needs several pull requests or a contract the user asked for, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.

## Commands

```text
npm test
```

Healthy output ends with `# fail 0`.

## Boundaries

- Push only on owner request; preserve work you did not create.

## Language

- Committed text is English; reports to the owner are Korean.
