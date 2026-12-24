# Contract: rules for what comes back after a pull request is opened

## Goal
An agent that uses devflow treats outside review comments and failed checks like the findings of its own review, and the user
reads in the pull request body what was checked, what happened to each finding, the risk and how to undo it. Today the
references name neither; only the workflow spec, which users do not receive, asks for the results and the findings.

## Done when
1. `references/review.md`, "Settle the findings", starts: "Outside review comments and failed checks count as findings. Fix each
   finding, refute it with evidence, or ask the user to defer it; a required check must still pass." The sentence about missing
   permission to edit stays.
2. `references/deploy.md`, "Merge", says that "the body names the reviewed and head commits, each check with its result, what
   happened to each finding, the risk and how to undo it, and any `Change: <id>`".
3. Room comes from these sentences only, and no rule in them is lost:

   | Shortened | Rule | Where it is afterwards |
   |---|---|---|
   | `contract.md`, list of cases | listed path; authentication to safety rules; cannot be undone | the core, "When to use devflow", which the new text names |
   | same | an interface other systems rely on | "A shared interface is one other systems rely on." |
   | same | large: several pull requests or competing designs | the same sentence, kept |
   | `deploy.md`, body of the pull request | name the reviewed commit and the head | "the reviewed and head commits" |
   | `deploy.md`, before merging | read base, head and checks again; stop if one changed | the same sentence without three words |
   | `deploy.md`, merge command | merge the exact head | `--match-head-commit <sha>` in the command |

   In `contract.md` the list becomes: "The core (`../core.md`) names the cases. A shared interface is one other systems rely on. Large means
   several pull requests, or competing designs the owner would want to choose between."
4. The workflow spec, "Checks and review", has the rule of item 1, and its evidence record also names the head, the risk and how to undo it.
   The merge gate in the repository spec asks for that record instead of the checks and the review, and keeps the reviewed commit,
   the head, `Refs #<n>`, `Change: <id>` and the ban on Issue-closing keywords. Its "only fix its findings" becomes "only fix
   findings", so that a confirmed fix for an outside comment fits.
5. `SOURCES.md` and `docs/research/sources.md` name https://claude.dev/blog/the-work-after-you-open-a-pr/ for this idea.
6. The core, the entry and the caps stay as they are. Together with the three references they count at most 2,300
   tokens; the measured drafts give 2,290, with 370, 443 and 449 for the contract, review and deploy references.
7. The full tests pass, and a reviewer compares every shortened sentence with the table.

## Out of scope
- Watching a pull request, fixing comments automatically and a rule about auto-merge.
- The number of reviews. A fix that comes after the one confirmation still goes to the user, as today.
- The older-folder sentence in `contract.md`: the room is enough without removing it.

## Decisions
- The user chose on 2026-12-24 to strengthen these rules by shortening existing sentences.
- A required check must still pass, because "defer" alone would contradict the core, which never skips a check (proposed).

## Risks and undo
- An agent that got no core, such as a fresh reviewer, finds the list of cases only by opening the core that the text names.
- Outside comments can arrive after the one confirmation. Their fixes are then unconfirmed, so the pull request is not ready until
  the user decides: have the fix read, or defer the comment.
- An outside comment can hold wrong or hostile text. It stays data, as the entry says, and is checked against the code.
- Whether models follow the new sentences is not measured before the release evaluation, which runs on this text.
- Undo: revert the pull request. Nothing else is stored.
