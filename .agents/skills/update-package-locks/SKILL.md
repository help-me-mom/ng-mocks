---
name: update-package-locks
description: Use when refreshing package-lock.json files in ng-mocks, resolving dependency PR lockfile conflicts, repairing generated lockfiles rejected by npm ci, or checking a lockfile PR's mergeability.
---

# Update Package Locks

Use this skill to refresh lockfiles or resolve a dependency PR conflict.
Also use it to repair a generated lockfile after a failed CI clean install.

Follow the steps in order. Add tests, lint, rebases, or unrelated cleanup only on explicit request.
Follow the Docker-only rule in `AGENTS.md` for all executable work.

## Task List

If `npm ci` rejects a generated lockfile on a conflict-free dependency PR, use the
[clean-install repair](#repair-a-generated-lockfile-that-fails-npm-ci) checklist.
Use this checklist for a fresh refresh or a merge conflict.

```md
- [ ] Identify a fresh refresh or a conflict on an existing dependency PR
- [ ] Create an isolated worktree from `upstream/main` or the existing PR branch
- [ ] For a conflict, merge `upstream/main`. Use the PR's lockfile as the base for regeneration
- [ ] Temporarily change the affected `compose.yml` service commands from `npm install` to `npm update`
- [ ] Run the update wrapper for one target at a time across worktrees
- [ ] Restore `npm install` in `compose.yml`
- [ ] Run the install wrapper for one target at a time across worktrees
- [ ] Commit the refreshed lockfiles with only the dependency or merge changes in scope
- [ ] Push the new branch and create a PR, or push to the existing PR branch
- [ ] Check remote PR mergeability after each push
- [ ] For conflicts, merge current `upstream/main`. Preserve both sides' intended changes. Regenerate affected lockfiles. Push and recheck
- [ ] Summarize both wrapper passes and any npm warnings
```

## Workflow

1. Use an isolated worktree for this task. For a fresh refresh, fetch the current base.
   Create a new branch from `upstream/main`. For an existing dependency PR conflict, fetch the PR branch into an isolated worktree.
   Merge `upstream/main` without rewriting history. Use the PR's lockfile as the base for regeneration.
2. Inspect `compose.yml` in the new worktree.
3. Temporarily change only the affected service commands from `npm install` to `npm update`.
4. For a repository-wide refresh, get the current wrapper targets from `compose.sh` and `compose.yml`.
   Run one target at a time across worktrees. If the user named one target, run only that target.
5. Restore `npm install` in the same service commands.
6. Run the same targets again, one at a time. This pass uses the normal CI install procedure.
7. Commit the refreshed `package-lock.json` files. Include only the dependency or merge changes already in scope.
   If you intentionally edited this skill, also include `.agents/skills/update-package-locks/SKILL.md`.
8. For a fresh refresh, push the branch to a writable remote. Create a PR against `upstream/main`.
   For an existing PR, push to its branch.
9. After you create the PR or push its branch, ask the hosting provider for the current mergeability.
   If the result is indeterminate, wait before you query it again. A pending or failed CI check does not establish a merge conflict.
10. If the provider reports conflicts, use the following procedure.
    - Fetch current `upstream/main`. Merge it into the PR branch in the same isolated worktree. Do not rebase or rewrite history.
    - Inspect each conflicted file. For a non-lockfile conflict, preserve the intended changes from both sides.
      Before you select a whole side, check what you would discard.
    - For each conflicted `package-lock.json`, use the PR side only as the base for regeneration.
      Run the update and install wrapper passes for each affected target with the combined manifests.
      Do not hand-merge lockfile conflict blocks.
    - Check that there are no unmerged paths. Restore `npm install` in each affected `compose.yml` command.
      Commit with the normal hooks. Push the branch. Check remote mergeability again.
    - If the base advances, repeat the check. Finish only when the provider confirms that the PR has no conflicts.

Keep the current active worktree out of this workflow. Use a new branch for a fresh refresh.
Keep an existing PR conflict on its PR branch in an isolated worktree.
Run `sh test.sh`, root tests, lint, or TypeScript checks manually only if the user explicitly requests them.
Do not use local runtimes or ad-hoc dependency commands.

For a repository-wide refresh, change every service command entry in `compose.yml` that reads `- install` to `- update`.
Change only those entries. Run the wrapper. Restore `- install` in the same entries.
Do not edit `package.json`, shell scripts, or lockfiles by hand.

For a repository-wide refresh, get the targets from the current `compose.sh` and `compose.yml`.
Do not hardcode target names or use bare `sh compose.sh`.
Use a unique `COMPOSE_PROJECT_NAME` for this worktree. Run each target once per pass.
After each successful target, clean the Compose project with `docker compose down -v`.

Run one wrapper target at a time across all worktrees during both passes.
This rule includes targets that install different browser builds.
After each project's setup, `compose.sh` removes empty build directories from the shared Docker cache before its explicit browser installation.
Test containers with populated caches can run concurrently. Cleanup retains the external browser volume.
Do not remove the volume while another worktree might use it.
See [Shared browser downloads](../../../CONTRIBUTING.md#shared-browser-downloads) for cache revision mappings.

If a wrapper target fails, report the command, error, and remaining work to the user.
This includes Docker address-pool errors and Puppeteer cache errors.
Discuss the solution before cleanup, retries, or other recovery steps. Do not switch to a local runtime or create a workaround.

When multiple worktrees or agent sessions are active, select a unique Compose namespace for this worktree.

```bash
COMPOSE_PROJECT_NAME=ngmocks_<unique> sh compose.sh <target>
```

## Repair a generated lockfile that fails npm ci

Use this procedure if CI reports a manifest/lockfile mismatch on a conflict-free dependency PR.
For a full refresh or a merge conflict, use the two wrapper passes above.

- [ ] Use an isolated worktree on the PR branch. Identify the parent of the dependency update.
      Confirm that its lockfile passed the target's clean install. Restore only the affected lockfile from that parent.
      Keep the PR's manifest.
- [ ] Confirm that the target's `npm` script selects its pinned npm version in Docker.
      Use the worktree's Compose namespace to run `docker compose run --rm <service> npm run npm -- install --package-lock-only --no-audit --ignore-scripts`.
- [ ] Compare the repaired lockfile with the parent. Check the intended updates and their transitive changes.
      Repeat the failing CI job's clean install with its npm version. Use the existing script when available,
      for example `npm run i:ci:<target>` in the matching Docker toolchain.
      Confirm that the install succeeds and preserves the repaired lockfile.
- [ ] Push only the repair to the existing PR branch. Check remote mergeability and CI again.

## Commands

```bash
# Start from upstream/main in a new worktree.
git fetch upstream main
git worktree add -b codex/<lockfile-branch> ../<lockfile-worktree> upstream/main

# Resolve an existing dependency PR without rewriting its history.
git fetch upstream main <pr-branch>
git worktree add ../<pr-worktree> <pr-branch>
git merge --no-edit upstream/main
git checkout --ours path/to/package-lock.json # PR side when merging main into the PR branch

# Repository-wide refresh.
# Set the service commands to npm update in compose.yml. Run the current wrapper targets one at a time.
# Restore npm install. Run the same targets again.

# Single-target refresh. Use this sequence only if the user named a target.
# Set that target's service command to npm update in compose.yml.
COMPOSE_PROJECT_NAME=ngmocks_<unique> sh compose.sh <target>
# Restore npm install for that service.
COMPOSE_PROJECT_NAME=ngmocks_<unique> sh compose.sh <target>

# Commit and publish after the wrapper sequence succeeds.
git add package-lock.json docs/package-lock.json tests-e2e/package-lock.json e2e/*/package-lock.json
git add .agents/skills/update-package-locks/SKILL.md # only if intentionally edited
git commit -m "chore: refresh package lockfiles"
git remote -v
git push -u origin codex/<lockfile-branch>
# Create a PR against upstream/main after the push succeeds.

# If the remote PR reports conflicts, merge current main without rewriting history.
git fetch upstream main
git merge --no-edit upstream/main
git diff --name-only --diff-filter=U
git checkout --ours path/to/package-lock.json # PR side is only the regeneration base
# Resolve non-lockfile conflicts. Preserve the intended changes from both sides.
# Repeat both wrapper passes for the affected targets. Restore npm install in compose.yml before you finish the merge.
git diff --check
git commit --no-edit
git push
# Check remote PR mergeability again. Repeat if the base advanced and conflicts remain.
```

## Validation

- For a fresh refresh or a merge conflict, complete the wrapper update pass before the install pass. Both passes must succeed.
- For a single-target refresh or conflict, run `sh compose.sh <target>` once with `npm update` in the service command.
  Restore `npm install`. Run `sh compose.sh <target>` again.
- For a repository-wide refresh, set all relevant service commands to `npm update`. Run each affected target once.
  Restore `npm install` in all relevant service commands. Run each of the same targets again.
- Run one target at a time across worktrees in both passes. A pass succeeds only if each target command exits successfully.
- After the final push, obtain a definitive conflict-free result from the hosting provider.
  A successful local merge does not confirm remote mergeability. CI status and remote mergeability are separate results.
- Omit `sh test.sh`, `npm test`, lint, and TypeScript checks from this skill's default validation.

## Guardrails

- Always use an isolated worktree. For fresh work, create a branch from current `upstream/main`.
  For a conflict or clean-install repair, use the existing PR branch.
- Do not delete lockfiles.
- Do not hand-merge lockfile conflict blocks or rewrite dependency PR history.
- For each non-lockfile conflict, inspect both sides. Preserve the intended behavior of each side.
- Restore `npm install` in `compose.yml` before you finish.
- Use only the documented wrapper procedure and repository images. Do not use local runtimes.
  Do not use custom install, build, test, or check scripts, even inside Docker.
- When multiple worktrees or agent sessions are active, set a unique `COMPOSE_PROJECT_NAME` for this worktree.
  Run one wrapper at a time across worktrees.
- Clean temporary Compose projects with `docker compose down -v` after successful targets.
  Discuss failed setup runs with the user before recovery.
- Use the repository's normal Git hooks for commits and pushes. Bypass hooks only on explicit user request.
- Do not manually run validation outside this skill. If a hook requires a local runtime or fails, report it.
  Discuss the solution. Do not bypass the hook or use local tooling to make it pass.
- Push to a configured writable remote. Do not assume that `upstream` accepts contributor branches.
- After the final push, check remote mergeability before you report the PR as conflict-free.
