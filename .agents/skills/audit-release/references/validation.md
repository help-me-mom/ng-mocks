# Validate a release candidate

## Select checks from the change

Use the [Docker rules](../../../../AGENTS.md#docker-only-execution) and
[validation requirements](../../../../AGENTS.md#validation-expectations). Replace `ngmocks_audit_example`
with the worktree's unique project name. Install dependencies through `sh compose.sh <target>`.
Serialize installations across worktrees. Keep builds and copies of `dist/libs/ng-mocks` from overlapping
in a worktree. Before starting another build, verify the earlier target has its own complete copy
and no longer reads the shared output. A different Compose project name does not isolate a directory.

1. Run the focused public reproduction before and after the change. Include the closest working case
   and check side effects. Keep the failing evidence. Run the full affected suites after a focused pass.
2. Select targets from [spread rules](../../../../test-spread.conf) and
   [app rules](../../../../test-spread-app.conf). Check the first supported compiler, feature boundaries,
   engine transitions and latest supported profiles. Use the [test requirements](../../../../AGENTS.md#test-style).
   Root transpilation alone can miss compiler errors. Confirm that compiled profiles actually ran the case.
   Check intermediate dependency versions when overloads differ. For example, Angular 6 and 7 use
   RxJS versions that infer different types for the [two forms of `combineLatest`](../../../../tests/ng-mocks-change/parent-stream.spec.ts).
3. Follow the [cache procedure](../../../../AGENTS.md#angular-cli-cache) before final compatibility runs.
   If a result contradicts the source, verify the package copied into that target. Check the Angular 13
   exception before moving a cache. Keep results from different candidates separate.

Examples for affected targets follow. Use `root` for root changes and `coverage` for core behavior.
Use `jest` for package entry points. Run `e2e` for affected integrations or mixed TestBed benchmarks.

```sh
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh root
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh coverage
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a5es5
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a11
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm a22 npm run ng -- cache clean
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh a22
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh jest
COMPOSE_PROJECT_NAME=ngmocks_audit_example sh test.sh e2e
```

Check the current coverage summary and `test-reports/coverage/lcov.info` before using individual HTML
reports. Old pages for removed files can remain. Keep workloads, timeouts and thresholds unchanged.

For minifier changes, also run the [package entry tests](../../../../e2e/jest/src/esm/package-entries/test.spec.ts)
against the production build. Check that `MockInstance.restore()` restores the outer customization.
`sh test.sh jest` replaces the production bundles with development builds.

```sh
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm ng-mocks npm run build
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm ng-mocks npm run s:jest
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm ng-mocks npm run s:files:jest
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm jest npm run test
```

## Compare performance

Run [benchmarks](../../../../CONTRIBUTING.md#runtime-performance) without concurrent builds or test runs.
Repeat a failure on the unchanged base and
candidate in isolated worktrees with the same configuration. Record the workload, times and ratios.
For a suspected repeated operation, add a deterministic regression in the functional suite, as in
[directive token reads](../../../../tests/ng-mocks-find-instances/directive-tokens.spec.ts).

The [performance job](../../../../.circleci/config.yml) starts a separate test run for each suite.
Check its current commands. Run them separately to reproduce CI.

```sh
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=tests-performance/test.spec.ts ng-mocks npm run test
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=tests-performance/test-bed.spec.ts ng-mocks npm run test
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=tests-performance/mock-builder.spec.ts ng-mocks npm run test
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=tests-performance/mock-render.spec.ts ng-mocks npm run test
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=tests-performance/lookup.spec.ts ng-mocks npm run test
```

The [combined run](../../../../karma.conf.ts) shares one browser across suites.
Record its result separately. Investigate discrepancies, including order effects and shared state.
Do not infer a cause from timing alone.

```sh
COMPOSE_PROJECT_NAME=ngmocks_audit_example docker compose run --rm -e KARMA_SUITE=perf ng-mocks npm run test
```

## Investigate a failure and finish

- Identify the first failing step, profile, runtime and artifact. Separate assertion and compiler
  failures from stale output, resource exhaustion or a blocked downstream job.
  [Local spread runs](../../../../test.sh) use `build:dev`. Check the production build and job split
  in CI before comparing them. For legacy Jest heap failures, record the ES target, Node heap limit,
  completed suites and elapsed time. Compare each [runner and profile](../../../../CONTRIBUTING.md)
  with its own CircleCI job. Include both CommonJS and ESM in the Jest project.
  Keep type checks, test isolation and all profiles when comparing memory use.
- For an `ngMocks.faster` warning, compare the previous setup with the current one. Check whether
  compilation succeeded and whether the same module was reusable. Verify a retry and a real change
  as in the [compilation warning cases](../../../../tests/ng-mocks-faster/compilation-warning.spec.ts).
  Keep compatible cases together. Give unrelated setups separate `ngMocks.faster()` scopes.
  In a single-case scope, identify the reuse, invalidation or spy tracking that needs it.
  Prove reuse with compilation counts or object identity independently of warning checks.
  Check the [documented setups](../../../../docs/articles/api/ngMocks/faster.md). Use a shared
  `beforeAll` setup or a stable `beforeEach`. Check [spy changes](../../../../tests/ng-mocks-faster/spy-overrides.spec.ts)
  before and after injection.
  Each change that prevents reuse must warn, even after a cache hit. Only intentional
  invalidation tests should expect that warning. Check its exact text and count in the spec.
  Leave warnings visible in the test output. Do not add `throwOnConsole` guards.
  Keep the console unchanged for shared setup and [injector tracking](../../../../tests/ng-mocks-faster/injector-failure.spec.ts).
  In a test of the warning itself, register the console spy before calling
  `ngMocks.autoSpy('default')`. That factory creates plain functions without a call history.
- Read the test output even when a job passes. Fix warning causes. Keep runner diagnostics enabled.
  For NG0912, follow [Test Style](../../../../AGENTS.md#test-style). Check both shared browser runs
  and isolated Jest runs. Angular Router can introduce a collision in a selectorless fixture.
- Report the failed command and remaining checks. Discuss a workaround before changing a runner,
  heap setting or cache. Continue independent checks. Rerun the affected wrapper after a correction.
- Run [quality checks](../../../../AGENTS.md#code-quality-commands) after functional validation.
  Keep normal hooks enabled. Inspect their edits. If formatting or lint fixes change a condition,
  repeat the affected tests and coverage on the final source. For an engine-specific branch,
  pair [focused coverage](../../../../libs/ng-mocks/src/lib/common/func.resolve-provider.spec.ts)
  with [real compiler profiles](../../../../tests/mock-builder-cache/optional-alias.spec.ts).
  Follow [PR guidance](../../../../AGENTS.md#pull-request-quality).
  Keep exact commands and results in work notes.
- Record the PR head and its workflow after each push. Inspect the jobs behind the aggregate
  `Testing` check. If a prerequisite fails, inspect it first. Check CodeQL findings and verified
  GitHub Advanced Security comments even when the status is green. Confirm fixes on the current head.
  Wait for all required jobs when green CI is requested. Recheck the head before reporting results.
