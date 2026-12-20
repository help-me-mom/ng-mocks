---
name: audit-release
description: Run the ng-mocks release audit and fix loop. Use for a full public API review, a repeat after a merge, or a request to keep fixing and independently reviewing until a fresh round has no findings. Use triage-issue for one reported defect.
---

# Audit a release

Use the [repository runbook](../../../AGENTS.md). Keep this checklist and the review records in work notes.
Run the loop without a limit on rounds or fixes. A merge or a green build does not end the audit.
Continue until an entire fresh round finds no issues. Do not pause for approval between rounds.

- [ ] Pin the latest public release, upstream main and the candidate.
- [ ] Assign all public APIs to independent reviewers and challengers.
- [ ] Reproduce each credible finding. Add regression tests and fix confirmed defects.
- [ ] Link a GitHub issue for each [maintainer decision](../../../AGENTS.md#track-maintainer-decisions).
- [ ] Get clearance from each original reviewer on the updated candidate.
- [ ] Repeat with fresh reviewers until a complete round finds no actionable issues.
- [ ] Validate the final candidate. Submit for review when authorized. Verify the current PR head.

## Establish the comparison

Follow [worktree isolation](../../../AGENTS.md#worktree-isolation). After a merge, start from the new upstream
commit. For an open PR, include its head and any local changes. Run these commands in the isolated worktree.

```sh
git fetch upstream --prune --tags
git status --short --branch
git rev-parse upstream/main HEAD
git describe --tags --abbrev=0 --match 'v[0-9]*' upstream/main
git diff --stat upstream/main
```

Verify the merged commit is in the refreshed base. Fetching alone leaves the checkout unchanged.
Check the tag against the latest published stable version. Record the exact revisions. Include untracked
files in the review. Compare both the release and upstream with the candidate. Flag source incompatibilities
separately from confirmed bugs. Preserve intentional merged changes unless the maintainer decides otherwise.

## Plan each independent round

Build a coverage list from the [package entry points](../../../libs/ng-mocks/src),
[ngMocks methods](../../../libs/ng-mocks/src/lib/mock-helper/mock-helper.ts) and their public types.
Assign every export, method, overload, argument and nested option. Record the relevant tests and gaps.
Split the work across several parallel reviewers. For example, assign these areas.

- Builder, modules, provider selection, routing, global policies and cache reuse.
- Services, aliases, instances, spies, overrides, type guards and package compatibility.
- Declarations, rendering, forms, events, queries, bindings and formatting.

Have challengers test assumptions across these areas. Include cold and reused state, omitted arguments
and explicit `undefined`, preserved side effects and performance. Include old defects reachable through
ordinary Angular use. Require a supported public call and a reason for the expected result from Angular,
ng-mocks docs, or established behavior. Exclude contrived mutations of private state.

Give fresh reviewers only the worktree, revisions, instructions and scope. Start them without previous
conversation history or findings. Ask each for a concrete reproduction, expected and actual behavior,
evidence and unverified areas, or an explicit clear verdict. Have one coordinator run Docker commands
and own edits so reviewers inspect the same candidate.

## Resolve findings before the next round

1. Track each finding with its reporter, reproduction, disposition, regression and verification result.
   Group duplicate causes. Keep every reporter associated with the fix.
   Record the candidate and the open reviews before an interruption. Resume at the first incomplete step.
2. Follow [fix scope review](../../../AGENTS.md#fix-scope-review). Capture a failing public regression
   before changing the implementation. Preserve performance tests and thresholds. Check adjacent working cases.
   Before editing a spec, compare the case with the latest release tag. Check renamed and moved cases.
   Prefer a separate regression. Get maintainer approval before changing a released case, except
   for [matcher side effects](../../../AGENTS.md#test-style). Preserve the strength of every check
   in unreleased cases too. Verify corrected tests in isolation and in the full suite.
   Explain the change and how the regression is still detected.
3. Return the change, tests and results to the **same reviewers**. Ask them to challenge the fix and
   any related behavior. Send disputed findings back with evidence. Repeat for every remaining or new
   finding until all reviewers in that round explicitly clear the current candidate.
4. Only then start a full independent round with new reviewers. Every confirmed defect restarts
   steps 1–4, even if it predates the release. Clearance after a fix always requires a fresh round.
   Record why a rejected report is invalid and have its reporter confirm the disposition.
5. Stop only when every reviewer and challenger in a complete fresh round explicitly reports no issues
   on the same candidate and the final checks pass. A timeout, missing review or unresolved report
   leaves the loop open. If blocked, record the exact blocker and resume the open round when possible.
   A later behavior change reopens review. State what was covered and any limits on the evidence.

## Validate and hand off

Follow [validation expectations](../../../AGENTS.md#validation-expectations) and the
[Angular cache procedure](../../../AGENTS.md#angular-cli-cache). Select the affected targets.
Check the [spec requirements](../../../AGENTS.md#test-style) for additional compatibility runs.
For example, replace the project name with a unique value for this worktree.

```sh
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh root
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh coverage
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=perf ng-mocks npm run test
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a5es5
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a11
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm a22 npm run ng -- cache clean
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a22
```

Check coverage and the [unchanged performance suites](../../../CONTRIBUTING.md#runtime-performance).
Run [quality checks](../../../AGENTS.md#code-quality-commands) after functional validation.
Keep hooks enabled. Follow [PR guidance](../../../AGENTS.md#pull-request-quality).
Open or update a PR only when authorized and the local loop is complete. Skip an empty PR.
Check required CI jobs, code scanning and security comments on the final head. If there is no PR,
check CI on the audited upstream commit. Investigate timeouts on that commit. Report any required
job that still lacks a result. Recheck any fixes.
Report the revisions, findings, original and fresh verdicts, validation, compatibility risks and remaining gaps.
Leave merging and publishing to the maintainer.
