# Assign and verify a release review

## Record the candidate

Keep one record in work notes. Record the scope and stop instruction, release tag, upstream and
candidate commit IDs, local changes, worktree and Compose project. Update it before an interruption.
Restore pending decisions, approvals, reviewer identities, tests and PR status when resuming.
If the candidate changed, check which earlier verdicts and results still apply.

Use one row per finding. Group duplicates by cause. Keep each reporter and each distinct reproduction.

| Area and reporter | Public call and expected behavior | Release, upstream and candidate results | Fix or decision link | Regression and preservation checks | Recheck verdict and revision |
| ----------------- | --------------------------------- | --------------------------------------- | -------------------- | ---------------------------------- | ---------------------------- |

Track unreviewed areas separately. Distinguish a release regression, an older defect, an intentional
contract change, a test defect and a runner failure. Mark untested versions as unverified.

## Divide the public API

Start with the [entry points and declarations](../../../../libs/ng-mocks/src), including `index.common.ts`,
`index.ts`, both declaration entry points and [legacy types](../../../../libs/ng-mocks/src/legacy).
Follow [ngMocks](../../../../libs/ng-mocks/src/lib/mock-helper/mock-helper.ts) and
[builder types](../../../../libs/ng-mocks/src/lib/mock-builder/types.ts) to their implementations.
Compare the published declarations and runtime behavior with upstream and the candidate.
Flag source incompatibilities separately. Preserve intentional merged changes.

List each export, method, overload, argument and nested option. Assign an owner and record relevant
tests and gaps. Divide the list across several independent reviewers. Use batches if needed.
Give challengers overlapping use cases across boundaries. Example assignments include the following.

- Builder chains, module imports, re-exports, global policy, provider order and cache reuse.
- Services, aliases, instances, spies, overrides, type guards and package entry points.
- Components, directives, pipes, rendering, projection, queries, inputs, outputs and signals.
- Forms, listeners, change detection, teardown, reset and lookup performance.
- Type inference, defaults, overload selection and compatibility across supported compilers.

Compare omitted arguments with explicit `undefined`, `null` and falsy values where supported.
Check parameter order, nested options, first use, reuse and reset. Check relevant engines,
version boundaries and zoned or zoneless operation. Follow [compatibility guidance](../../../../AGENTS.md#compatibility-guidance).
Coordinate edits and Docker execution so reviewers see one candidate. Do not edit it under an active review.

## Request independent evidence

Start fresh reviewers without earlier findings or conversation history. Supply the worktree, exact
revisions, repository rules and assigned surface. Adapt this request for each reviewer.

> Review the assigned public calls, types and options on this candidate. Compare the stable release
> and upstream. Challenge ordinary Angular usage, including older defects and preserved side effects.
> Give a minimal public reproduction, expected and actual results, supporting evidence and affected
> profiles for each finding. Report what you checked, any gaps and an explicit verdict. Leave files
> unchanged. Send required test runs to the coordinator.

Require evidence from Angular behavior, documented usage or an established ng-mocks contract.
Accept hidden bugs reachable through ordinary calls. Reject invented provider recipes or a failure
that requires replacing private framework state. Leave artificial restrictions such as freezing a
test spy out of the audit. Preserve existing regression tests. Record the reason for an exclusion
and return it to the reporter before opening a decision issue or changing the implementation.
Use the [issue workflow](../../triage-issue/SKILL.md) for a focused investigation. Follow
[test style](../../../../AGENTS.md#test-style) for existing assertions and new regressions.

## Close each finding with its reporters

Send every original reporter the changed paths, reproduction, before and after results, preservation
checks and current revision. Include reasons for disputed findings. Use a request such as this one.

> Repeat your original case on this candidate. Check the fix, regression strength and related paths.
> Identify any remaining failure or explicitly clear the disposition. State what you could not verify.

Keep the same reviewers through each correction. If one is unavailable, record the missing verdict.
A replacement cannot supply that person's sign-off. An issue link records a decision request.
It does not resolve a confirmed defect. Report gaps even when the requested checkpoint is green.
Follow the [main loop](../SKILL.md#run-the-review-loop) before starting another round.
