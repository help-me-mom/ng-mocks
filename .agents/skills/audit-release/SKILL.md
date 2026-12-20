---
name: audit-release
description: Audit ng-mocks before release, repeat after a merge, resume an audit, or finish a requested checkpoint. Compare the public API with the last release, fix confirmed defects and repeat independent reviews until a fresh round reports no issues. Use triage-issue for one reported defect.
---

# Audit a release

Read the [repository runbook](../../../AGENTS.md). Copy the applicable checklist to work notes.
Use the latest maintainer instruction to select the scope.

- **Full audit.** Repeat without a round or finding limit. A merge, a green build or approval of a fix
  alone does not end the loop. Continue between rounds without asking for permission.
- **Checkpoint.** If the maintainer stops new reviews, finish the current findings and their validation.
  Respect any limits on reviewer follow-up. Start no new round. Complete the requested handoff and stop.
  Label the result a checkpoint. Do not claim release clearance.

## Task list

- [ ] Pin the release, upstream and candidate. Restore any open review records.
- [ ] For a full audit, assign every public API to independent reviewers and challengers.
- [ ] Reproduce and fix confirmed issues. Record decisions and remaining gaps.
- [ ] Return fixes to the original reporters for verification within the authorized scope.
- [ ] For a full audit, repeat until an entire fresh round reports no issues on the same candidate.
- [ ] Validate the candidate. Open or update the PR when authorized. Check the final head.
- [ ] Report evidence, unresolved decisions and limits. Leave merging and publishing to the maintainer.

## Establish the comparison

Follow [worktree isolation](../../../AGENTS.md#worktree-isolation). Run these commands in the isolated worktree.

```sh
git fetch upstream --prune --tags
git status --short --branch --untracked-files=all
git rev-parse upstream/main HEAD
git describe --tags --abbrev=0 --match 'v[0-9]*' upstream/main
git diff --stat upstream/main
```

Check the tag against the latest published stable release. Verify that the refreshed upstream contains
the merged changes. A squash merge can change the commit ID. Fetching leaves the checkout unchanged.
After a merge, base the next candidate on the refreshed main branch. For an open PR, include its head.
Record staged, unstaged and untracked changes separately. Do not wait for unrelated dependency updates.

## Run the review loop

1. Use the [review assignments and records](references/review.md). Resume at the first incomplete step.
   For a checkpoint, use the existing findings and skip new assignments.
2. Follow [fix scope review](../../../AGENTS.md#fix-scope-review). Capture the failure before the fix.
   Check related paths and preserved behavior. Fix clear defects, including older ones.
   [Track choices that need a maintainer](../../../AGENTS.md#track-maintainer-decisions).
3. Return evidence to the same reviewers. Repeat fixes and rechecks until each reviewer clears the
   current candidate. A missing verdict or disputed report leaves the review open. At a checkpoint,
   skip any prohibited rechecks, record the gap and go to validation.
4. After the original reviewers clear their fixes, start a complete round with fresh reviewers and
   challengers. Repeat from step 1 for every finding. Continue to final validation only when every
   reviewer in a fresh round explicitly reports no issues on the same candidate.
   If validation requires a behavior change, reopen the relevant review.

## Validate and hand off

Follow the [validation and CI procedure](references/validation.md). Keep tests and limits intact.
Use the configured Docker commands and normal hooks. Explain any blocker before trying a workaround.
Submit an authorized PR after the review loop or at the requested checkpoint. Skip an empty PR.
If there is no PR, inspect CI on the audited upstream revision. State which local changes it excludes.
Report the revisions, fixed regressions, compatibility risks, reviewer verdicts, decision links,
checks and unverified areas. For a checkpoint, identify the next incomplete step for a future resume.
