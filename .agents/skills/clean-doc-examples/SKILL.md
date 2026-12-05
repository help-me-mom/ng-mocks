---
name: clean-doc-examples
description: Sync Angular examples in docs/articles or README.md with executable specs and remove compatibility-only code from published snippets.
---

# Clean Doc Examples

Use this skill to write or update published Angular examples. Match each example to its executable spec.
Use code that readers can run with the Angular version in the article.

## Task List

Create a plain Markdown checklist. Update it as you work.

```md
- [ ] Read the closest functional specs and their articles
- [ ] Identify the source spec and what the article tests or mocks
- [ ] Select the Angular version and its defaults for each published example
- [ ] Match snippets and live links to the spec. Remove compatibility-only code
- [ ] Run lightweight checks. Summarize the changes
```

## Workflow

1. Read the closest functional specs and their articles. Follow
   [Spec and Documentation Examples](../../../AGENTS.md#spec-and-documentation-examples).
   Record why each reference applies. Follow its teaching order, tool links, comments, and sequence of assertions.
   If the pattern is unclear, inspect human-authored changes with `git log --no-merges --oneline -- <relevant-paths>`.
2. Identify the article's purpose and its source spec. Distinguish testing a real declaration from mocking a dependency.
   Give independent API use cases separate articles. Label the classic and signal variants.
   Put core examples in `examples/<ExampleName>/test.spec.ts`. Put variants such as `signals.spec.ts` in the same directory.
   Put integration examples in the relevant `tests-e2e/src` suite.
3. Select one Angular version for each published example. Use APIs, syntax, dependencies, and defaults for that version.
   State the version if it affects how readers use the example.
4. Match each snippet to its current executable spec before you clean it up. Preserve its setup, observable behavior, and meaningful assertions.
   For a docs-only task, do not change the executable spec to simplify the article.
5. Compare the finished article with its references and source spec. Check source links after you move or rename a spec.
   Put new guides beside related articles in `docs/sidebars.js`.
   Include both `Try it on CodeSandbox` and `Try it on StackBlitz` links for each executable example.
   Follow the existing URL patterns for file paths and suite filters.
   The `ng-mocks-sandbox` update follows the release. Include both links even if the sandbox lacks the example or its Angular version.
   Add backlinks to existing articles only on request or when their content needs correction.

## Form Guides

For form interaction guides, read the [form guide reference](references/forms.md).
It covers the declaration, test setup, find → read → change → assert sequence, selectors, and control recipes.
Keep instructions specific to forms in that reference. The workflow and snippet rules apply to all examples.

## Published Snippet Cleanup

- Keep simple comments in the article and the executable example. Explain what happens and why the setup, timing, or assertions matter.
  Keep the explanation when you add step labels.
- Remove redundant `standalone: true` or `standalone: false`. Keep the flag if the Angular version requires it or the article teaches it.
- Remove compatibility casts, Angular version guards, compiler guards, and compatibility `TODO` comments.
- Remove marker methods, declarations, and template bindings that serve only the spread matrix.
  Keep declarations and bindings that demonstrate the behavior.
- Remove empty query options, such as the second argument in `@ContentChild(Child, {})`.
- Use ordinary syntax for the selected version, such as optional chaining or RxJS `of(value)`. Remove older-version fallbacks.
  Write decorator metadata directly, as in `@Injectable({ ... })`.
- Use direct Jasmine assertions. Remove assertion aliases such as `const assertion: any` and lint workarounds.
  If a Jest alternative helps the reader, include it only in a comment.
- Keep guidance on API availability and migration. Do not replace removed compatibility code with per-version instructions to patch the live example.

## Validation

Check snippets and source links manually. Use `rg` for targeted cleanup checks. Run these commands.

```bash
git diff --check -- docs/articles README.md
COMPOSE_PROJECT_NAME=ngmocks_docs_<unique> docker compose run --rm ng-mocks npm run prettier:repo
COMPOSE_PROJECT_NAME=ngmocks_docs_<unique> docker compose run --rm ng-mocks npm run prettier:check
```

If the change needs a docs build, run the Docker wrapper from the worktree root.

```bash
COMPOSE_PROJECT_NAME=ngmocks_docs_<unique> sh test.sh docs
```

The wrapper gives Docusaurus read-only access to the worktree's Git history for last-update authors and dates.
It builds the docs in `dist/docs` without rebuilding the library.

For docs-only changes, you can skip wrapper tests. Report skipped tests in the final summary.
If executable files changed, follow the runbook's validation requirements for those files.

## Guardrails

- Keep required compatibility code in executable specs. Preserve version coverage when you update the article.
  Do not copy compatibility code back into the article.
- If prose conflicts with the current scripts or tests, correct the prose.
- Follow [Docker-Only Execution](../../../AGENTS.md#docker-only-execution).
  Do not create scripts to validate snippets or generated HTML, even inside Docker.
- Follow [Worktree Isolation](../../../AGENTS.md#worktree-isolation).
  If a docs build fails, keep the primary checkout isolated. Do not mount its working files, run the build there, or change its branch.
  Use `sh test.sh docs` for the supported read-only Git metadata mount. Keep last-update metadata enabled if Git reports an error.
- If a command fails, report the command, error, and remaining work before you discuss a workaround.
  Complete the relevant checks before you report that validation passed or the snippets match.
