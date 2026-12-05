---
name: update-node-version
description: Use when updating major Node.js versions across ng-mocks projects, including CI/CD, .nvmrc, Docker images, npm compatibility, @types/node, and wrapper-based validation.
---

# Update Node Version

Use this skill to change the major Node.js version for some or all projects.

## Task List

Start with a plain Markdown checklist that any agent can use.

```md
- [ ] Identify the projects that need the new major Node.js version
- [ ] Inspect all current Node, npm, Docker, and type declarations that specify a version
- [ ] Update the affected configuration and package files together
- [ ] Install the dependencies again with the wrapper commands
- [ ] Run the wrapper checks for each changed target
- [ ] Report the new versions for each project and any compatibility limits
```

## Workflow

1. Identify the projects in scope. The change can cover projects without a specific Angular major version,
   selected versioned Angular fixtures, or the whole repository.
2. Check the current versions in each applicable file.
   - Root `.nvmrc`, `docs/.nvmrc`, `tests-e2e/.nvmrc`, and affected `e2e/*/.nvmrc` files
   - `compose.yml`
   - `.circleci/config.yml` and any CI workflow that specifies an exact Node version
   - The `package.json` files for the root, docs, tests-e2e, and affected e2e projects
3. Keep the Docker image tag, `.nvmrc`, `npm` version, and `engines.npm` consistent.
   Include `@types/node` where applicable.
4. Check each fixture against [Angular's Node compatibility table](https://angular.dev/reference/versions).
   Verify that the existing Docker image supplies the selected tag for the configured platform.
   CI starts the install with the npm version in the image. Project dependencies become available after installation.
   The host nvm workflow uses `.nvmrc` to select Node.
5. Install dependencies again for each changed target with `sh compose.sh <target>`.
6. Run `sh test.sh` for root, e2e, and each changed target.
7. If a dependency metadata change requires new lockfile content, use the `update-package-locks` skill.
   Do not use an ad-hoc npm command.

## Commands

```bash
# Bootstrap changed targets with a unique compose namespace.
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh compose.sh root
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh compose.sh e2e
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh compose.sh <target>
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh compose.sh docs

# Validate changed targets.
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh root
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh e2e
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh <target>
COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh docs
```

## Validation

- `COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh root`
- `COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh e2e`
- `COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh <target>` for each target whose major Node version changed
- `COMPOSE_PROJECT_NAME=ngmocks_node_<unique> sh test.sh docs` if the major Node version for docs changed

## Guardrails

- Do not assume that every legacy Angular fixture uses the root Node version.
- Follow the Docker-only rule in `AGENTS.md`. Use only existing wrappers or existing npm scripts in repository Compose services.
  Do not use local runtimes. Do not use custom install, build, test, or check scripts, even inside Docker.
- If an approved command fails or required tooling is unavailable, report the command, error, and remaining work to the user.
  Discuss the solution before you try a workaround.
- Select an npm version that supports the chosen Node version.
- Use one unique `COMPOSE_PROJECT_NAME` for all commands in the same worktree.
- If the user requests a commit for a Node-image-only update, use `chore(docker): updating node images`.
