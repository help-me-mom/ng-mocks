---
name: rebase-to-upstream
description: Use when replaying the current local branch onto upstream/main, or onto another provided remote branch, by stashing local changes, resetting to the target branch, and cherry-picking missing commits back one by one.
---

# Rebase To Upstream

Use this skill to replay the current local branch onto a remote branch. Use `upstream/main` by default. If the user specifies another remote branch, such as `origin/main` or `upstream/release`, use that branch.

## Task List

```md
- [ ] Inspect the current branch, the target branch, and local changes.
- [ ] Stash local changes if necessary.
- [ ] Create a backup branch before the reset.
- [ ] Reset the current branch to the target ref, for example upstream/main.
- [ ] Cherry-pick missing commits from the backup branch one at a time.
  - For each commit, resolve source file conflicts first, then manifest conflicts, then lockfile conflicts.
  - For each package.json conflict, compare individual dependencies. Keep the highest semantic version for each dependency (e.g., 11.11.1 > 11.11.0, 21.2.0 > 20.3.2).
  - After a lockfile conflict, regenerate the lockfile with the wrapper before you commit.
- [ ] Apply any stash. Resolve conflicts with the same rules.
- [ ] Read the updated repository instructions. Apply them to the replayed changes.
- [ ] Delete the backup branch.
- [ ] Run validation. Report the final branch state.
```

## Workflow

### 1. Inspect Current State

```bash
TARGET_REF=${TARGET_REF:-upstream/main}
CURRENT_BRANCH=$(git branch --show-current)
BACKUP_BRANCH="backup/${CURRENT_BRANCH//\//-}"

git fetch --all --prune
printf '%s\n' "$CURRENT_BRANCH"
git status --short
git log --oneline --decorate --graph --max-count=20
```

### 2. Stash if Needed, Then Create a Backup

Stash only if `git status --short` shows local changes.

```bash
# Check for changes first.
git status --short

# If the output is not empty, stash the changes.
git stash push -u -m "rebase-to-upstream: $CURRENT_BRANCH"

# Create a backup branch before any destructive operation.
git branch "$BACKUP_BRANCH"
```

### 3. Reset to Target

```bash
git reset --hard "$TARGET_REF"
```

### 4. Identify Missing Commits

```bash
git cherry -v "$TARGET_REF" "$BACKUP_BRANCH"
git log --reverse --cherry-pick --right-only --format=%H "$TARGET_REF...$BACKUP_BRANCH"
```

### 5. Cherry-Pick Commits One by One

Run this command for each missing commit.

```bash
git cherry-pick <commit-hash>
```

If Git reports conflicts, resolve the affected file types in the order shown in steps 5a through 5c. Then complete step 5d.

#### Step 5a: Resolve Source Files

- Use standard merge conflict resolution for source files.
- Stage each resolved file with `git add <path>`.

#### Step 5b: Resolve Manifests (package.json)

- Compare both sides for each dependency key. A conflict block can contain several keys.
- Read the semantic version as `major.minor.patch`. Ignore pre-release tags such as `-alpha` and `-beta`.
- Compare the major numbers first, then the minor numbers, then the patch numbers. Keep the highest version for each dependency.
  - For `"npm": "11.11.0"` and `"npm": "11.11.1"`, keep `11.11.1`. Its patch number is higher.
  - For `"ng-packagr": "20.3.2"` and `"ng-packagr": "21.2.0"`, keep `21.2.0`. Its major number is higher.
  - For `"rxjs": "7.8.0"` and `"rxjs": "7.5.0"`, keep `7.8.0`. Its minor number is higher.
- Edit `package.json` manually. Never use `git checkout --theirs` or `git checkout --ours` for these conflicts. Both commands select one side for the whole block and can discard a higher version for an individual dependency.
- Stage each resolved file with `git add <path>`.

#### Step 5c: Resolve Lockfiles (package-lock.json)

- Do not edit or merge conflict markers manually.
- Select the cherry-picked lockfile with `git checkout --theirs path/to/package-lock.json`.
- Immediately regenerate the lockfile with the wrapper, before you commit.

  ```bash
  # Run npm install through the wrapper for the affected project.
  COMPOSE_PROJECT_NAME=ngmocks_rebase_<unique> sh compose.sh <affected-target>
  ```

- If the wrapper fails, report the command, error, and remaining work to the user. Discuss the solution before you try a workaround. Use the `update-package-locks` skill if you and the user agree to refresh the lockfile next.
- Stage the regenerated lockfile with `git add path/to/package-lock.json`.

#### Step 5d: Complete the Cherry-Pick

```bash
git cherry-pick --continue
# If there is no automatic commit, use: git commit -m "original commit message"
```

### 6. Apply Stash (if one was created)

```bash
git stash list
git stash apply <stash-ref>

# If Git reports conflicts, follow the rules in step 5.
# If necessary, regenerate lockfiles with the wrapper before you commit.
```

### 7. Cleanup

```bash
git branch -d "$BACKUP_BRANCH"
# If the rebased commit hashes prevent safe deletion, inspect the output of this command.
git cherry -v HEAD "$BACKUP_BRANCH"
# Force deletion only if every listed commit has a `-` mark.
git branch -D "$BACKUP_BRANCH"
```

### 8. Validation

Read `AGENTS.md` and the relevant repository skills on the updated branch, even if the replay had no conflicts. Compare the branch's implementation, specs, and docs with those instructions and the closest current examples. Apply required style or workflow changes before you run validation or update the PR.

Run validation for the affected targets.

```bash
COMPOSE_PROJECT_NAME=ngmocks_rebase_<unique> sh test.sh <affected-target> # For specific project/suite changes
COMPOSE_PROJECT_NAME=ngmocks_rebase_<unique> sh test.sh root # Only when root files changed
COMPOSE_PROJECT_NAME=ngmocks_rebase_<unique> sh test.sh e2e # Only when tests-e2e or shared e2e files changed
```

## Conflict Resolution Quick Reference

Resolve cherry-pick conflicts in this order.

1. Use standard merge conflict resolution for source files.
2. Resolve `package.json` conflicts manually for each dependency. See Step 5b.
3. Use `git checkout --theirs` for `package-lock.json`, then regenerate it with the wrapper. See Step 5c.

## Guardrails

- Start from any current local branch.
- Use `upstream/main` unless the user specifies another remote branch.
- Always create a backup branch before `git reset --hard`.
- Use `git status --short`. Stash only if it shows local changes.
- Follow the Docker-only rule in `AGENTS.md` for all installations, builds, tests, and checks. Never use local runtimes or custom validation scripts. The ban on custom validation scripts also applies inside Docker. Never bypass hooks or checks.
- Use a unique `COMPOSE_PROJECT_NAME` if another worktree or agent session might be active.
- Regenerate lockfiles immediately after you resolve their conflicts, before you commit each cherry-pick. This keeps each commit atomic and its lockfile correct.
