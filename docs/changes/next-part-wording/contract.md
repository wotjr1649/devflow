# Contract: say the misread rules plainly and go on to the next part of an approved change

## Goal
An agent that reads the shipped texts does what they mean. When a part of an approved change is merged, the work goes on without the owner starting it
again. A contract is short enough to be read before it is approved.

## Done when
1. `SKILL.md` says that a user's handoff is a request to start now but grants nothing, and that `#` starts a comment in the risk list.
   `references/deploy.md` says that a default branch merge settled by hand gets the reviewer's check even for documents, compares full diffs without
   external diff programs, and shows the whole command for other open pull requests. Check: a reading test of the old and the new texts, with fourteen
   situations and the expected answers written first. The new texts bring no wrong answer.
2. After a part of an approved contract with several pull requests is merged, the agent starts the next without asking, on a new branch from the
   fetched default branch or on that part's existing one. It first waits until the merge and passing default branch CI are confirmed, and stops when the
   user says so. Every pull request body holds the whole build order, the merge question names the next part, and each merge needs its own grant.
   Check: `references/contract.md`, the workflow spec and the same test, stops included.
3. The length guide for a contract is about 500 words instead of 40 lines, in the workflow spec, the template and the decisions document. A longer one
   says why in the pull request body; nothing blocks it. Check: the texts.
4. The README shows what to say when nobody can answer, and names what still waits: contracts for listed paths, real data, permissions and merges.
   Check: the text.
5. No other rule changes. The core, hooks, helper, limits and version stay. The pull request lists every sentence cut for room and where its duty
   remains. Check: independent review, token budget, `sh scripts/verify.sh` and CI.

## Out of scope
The core, Haiku not asking first, the other diff options that only the workflow spec names, paid runs, tags, releases and host updates.

## Decisions
- The owner chose points 1 to 3 (2026-12-31). After the next release the shipped rules change only for a defect met in real use or on request.
- The core stays. The owner had chosen to shorten its test rule to fit an exception for when nobody can answer, but trials with the unchanged core
  showed no need. With the user there, Sonnet asked first in 3 of 3. Told that nobody can answer, it chose, went on and listed its choices in 5
  of 5, and still waited for approval where a path was listed. An exception could make agents ask less.

## Risks and undo
- The trials are few, used two tasks and also loaded the owner's own instructions, so other users may see something else. Opus and Codex were not
  tried and may still stop when nobody can answer. The author graded the reading test.
- The next part may start when the owner wanted a pause. The merge question names it, so one word stops it.
- 24 of the 38 contracts here exceed 500 words, so the guide asks for shorter ones than today.
- Undo by reverting the pull request; the next-part rule has its own commit. Nothing is irreversible.
