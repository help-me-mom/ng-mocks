---
name: prepare-dependabot-prs
description: Use when preparing GitHub Dependabot pull requests by listing open PRs, verifying they are authored by app/dependabot, closing package.json major-version updates, and enabling auto-merge and approval for eligible updates without merging manually.
---

# Prepare Dependabot PRs

Use this skill to prepare Dependabot pull requests in this repository.

## Task List

Use a plain Markdown checklist.

```md
- [ ] Check GitHub authentication. List open Dependabot PRs in the upstream repository.
- [ ] Check each author, changed file, and dependency version change in package.json.
- [ ] Close each PR that changes a dependency's major version in package.json.
- [ ] Enable squash auto-merge for each remaining eligible PR.
- [ ] Approve each remaining eligible PR.
- [ ] Report the prepared PRs and any blockers.
```

## Workflow

1. Check GitHub CLI access.
2. List open PRs from `app/dependabot` in `help-me-mom/ng-mocks`.
3. Check each PR's author and changed files.
4. Inspect every changed `package.json`. Compare the old and new versions in each dependency declaration. If any dependency's SemVer major number changes, classify the entire PR as a major-version update.
5. Close each major-version update. Do not approve it or enable auto-merge.
6. Enable squash auto-merge for each remaining eligible PR.
7. Approve each remaining eligible PR.
8. List the PRs you prepared, closed, or skipped. For each skipped PR, give the reason. Reasons include missing permissions, unexpected changes, ambiguous versions, and policy restrictions.

## Commands

```bash
REPO=help-me-mom/ng-mocks

gh auth status
gh pr list --repo "$REPO" --author app/dependabot --state open --json number,title,url,headRefName
gh pr view <pr-number> --repo "$REPO" --json author,files,title,url
gh api --paginate "repos/$REPO/pulls/<pr-number>/files" --jq '.[] | select(.filename | endswith("package.json")) | {filename,patch}'
gh pr close <pr-number> --repo "$REPO"
gh pr merge <pr-number> --repo "$REPO" --auto --squash
gh pr review <pr-number> --repo "$REPO" --approve
gh pr view <pr-number> --repo "$REPO" --json state,autoMergeRequest,reviews
```

## Validation

- Check that each PR with a detected major-version update is closed.
- Check that each prepared PR shows auto-merge enabled.
- Check that each prepared PR shows approval from the current reviewer.

## Guardrails

- Leave the merge to CI-driven auto-merge. Do not merge a PR manually.
- Skip a PR unless you can confirm it is a Dependabot dependency update.
- If any dependency changes its SemVer major number in a `package.json`, do not approve the PR or enable auto-merge.
- If a changed version is unclear or a `package.json` patch is missing or incomplete, do not assume eligibility. Retrieve the base and head file contents, or stop and report the blocker.
- Always target `help-me-mom/ng-mocks`. Do not use the checkout's `origin` remote as the default.
- If branch protection, reviewer rules, or GitHub permissions prevent a step, stop and report the blocker.
