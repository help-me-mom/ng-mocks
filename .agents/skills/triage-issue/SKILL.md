---
name: triage-issue
description: Use when triaging or fixing ng-mocks GitHub issues and bug reports in a dedicated worktree based on upstream/main, with a local issue-* regression test, a focused source fix, coverage validation, e2e matrix checks, a conventional commit message, and a pull request.
---

# Triage Issue

Use this workflow for reported ng-mocks issues. Reproduce the issue in a local test. Make the smallest fix
and verify coverage. Prepare the GitHub materials needed for the issue.
Prefer repository scripts, shell commands, and plain Markdown. A contributor, an agent, or an LLM must
be able to follow the instructions with their own tools.

For a documentation-only issue, follow the example and documentation steps. Change runtime code only
if you can show that the implementation lacks the required behavior.

## Task List

Create a plain Markdown checklist. Keep it up to date.

```md
- [ ] Inspect repo state, source-of-truth docs, and the GitHub issue
- [ ] Create a dedicated issue worktree from `upstream/main`
- [ ] Find the closest functional examples and read their specs and docs before implementing
- [ ] Trace shared data producers, readers, and callers; review related behavior and coverage gaps
- [ ] Reproduce the reported and related failures, and add missing preservation tests
- [ ] Fix the reported and all confirmed same-cause failures in scope without weakening reproducers
- [ ] Clear affected Angular CLI caches and run coverage and e2e validation
- [ ] Assess whether docs add useful reader guidance; update and verify examples only when needed
- [ ] Complete final formatting, ESLint, and TypeScript checks, then commit and prepare the PR against `upstream/main`
- [ ] Verify the requested CI status on the current PR commit
- [ ] Reconcile completion evidence with the report and scope; list unverified areas and follow-ups
- [ ] Link a GitHub issue for each unresolved maintainer decision
```

## Workflow

Follow the [maintainer decision rules](../../../AGENTS.md#track-maintainer-decisions) for unresolved findings.

1. Inspect the local repository before you change files.
   - `git status --short`
   - `git remote -v`
   - `git fetch upstream --prune`
   - When relevant to the issue, read `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `compose.sh`, `test.sh`,
     `compose.yml`, `package.json`, `test-spread.conf`, and `test-spread-app.conf`.
   - Read `.commitlintrc.yml`, `.releaserc.yml`, and `semantic-release-release-notes.mjs` if the work changes
     release behavior. Also read them if the release classification is unclear.
2. Read the issue and its history.
   - Use an available GitHub interface. You can use `gh`, the GitHub web UI, the GitHub API, or a configured connector.
   - Prefer commands that another contributor can repeat, such as `gh issue view <issue-number> --repo help-me-mom/ng-mocks --comments`.
   - Search for duplicates and related work. Use `gh issue list`, `gh pr list --search`, GitHub search, and local `git log --grep`.
   - Follow [Spec and Documentation Examples](../../../AGENTS.md#spec-and-documentation-examples).
     Read the closest functional specs and their articles. Record their paths. Follow their structure and style.
     If the pattern is unclear, inspect similar changes from human contributors.
   - Inspect earlier fixes for similar symptoms with `git log --no-merges --oneline --all -- 'tests/issue-*' 'tests-e2e/src/issue-*' 'e2e/*/src/tests/issue-*'`.
   - Read the initial report and later comments separately. Distinguish measurements from proposed causes.
     Check whether the reported revision already contains an earlier fix before you accept that fix as the solution.
   - For a group of issues, identify the current source, specs, and docs for each remaining request.
     Reconcile dependent PRs with merged changes. An unpublished guide can already exist on `main` for the next release.
     An open investigation can require only a reproducer.
   - Follow later maintainer decisions if they supersede the original file choice or proposed fix.
     Keep the underlying requirement. Do not restore an article structure that the maintainers abandoned.
3. Create a dedicated worktree before you change files.
   - Use `issues/<issue-number>` as the default branch name.
   - Use `../ng-mocks-issue-<issue-number>` as the default worktree path.
   - Use the latest `upstream/main` as the default base.
   - Use `COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp>` as the default Compose namespace.
   - Make issue edits only in the dedicated worktree. Keep unrelated local changes in the original checkout.
   - Run installs, builds, tests, checks, and commits in the issue worktree.
     Do not use the original checkout as a fallback or change its branch.
   - Do not mount the original checkout in the worktree's Docker containers.
     Mount shared Git metadata only for commit-hook setup and execution as specified in `AGENTS.md`.
     Do not mount it for ordinary validation.

   ```bash
   git fetch upstream --prune
   git worktree list
   git worktree add -b issues/<issue-number> ../ng-mocks-issue-<issue-number> upstream/main
   cd ../ng-mocks-issue-<issue-number>
   git status --short
   ```

   If `issues/<issue-number>` or the default worktree path exists, inspect it.
   Use `git worktree list`, `git status --short`, and `git log --oneline --decorate --max-count=10`.
   Reuse the worktree only if it is the dedicated worktree for this issue.
   Otherwise, create a timestamped branch and path from `upstream/main`.
   For example, use `issues/<issue-number>-<timestamp>` and `../ng-mocks-issue-<issue-number>-<timestamp>`.

4. Review the scope before you fix the issue.
   - Follow [Fix Scope Review](../../../AGENTS.md#fix-scope-review). Inspect the relevant data producers,
     shared state, helpers, readers, and callers. Compare the failure and proposed fix with similar
     implementations and earlier fixes.
   - Use the cause to select related cases. For example, an input metadata defect can also affect outputs,
     view and content queries, aliases, inheritance, or other declaration types. Check decorator and signal
     forms, provider policies, lookup order, cache state, and Angular profiles when they use the same mechanism.
   - Read the existing tests for these cases. Identify the missing coverage.
     Add regression tests for paths that could share the cause, including paths that already work.
     Check the behavior to preserve and the absence of unwanted side effects.
   - Record the scope and supporting evidence in work notes as specified in `Fix Scope Review`.
     Include each confirmed instance of the same defect within scope.
     List distinct causes, work outside the scope, and unverified areas separately.
     Do not claim full coverage from a single reproducer.
   - For form-control, accessor, or binding reports, read the [forms investigation checklist](references/forms.md).
     It covers real and mocked registration contracts. These regressions do not require an external UI library.
   - For root-provider failures, check for incorrect provider selection and for unconfigured mock return values separately.
     Compare the [documented policy](../../../docs/articles/api/MockBuilder.md#ng_mocks_root_providers-token)
     with constructor and `inject()` behavior. Check both with and without auto-spies.
     Earlier tests can pass when dependency discovery misses a provider.
     Verify existing provider keeps or mock customizations before you change defaults or earlier regression expectations.
     For declaration-level root policies, test a shared service in both construction orders.
     Check Angular provider overrides, shared instances, and teardown. Compare direct requests with requests
     from [node providers](../../../tests/root-providers/declaration-node-providers.spec.ts) and
     [child environment injectors](../../../tests/root-providers/declaration-environment.spec.ts).
     Check [alias identity](../../../tests/root-providers/declaration-aliases.spec.ts) with the declaration and TestBed as the first reader.
     Verify that matching mock policies share a root instance. Check opposing policies separately.
   - For declarations that also have `@Injectable`, check declaration lookup and DI recipes separately.
     Preserve class selection and provider behavior. Compare mock classes with builder metadata.
     Mock instances expose the source prototype. Their `.constructor` does not identify the generated mock class.
     See [the injectable declaration regressions](../../../tests/get-mocked-ng-def-of/injectable-declarations.spec.ts).
   - For Angular 22+ `@Service` regressions, distinguish the injectable category from raw `Service` provider metadata.
     See [the Service regressions](../../../tests/issue-15434) and
     [inherited factory cases](../../../tests/root-providers/service-inheritance.spec.ts).
     Angular's compiler requires `inject()` for these services. It rejects constructor DI.
     It also rejects a second Angular decorator on the same `@Service` class.
     Use valid declaration subclasses to check category precedence.
   - Preserve whether an earlier spec instantiated TestBed when reproducing duplicate module declarations.
     An extra injection or render can hide the error. Check whether a mocked dependency's real constructor ran.
     See the [module replacement regressions](../../../tests/issue-15749).
   - When changing global builder policies, test repeated builds on one builder and on equivalent fresh builders.
     Verify whether the same token controls a declaration, a provider, or both. Preserve the injector when an explicit provider masks a global decision.
     Check local providers, multi providers, alias targets, and references inside kept values before treating a global decision as masked.
     A nested `build()` in `beforeCompileComponents` must not reuse the outer compilation result.
     See the [effective policy cases](../../../tests/issue-15719/global-cache.spec.ts), the [builder reuse regression](../../../tests/issue-15719/builder-reuse.spec.ts) and the [root provider cases](../../../tests/root-providers/test.spec.ts).
   - For cached re-exports, warm a shared import through an earlier sibling. Verify that a repeated
     `ModuleWithProviders` import retains its provider choices and that the bare module excludes those choices.
     Compare [bare providers and explicit `useClass` recipes](../../../tests/issue-15764/declarations.spec.ts) with and without `deps`.
     Compare cold and warm imports with native Angular provider order. See the [wrapper regression](../../../tests/mock-module/cached-wrapper-resolutions.spec.ts)
     and the [import order cases](../../../tests/mock-module/cache-order.spec.ts).
   - When the package entries share a cached declaration, exercise both entries in one process.
     See the [CommonJS and ESM cases](../../../e2e/jest/src/esm/issue-15749/test.spec.ts).
   - In tests with mixed real and mock TestBed configurations, assert the identity of supplied mocks through injector tokens.
     Assert that the current dependency, provider, and export policies apply.
     Assert that nested and entry-component metadata are consistent.
     Assert native-only reuse after reset. Class reuse must not retain an earlier resolution.
     Before you expand the scope, check related native-override failures on unchanged upstream.
     Class regeneration and removal of rewritten metadata have distinct causes.
     A new remapping safeguard does not establish that an identity fix requires general remapping.
     When you retain nested mocks, check visibility from a host declared directly in TestBed.
     Compare [private imports, re-exports and explicit root imports](../../../tests/mock-module/private-imports.spec.ts).
     Check that each retained class keeps its original scope.
5. Reproduce the failure before you fix it.
   - Add the smallest local test that fails on the current implementation and passes only after the actual fix.
   - Test the reported behavior. Keep the test independent of the implementation of the fix.
   - After you capture the failure, do not weaken or rewrite the test to fit the fix.
     Make mechanical compilation corrections only if the test still reproduces the same failure.
   - Capture failures for confirmed related cases. Keep the direct issue reproducer focused.
     Put broader policy tests in the relevant feature suite. Follow `Test Style` in `AGENTS.md`.
6. Limit the source change to the fix.
   - Change the source after you have a reproducer.
   - Fix the confirmed shared cause and each confirmed affected path within scope.
     Preserve related cases that already work. Add tests for these cases only where regression coverage is missing.
     Avoid speculative source changes.
   - Prefer existing ng-mocks helpers and patterns to new abstractions.
   - Follow the typing guidance in `AGENTS.md`. Avoid `any` where practical, including in regression tests.
   - Use existing entry points and defaults. Add functionality only for a demonstrated requirement.
     Follow `Fix Scope Review` in `AGENTS.md` when you fix related defects.
   - Add code comments only for Angular behavior that needs explanation, compatibility constraints, or private API handling.
   - Do not hide failures with skips, broad version exclusions, weaker assertions, or coverage ignores.
     Use these only if no other method can represent the issue.
   - Use functional tests during investigation and implementation.
     Wait until the solution is ready to commit. Then run formatting/Prettier, ESLint, and TypeScript checks and fix their findings.
7. Check whether readers need a documentation change.
   - Follow [Write the articles](../../../AGENTS.md#write-the-articles).
     Leave docs unchanged if the fix restores expected behavior and readers need no new guidance.
     Do not add obvious capability statements or repeat the API contract only to accompany a fix.
   - Distinguish testing a real declaration from mocking a dependency. Use separate articles for independent APIs.
     Identify the decorator and signal variants when both exist.
   - Follow the [docs-example skill](../clean-doc-examples/SKILL.md) when you update published snippets to match executable specs.
     Keep the snippets readable for the stated Angular version. Preserve the coverage in the executable specs.
   - Add new guides to the sidebar. Do not add incidental backlinks to existing articles.

## Test Placement

| Purpose                        | Location                                                         |
| ------------------------------ | ---------------------------------------------------------------- |
| Documented core use case       | `examples/<ExampleName>/test.spec.ts`                            |
| Variant of that example        | A file such as `examples/<ExampleName>/signals.spec.ts`          |
| Focused library regression     | `tests/issue-<number>/test.spec.ts`                              |
| External integration           | The matching suite under `tests-e2e/src`                         |
| Runner or packaging regression | The matching suite under `e2e/jest`, `e2e/jasmine`, or `e2e/min` |

Put core examples in `examples`, including variants that require the compiler.
Do not put them in `tests-e2e/src/app`. Follow the filenames and suite names of neighboring specs.
Put issue reproducers under `describe('issue-<number>')`. Add an `@see` issue link.
Add a short comment about the root cause when necessary.

Follow [Test Style](../../../AGENTS.md#test-style). Use static imports and inline setup and assertions.
Do not add test helpers. In `test-spread.conf`, set the actual API, version, and environment boundaries.
Use separate files for classic and modern APIs with different boundaries.
For APIs that require Angular compilation, follow the existing compiler-metadata check pattern.
Verify that the compiled spread runners execute the cases.

Keep compatibility syntax only if an included target needs it.
Do not copy legacy runtime version skips or add marker methods without a specific need.

## Validation

Run the required repository wrappers in the dedicated issue worktree.
Use a unique `COMPOSE_PROJECT_NAME` if another worktree or automation session might be active.

Select checks from [Validation Expectations](../../../AGENTS.md#validation-expectations).
Use the following commands for source fixes. For changes to documentation or guidance only,
you can skip wrapper tests. State this in the final summary.

```bash
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> sh compose.sh root
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> sh test.sh root
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> sh test.sh coverage
```

After you install dependencies, you can use the following container command to repeat a focused test.
Also run the required wrappers.

```bash
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> \
  docker compose run --rm -e KARMA_SUITE='./tests/issue-<issue-number>/**/*.ts' ng-mocks npm run test
```

Run the affected e2e targets.

- If `tests/issue-*` changed, run every target that `test-spread.conf` includes for the changed file when feasible.
- For broad spread coverage, include at least the following targets. Run the oldest included target.
  Include an Angular 9 target if the file runs across the View Engine and Ivy boundary.
  Run the first target for each feature gate and the latest included target.
- The current representative major targets are `a5`, `a9`, `a14`, `a17`, `a20`, and `a22`.
  Skip any target that `test-spread.conf` excludes for the file.
- Run `jasmine`, `jest`, `min`, or `nx` if the issue affects runner behavior, packaging, snapshots, use of minified code, or Nx integration.
- If `tests-e2e/src` changed, run `sh test.sh e2e`.
- If files in an `e2e/<target>` project changed, run `sh compose.sh <target>` if dependencies changed.
  Then run `sh test.sh <target>` for that project.

Modern versioned Angular projects keep `.angular/cache` across containers in the bind-mounted `e2e/a<major>` workspace.
After a source change, check which affected targets support `ng cache`.
Clear the cache inside Docker before the final run for each of these targets.
Run `compose.sh` first if the target dependencies are not ready.

```bash
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> sh compose.sh a<major>
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> \
  docker compose run --rm a<major> npm run ng -- cache clean
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> sh test.sh a<major>
```

An older compiled bundle can give a false indication of a source regression.
If a result contradicts the current source or focused reproducer, inspect `e2e/a<major>/node_modules/ng-mocks`.
Clear the target cache. Run the wrapper again before you change the implementation or test.

Check coverage.

- Run `sh test.sh coverage` for source fixes.
- If coverage is uncertain, inspect the changed source files in `test-reports/coverage/lcov.info` or the generated HTML report.
- The PR should keep project and patch coverage at 100%.
  If Codecov reports uncovered patch lines, add assertions before you update the PR.

Complete the solution and functional validation first. Run formatting/Prettier, ESLint, and TypeScript as
the final checks immediately before the commit. Keep the normal commit hooks enabled.
Let the hooks run the checks they cover. Do not run these checks separately first.
Use the following Docker commands for any remaining required checks at this stage.
Resolve all findings before the commit succeeds.

```bash
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> docker compose run --rm ng-mocks npm run prettier:repo
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> docker compose run --rm ng-mocks npm run prettier:check
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> docker compose run --rm ng-mocks npm run lint
COMPOSE_PROJECT_NAME=ngmocks_issue<issue-number>_<timestamp> docker compose run --rm ng-mocks npm run ts:check
```

## Comments, Commit, PR

Use the following short structure for pull request descriptions.
Use equivalent prose in issue comments or non-trivial commit bodies only when it helps the reader.
Prefer `Impact` for user or maintainer outcomes. Use `Where` when the affected locations give more information.
Keep validation details in the agent work notes and final user summary.
Omit validation commands, logs, and results from GitHub comments, commit bodies, and PR descriptions.

```md
## Why

- The reported failure happens when ...

## What

- Added `tests/issue-<issue-number>/test.spec.ts` to reproduce ...
- Changed `libs/ng-mocks/...` so ...

## Impact

- Callers now ... while ... remains unchanged.
```

Use these rules for commit messages.

- Follow `Commit and Release Semantics` in `AGENTS.md`. Describe each local commit accurately.
  Use the PR title to describe the complete change and its highest release effect.
  Match the commit subject and PR title on a single-commit branch.
- Prefer `fix(<scope>): <imperative summary> #<issue-number>` for a fix to published behavior.
  Prefer `test(<scope>): ...` for a test-only change. Use the AGENTS.md matrix to classify release, build, and internal work.
- Include the issue number in the subject if it helps readers trace the change.
- For a subtle fix, add a body with `Why`, `What`, and `Impact` or `Where`.

Use these rules for PRs.

- Open the PR from the pushed issue branch against the `main` branch of `help-me-mom/ng-mocks`.
- Verify that the PR branch started from `upstream/main` in the dedicated worktree.
- Use a conventional PR title. Summarize the complete change and its highest release effect.
- Use `Closes #<issue-number>` or `Fixes #<issue-number>` when the PR completes the reported issue.
  Use `Related to`, `Follow-up to`, or equivalent wording when the issue should stay open.
- Describe the applicable root cause, focused fix, regression coverage, documentation changes, and impact.
  Omit validation commands and results.
- Summarize the confirmed wider scope and related regression tests if they extend beyond the original report.
- Link related issues, duplicate reports, and previous PRs if they influenced the fix.
- If the requester asks for a local review first, do not commit, push, post GitHub comments, or create a PR.
- Follow [Validation Expectations](../../../AGENTS.md#validation-expectations) when you report CI status.
  If the requester requires green CI, verify all required checks on the pushed commit before you return the PR.
- While CI runs, review repository security-tool findings and verified GitHub Advanced Security comments.
  Verify that the current PR head fixes each valid finding, as specified in `AGENTS.md`.

## Guardrails

- Get a failing local reproducer before you change the source. An existing failing test is sufficient if it covers the bug.
- Complete the review in [Fix Scope Review](../../../AGENTS.md#fix-scope-review) before you report the fix.
  Audit the shared cause. Provide evidence of intended and preserved behavior.
  A defensive guard, a no-throw assertion, or passing tests and coverage cannot replace this work.
- Create or reuse a dedicated worktree based on `upstream/main` before you triage a fix.
  Do not use the original checkout for this work.
- After you fix the source, change the reproducer only for mechanical compatibility corrections that preserve the original failure.
- Do not delete or regenerate lockfiles for ordinary issue fixes.
  If you must refresh dependencies, use the `update-package-locks` skill.
- Follow the Docker-only rule in `AGENTS.md`. For installs, builds, tests, and checks, use existing wrappers
  or repository Compose services that run existing npm scripts.
  Do not use local runtimes, including for diagnostics. Do not use custom validation scripts, even inside Docker.
- If an approved command fails or required tooling is missing, report the command, error, and remaining work to the user.
  Discuss the solution before you try a workaround. Do not bypass hooks or checks.
- Claim full matrix validation only if you ran every affected target. List the skipped targets and the reasons.
- If scripts or configuration conflict with stale docs, follow the current scripts and configuration.
  Update the docs if the issue changes documented compatibility.
- Limit the final patch to the issue. Avoid unrelated refactors, formatting changes, and dependency changes.
