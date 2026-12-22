# ng-mocks Agent Runbook

## Source of Truth

- Keep agent instructions consistent with these repository files:
  - `README.md`
  - `CONTRIBUTING.md`
  - `docs/articles/index.md`
  - `compose.sh`
  - `test.sh`
  - `compose.yml`
  - `package.json`
  - `eslint.config.mjs`
  - `.commitlintrc.yml`
  - `.releaserc.yml`
  - `semantic-release-release-notes.mjs`
  - `test-spread.conf`
  - `test-spread-app.conf`
- If documentation conflicts with a script or configuration file, follow the current executable behavior. Correct the documentation.
- Before you remove a setting, check which scripts and CI/CD jobs read it.

## Writing Style

- Match the wording and format of the surrounding documentation. If only a command flag changes, edit only that flag.
- Use short, factual sentences in documentation, pull requests, and work reports. Follow
  [ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/about_STE.html) for new technical text.
- Give one instruction per sentence. Omit filler. State what you verified. Identify any open question.

## AI Agents Compatibility

- Support as many LLMs and coding agents as practical, including OpenAI/Codex, Claude, and OpenCode.
- Write shared instructions and configuration for all agents. Use vendor-specific metadata, planning syntax, tool names,
  or assumptions only in files explicitly written for that platform.
- Before substantial work, convert the applicable repository skill into a plain Markdown task list. Use checkboxes
  or numbered items that any agent can render. Use this default when it fits:

  ```md
  - [ ] Inspect the current repo state and source-of-truth docs
  - [ ] Apply the focused changes
  - [ ] Run the required validation
  - [ ] Summarize results, risks, and follow-ups
  ```

- Update the list as work progresses. Revise it when the scope changes.

## Docker-Only Execution

- For installations, lockfile updates, library and docs builds, tests, formatting, linting, type checks, diagnostics,
  and other executable validation, use only these entry points and the images in `compose.yml`:
  - `sh compose.sh <target>`
  - `sh test.sh <target>`
  - `docker compose run --rm <service> npm run <existing-script>` for a script in that project's `package.json`
- Run the wrappers as provided. Never run these operations with host Python, Node.js, npm, npx, nvm, or another
  host runtime. Never extract or reimplement wrapper steps.
- Never write custom Python, JavaScript, Bash, or shell logic for builds, tests, or checks. This includes temporary
  scripts, inline probes, and replacement runners, even inside Docker. Add requested regressions to existing suites.
  Run them with the repository commands.
- File inspection, file edits, `rg` searches, and Git/GitHub operations are permitted. These permissions exclude custom executable checks.
- If an approved command fails, report the command, error, and remaining work. Do the same if a required operation
  is unavailable. Discuss a solution with the user before trying a workaround. Keep the configured runtimes, images,
  hooks, and checks. Use temporary Compose overrides only for the commit-hook exception below. Do not add validation tools.
- For parallel worktrees or agent sessions, use a unique Compose project name:
  - `COMPOSE_PROJECT_NAME=ngmocks_<unique> sh compose.sh <target>`
  - `COMPOSE_PROJECT_NAME=ngmocks_<unique> sh test.sh <target>`
- Services with configurable browser caches share one external volume across Compose projects. See `CONTRIBUTING.md`
  for initial volume creation and legacy revision mappings. Run `compose.sh` installations one at a time across worktrees.
  Wait for other downloads into the shared browser volume. Test containers can use a populated browser cache concurrently.
  Keep dependencies and build caches separate for each worktree.

## Worktree Isolation

- Use a separate worktree and branch for each issue. Make edits, install dependencies, build, test, check, and commit
  there. Keep the primary checkout's files and branch intact. Never use it as the working directory.
- Run `git fetch`, `git commit`, and `git push` on the host from the isolated worktree. Keep normal hooks enabled.
  They run repository checks in Docker. Use the normal Compose configuration for the pre-push hook.
- Run the repository Docker commands from the worktree. Bind mounts and generated files must belong to it.
  Never mount the primary checkout in these containers or use it for builds.
- For commit-hook setup and `git commit` only, a temporary Compose override may mount the shared `.git` directory
  and current worktree at their absolute host paths. This lets Git resolve linked worktree metadata in Docker.
  Set the container working directory to the worktree. Make all edits there.
- Use the existing image, commands, and hooks. Exclude the override from dependency installation, ordinary builds,
  tests, checks, and pushes.
- Keep hook configuration local to the commit. During Husky installation, use `GIT_CONFIG` to direct its Git configuration write to
  a temporary container file. For the commit, select `.husky/_` with `git -c core.hooksPath=.husky/_`.
  Preserve the shared repository's hook configuration.
- Build docs with `sh test.sh docs`. The `docs-build` service mounts the worktree at `/app`. It mounts shared Git
  metadata read-only at its original absolute path. The wrapper selects the worktree's Git directory and uses
  `/app` as its working tree. Docusaurus can then retain last-update authors and dates. This exception grants
  read-only access to metadata for docs builds. It excludes primary working files and Git configuration writes.
- If a tool fails in the isolated worktree, report the error. Discuss a supported solution with the user.
  Keep the isolation in place.

## Angular CLI Cache

- Modern Angular projects retain `.angular/cache` across containers in the bind-mounted `e2e/a<major>` workspace.
  The CLI can reuse compiled test bundles after a new `ng-mocks` build is copied there.
- For each affected target that supports `ng cache`, clear the cache inside Docker before the final
  `sh test.sh a<major>`. Use the same `COMPOSE_PROJECT_NAME` for both commands:

  ```bash
  COMPOSE_PROJECT_NAME=ngmocks_<unique> docker compose run --rm a<major> npm run ng -- cache clean
  COMPOSE_PROJECT_NAME=ngmocks_<unique> sh test.sh a<major>
  ```

- If a compatibility result conflicts with the source or a focused reproducer, inspect
  `e2e/a<major>/node_modules/ng-mocks`. Clear the target cache. Rerun the wrapper before changing the source or weakening the test.
- Angular 13 can reuse a stale webpack bundle but has no `ng cache clean` command.
  Get approval to move only the isolated worktree's ignored `e2e/a13/.angular/cache` aside.
  Keep the old cache available. Rerun `sh test.sh a13` with the same project name.

## Local npm / nvm Flows

- `CONTRIBUTING.md` documents `nvm use`, `npm run test`, and `npm run test:debug` for humans.
  Agents must use Docker, including for diagnostics. Release steps and IE/manual debugging are manual workflows for humans.

## Compatibility Guidance

- The documented range is Angular 5 through 22. Use these profiles in the repository scripts:

  | Angular | Engine coverage     | Profiles                         |
  | ------- | ------------------- | -------------------------------- |
  | 5-8     | Pre-Ivy             | `view-engine-zoned`              |
  | 9-11    | View Engine and Ivy | `view-engine-zoned`, `ivy-zoned` |
  | 12-19   | Ivy only            | `ivy-zoned`                      |
  | 20-22   | Ivy only            | `ivy-zoned`, `ivy-zoneless`      |

- Check standalone, signals, and defer support against the tables in `README.md` and `docs/articles/index.md`.
  Extend a support claim only when the implementation and both tables change together.
- Follow the library runtime restrictions in `eslint.config.mjs`. An API's ES version alone does not establish compatibility.
  If the library needs a blocked API, you can relax its lint rule. Verify the built package on the Angular 5
  Node.js image with `sh test.sh a5es5` and `sh test.sh a5es2015`.
  Check [the Angular 5 ES5 polyfills](e2e/a5es5/src/polyfills.ts) before adding a runtime dependency.
  Use `WeakMap` for weak membership. The [package import test](e2e/jest/src/esm/package-entries/legacy.spec.ts)
  loads the library without `WeakSet`. Check [deferred setup](e2e/jest/src/esm/package-entries/legacy-forms.spec.ts)
  after import as well.
- In the library, use the data and APIs available on the declaration, injector, or fixture.
  Avoid Angular version checks and substitute version flags. Keep test compatibility gates in `test-spread.conf`.
- When enabling recommended lint rules, keep fixes compatible with all supported Angular, Node.js, and ES targets.
  Disable rules that require newer framework APIs or runtime features. In `eslint.config.mjs`, explain groups
  of settings in block comments. Avoid comments on individual settings.

## Package Metadata

- Limit `description` in `libs/ng-mocks/package.json` to 255 characters, including spaces and punctuation.
- List each Angular major separately for search visibility. Do not use version ranges. If space is limited, omit older versions
  from the description. Keep the documented support range.

## Track maintainer decisions

- Fix a confirmed defect when the documentation and implementation establish the expected behavior.
  If the behavior is unclear or the fix requires a choice, track the decision in a GitHub issue.
  Search open and closed issues in the upstream repository. Check prior decisions first.
- Reuse an existing issue that covers the decision. Otherwise, open one issue per independent decision.
  Include a minimal public reproduction, the affected version, observed behavior and supporting evidence.
  State what remains undecided. Explain the effect of each option on existing callers.
- Link each issue in the work notes and final report. If filing is unavailable, report the blocker.
  Keep confirmed defects and release blockers open in the review until resolved and verified.

## Fix Scope Review

- For a release audit, follow the [release audit skill](.agents/skills/audit-release/SKILL.md).
  Keep the original reviewers for rechecks. Start a fresh round only after they clear the candidate.
  Honor an explicit checkpoint or stop request. Report any remaining review gaps.
- Read the original report separately from later comments. Identify the observed failure and the reporter's proposed
  cause. Compare the reported revision with prior fixes and current `upstream/main`. A related fix or a passing
  adjacent case leaves an unreproduced report unverified.
- Before implementing or approving a fix, trace the data from its producers through shared state and helpers.
  Inspect every reader and caller that could share the defect. Check their assumptions, similar paths, and prior
  fixes. A guard in one reader leaves the shared data and other readers unverified.
- Compare use cases that share the mechanism. For metadata, check relevant inputs, outputs, view and content
  queries, and host metadata. Consider aliased and unaliased properties, inheritance, decorators, and signals.
  Check relevant component, directive, pipe, service, and module paths across supported Angular profiles.
  Use the cause to select cases. Unrelated combinations need no tests.
- For [shared inputs](tests/mock-render-metadata/shared-inputs.spec.ts), compare the first explicit write with
  native TestBed. Include an initializer value and explicit `null`. Check each recipient and its transform count.
  Replace a getter before and after the first check. Include a getter that returns the implicit value.
- Keep new request state off the builder instance. Check [extension names](tests/issue-5417/test.spec.ts)
  against the public methods and the new state keys.
  Check [inherited options](tests/mock-builder-cache/inherited-options.spec.ts) in local and default settings.
  Compare the values used for cache lookup and module creation. Count local getter reads.
  Compare [render options](tests/mock-render-factory/inherited-options.spec.ts) with the factory defaults.
- For [injected mock declarations](tests/issue-14924), render two siblings after stubbing an unrelated method.
  Check that generated signals and output events stay local. Verify explicit replacements by identity.
  Register a callback before and after injection. Read each sibling's input through the callback.
  Edit the provider through an alias before injecting the declaration. Reuse it after a TestBed reset.
  Compare a bare `MockProvider` with a generated class provider. Check spy aliases and custom names after a late callback.
  Configure a spy in place. Replace one accessor on the injected instance and check its counterpart on both siblings.
  For [custom spy settings](tests/issue-14924/custom-settings.spec.ts), edit and delete nested values.
  Compare [shared and factory-local symbols](tests/issue-14924/setting-keys.spec.ts). Include non-enumerable fields.
  Check the injected spy, the value inside the callback and the rendered child after the callback returns.
  Check partial providers between defaults and callbacks. Preserve [field-based pipe transforms](tests/issue-7937/field-transform.spec.ts).
  Check a retained argument strategy after injection. Test queued and argument-specific returns in the
  [Jest](e2e/jest/src/tests/issue-14924), [Jasmine](e2e/jasmine/src/tests/issue-14924) and
  [Vitest](e2e/vitest/src/tests/issue-14924) projects.
- Identify existing coverage. Add tests for uncovered cases that could share the defect, including cases that
  already work. Assert preserved behavior and relevant side effects. Follow `Test Style` for placement, coverage,
  and compatibility gates.
- Capture failing reproducers before changing source. Fix the reported failure and each confirmed instance of the same
  defect within scope. Retain the original and adjacent assertions. For working adjacent cases, add missing
  coverage. Change their source only for a confirmed defect.
- Use existing behavior and interfaces where possible. Add entry points, parameters, options, abstractions, or
  public docs only for a demonstrated requirement. Explain the need. Exclude options for hypothetical callers.
- Limit the implementation to the confirmed cause. Record separate causes and work outside scope as follow-ups.
  State which areas remain unverified.
- In work notes, map each inspected area and scope decision to existing or added regression coverage and actual
  validation results. List unverified areas and follow-ups separately. In the PR, summarize affected behavior and
  regression scope. Keep validation commands and results in work notes per `Pull Request Quality`.
- Before completion, compare the final fix and evidence with the original report and later scope decisions. Verify
  intended behavior, preserved contracts, and relevant side effects across the reviewed scope. A guard, a suppressed
  exception, passing tests, or coverage alone cannot establish completeness.
- For cache fixes, test invalidation and safe reuse. Include current keep/exclude choices after an earlier mock was
  cached. Check behavior flags, provider tokens, recipes, dependencies, multi flags, and falsy values when they
  contribute to the cached result. After mutating a provider, also request its original value with a
  [new builder and a fresh recipe](tests/mock-builder-cache/providers.spec.ts).
  Edit a generated provider in the metadata returned by `build()`. Check a root dependency and a
  [wrapper class provider](tests/issue-15764/test.spec.ts). Verify reuse before the edit and isolation after it.
  For [wrapper recipes](tests/mock-builder-cache/wrapper-recipes.spec.ts), count getter and dependency reads
  during the build, cache comparison and injection. Check dropped, mocked and kept recipes.
  Check [alias overrides](tests/mock-builder-cache/selected-aliases.spec.ts) at the module and component injectors.
  A [mocked class alias](examples/TestProviderWithUseExisting/test.spec.ts) has its own spies and customizations.
  Check [abstract methods](tests/abstract-methods-provider/alias.spec.ts) separately from a kept alias that shares its target.
  Follow [alias targets](tests/abstract-methods-provider/alias-target.spec.ts) through imported modules.
  Apply [TestBed overrides](tests/abstract-methods-provider/alias-overrides.spec.ts) before and after a flush.
  Check [wrapper order](tests/abstract-methods-provider/environment-wrappers.spec.ts) in child injectors.
  Count [provider key reads](tests/abstract-methods-provider/kept-wrapper.spec.ts) before and after TestBed reset.
  Check that resolving the alias does not construct its target or call a target factory.
  Use documented Angular provider forms or cite an application that uses the reported combination.
  Keep separate registrations for different strategies unless the report demonstrates a need to combine them.
  For [kept module dependencies](tests/mock-builder-cache/kept-dependencies.spec.ts), combine a module factory
  and a supplied factory under one multi token. Verify each dependency separately.
  Change the token inside [Inject](tests/mock-builder-cache/inject-dependencies.spec.ts) and the target of a
  [forwarded host directive](tests/mock-builder-cache/host-directives.spec.ts) without replacing the wrapper.
  Check constructor calls and the actual host binding.
  Edit exposed input and output names separately. Render the original and new owners with a kept directive too.
  Repeat with a shallow builder. Count host getter reads during dependency discovery and decoration.
  Change the [missing dependency policy](tests/issue-2647/cache.spec.ts) with a missing dependency and a
  complete module. Check [compilation counts](tests/issue-2647/faster.spec.ts) with `ngMocks.faster()`. Reuse a builder after
  [reset](tests/mock-builder-cache/reset.spec.ts) and an existing factory after
  [reducing the wrapper cache](tests/mock-render-factory/cache.spec.ts).
- For shared TestBed setup, check [per-test overrides](tests/ng-mocks-faster/shared-native.spec.ts)
  and [sibling suites](tests/ng-mocks-faster/nested-native.spec.ts). Inject in the next suite's `beforeAll`.
  Check multi providers for duplicate registrations. View Engine retains a compiled module factory
  after a later provider registration. Use `ngMocks.flushTestBed()` before reading the added provider.
- For mixed TestBed performance, compare the [existing benchmark](tests-e2e/src/performance/ng-mocks.spec.ts)
  before and after the change with `sh test.sh e2e`. Keep the workload and limits unchanged.
  Start the timer in `beforeAll` to exclude other suites in the same Karma run.
  Check [binding reads](tests/mock-builder-cache/kept-bindings.spec.ts) and
  [wrapper order](tests/issue-15000/test.spec.ts) separately.
- For [external resources](tests/issue-15004/resources.spec.ts), configure an unresolved JIT component before
  compilation. Check that discovery leaves templates and styles for Angular's resource loader.
  Use [shorthand properties](tests/issue-15004/pending.spec.ts) for `templateUrl` and `styleUrls`.
  The Angular 11 Jest transformer rewrites explicit assignments before Angular reads them.
- For module cache changes, run `sh test.sh jest` to check [CommonJS and ESM reuse](e2e/jest/src/esm/issue-15749/test.spec.ts).
  Check a direct lookup after a parent import. Distinguish an active global keep from an expired local keep.
  For [shared setup](e2e/jest/src/esm/package-entries), configure ESM before loading CommonJS.
  Check [native callbacks](e2e/jest/src/esm/package-entries/native-callbacks.spec.ts)
  and [private map keys](e2e/jest/src/esm/package-entries/injected-settings.spec.ts).
  Register and restore a spy or instance override from different entries. Check cached and distinct wrappers.
  Check token and accessor identity across entries. Mutate a cached recipe in one entry and rebuild in the other.
  With [teardown disabled](tests/root-providers/declaration-flush.spec.ts), create a component after a flush.
  Destroy the [previous injector](e2e/jest/src/esm/package-entries/runtime-inject.spec.ts) after the replacement starts.
- For [partial mocks](tests/ng-mocks-faster/instance-overrides.spec.ts), check separate multi entries for the same
  service.
  Distinguish a copied partial from a callback that returns the live instance.
  With `ngMocks.faster()`, compare a [flush](tests/ng-mocks-faster/flush-overrides.spec.ts) with a reset
  that keeps the injector alive. Count compilations across [scoped overrides](tests/ng-mocks-faster/scoped-instances.spec.ts).
  Check [inherited methods](tests/ng-mocks-faster/inherited-methods.spec.ts) after a prototype change.
  Verify that a cached mock cannot call the new real method.
  Change the [spy factory](tests/ng-mocks-faster/auto-spy.spec.ts) before and after the first injection.
  Count static property visits when [rendering a declaration](tests/ng-mocks-faster/auto-spy-declarations.spec.ts).
  Return the rendered mock from a token callback. Keep its Angular view out of the spy scan.
  Check [callback collections](tests/ng-mocks-faster/auto-spy-collections.spec.ts) with arrays, map keys and values, sets and cycles.
  Include [callable partials](tests/ng-mocks-faster/auto-spy-callbacks.spec.ts) and
  [generated accessors](tests/ng-mocks-faster/auto-spy-accessors.spec.ts).
  Attach a spy from a one-time factory to a function from the default factory.
  Configure [prebuilt mocks and stubs](tests/ng-mocks-faster/auto-spy-prebuilt.spec.ts) before the builder starts.
  Assign a [nested mock](tests/ng-mocks-faster/auto-spy-instances.spec.ts) in the callback.
  Check the original and new methods after a factory change.
  Return a [client with a private mock](tests/ng-mocks-faster/private-client.spec.ts) directly and inside an object.
  Repeat with a generated method and a collection on a nested service. Leave unrelated getters untouched.
  Nest a [collection in a client's options](tests/ng-mocks-faster/auto-spy-client-collections.spec.ts).
  Retain the callback injector and check that other providers stay idle.
  Check [inherited spies](tests/ng-mocks-faster/auto-spy-inherited.spec.ts) on a nested mock and on a subclass.
  Hide the inherited method with an own replacement. Check [scheduled setters](tests/ng-mocks-faster/auto-spy-zoneless.spec.ts).
  Check methods in a scheduled field and behind a [copied wrapper](tests/ng-mocks-faster/auto-spy-bindings.spec.ts).
  Read only generated binding values.
  Distinguish real collections from collection mocks. Keep user getters lazy. Repeat the same runner
  selection across [package entries](e2e/jest/src/esm/package-entries/faster-providers.spec.ts).
- Compare [binding overrides](tests/mock-render-metadata/own-overrides.spec.ts) with the actual Angular binding.
  View Engine and Ivy can apply `set` and property decorators in a different order.
  Test omitted and explicitly undefined lists. Check [generated mocks](tests/mock-render-metadata/generated-overrides.spec.ts)
  before the override, while it applies, and after `TestBed.resetTestingModule()`.
  For [inherited aliases](tests/mock-render-metadata/inherited-aliases.spec.ts), distinguish multiple names on one
  field from [multiple fields with one name](tests/mock-render-metadata/shared-aliases.spec.ts). Reverse the
  field order in a TestBed override. Compare real and mocked event delivery with the field reported by `ngMocks.output`.
  Compare a class render with a literal template. Write the earlier alias before the first check.
  Give each alias a [different transform](tests/mock-render-metadata/input-transforms.spec.ts).
  Compare values and transform calls with a literal template on each target. Angular can select the
  transform by field or public alias. Give an aliased host input a distinct exposed name for Angular 15.
  Check one and both writes when a host also receives one alias. Repeat after reading a signal initializer.
  Check [repeated fields](tests/mock-render-metadata/listed-aliases.spec.ts) in both engines.
  View Engine selects by public name first. Ivy merges repeated fields first.
  Generate a [child mock](tests/mock-render-metadata/inherited-overrides.spec.ts)
  while the base override is pending. Compare the child before and after compilation. Include Angular 14 or 15
  because JIT can record the public alias as the declared name for inputs in class metadata.
  For [repeated overrides](tests/mock-render-metadata/redeclared-bindings.spec.ts), read the lazy Ivy definition
  before queuing the next override. Test the pending mock and the compiled child separately.
  For [host overrides](tests/ng-mocks-input/host-overrides.spec.ts), check mixed real and mock imports.
  Include a dependency that exists only in the active override. Check inherited hosts and
  [reuse with `ngMocks.faster()`](tests/ng-mocks-faster/host-overrides.spec.ts).
  Compare [private host bindings](tests/ng-mocks-input/host-directives.spec.ts) with the owner's public bindings.
  Retarget a host forward reference after rendering. Read the input and output from the attached directive.
  When [a provider shares a directive token](tests/ng-mocks-input/directive-instance.spec.ts), use a template
  reference to identify the binding recipient. Verify that reading bindings leaves the provider lazy.
  For [signal inputs](tests/mock-render-metadata/host-signal-bindings.spec.ts), count factory and transform
  calls for both the owner and its host directive. Check implicit defaults and explicit values.
  For [shared bindings](tests/ng-mocks-input/shared-bindings.spec.ts), distinguish a throwing getter from a
  readable `undefined`. Check the other directive and an exposed host signal.
  When a [host also matches directly](tests/ng-mocks-input/direct-host.spec.ts), check which aliases Angular registered.
  For [selector overrides](tests/mock-render-metadata/own-overrides.spec.ts), verify the rendered element, wrapper
  reuse and the [generated declaration after reset](tests/mock-render-metadata/generated-overrides.spec.ts).
  Override the source and the registered mock separately. Repeat with a re-exported mock.
  Change the selector before installing a [delayed factory](tests/mock-render-metadata/css-selector.spec.ts).
  Reuse the same factory after changing input, output or nested host aliases. Check its
  [original provider lists](tests/mock-render-view-providers/test.spec.ts) after TestBed overrides.
  Install two factories before the first fixture to check [provider isolation](tests/issue-14998/test.spec.ts).
  For [pipe names](tests/mock-render-metadata/pipe-overrides.spec.ts), rename the original and the registered
  mock separately. Compile two installed factories in View Engine before rendering either.
  Repeat with a mock declared after the rename and a mock retained across a TestBed reset.
  Change a mock pipe export after factory installation.
  Test [plain intermediate classes](tests/mock-render-metadata/inherited-host-directives.spec.ts) before and after
  TestBed compilation. Include Angular 17 or 21 because Angular 22 can hide duplicate host registrations.
- Check [property names inherited from Object](tests/mock-component/property-names.spec.ts) with Angular 22
  and Angular 5. Give a single query and a list query the same selector. View Engine rejects duplicate references.
- Declare a real named function at file scope for [function detection](tests/mock-service/test.spec.ts).
  The detector reads the function source with `Function.prototype.toString.call` and ignores a custom `toString`.
- Check [method aliases](tests/mock-service/property-names.spec.ts) on the prototype, instance and nested
  options. Compare repeated references to one instance with two instances of the same class.
- Distinguish an [application member named constructor](tests/mock-service/property-names.spec.ts) from the
  constructor of its prototype. Check [mock identity](tests/is-mock-of/injectable.spec.ts) without invoking getters.
  Use `Object.defineProperty` for [accessors named constructor](tests/ng-mocks-stub/own-members.spec.ts).
  The Angular 15 and 16 compilers reject `get constructor()` in object literals with TS1341.
- For [member stubs](tests/ng-mocks-stub/own-members.spec.ts), check the untouched accessor and the parent
  object's state. Retrieve an explicit stub again after [replay](tests/issue-14924/test.spec.ts).
  After copying [one generated accessor](tests/ng-mocks-stub/generated-accessors.spec.ts), add its counterpart
  separately on the source and on the copy. Check both objects after each write.
  Reinstall the same accessor on its owner and check its identity after adding the other accessor.
  For [replay](tests/issue-14924/generated-accessors.spec.ts), also check the injected instance and a sibling.
- Check [event options](tests/ng-mocks-trigger/click.spec.ts) through a parent listener and `preventDefault()`.
  The visible event properties can differ from the flags used by native dispatch.
  Compare the two-argument `ngMocks.event` example with explicit overrides and native event settings.
  Check primary, middle and modified clicks on [RouterLink](tests/ng-mocks-click/router-link.spec.ts).
  Compare plain payloads with native settings. Include a nested target.
  Pass a native event from an iframe. Check its detail, dispatch flags and target after dispatch.
  Check [non-bubbling events](tests/ng-mocks-trigger/test.spec.ts) with and without explicit bubbling.
  Check cancellation during [native edits](tests/ng-mocks-change/native.spec.ts) and on editable content.
  Preserve explicit event flags and custom events on unrelated elements.
  Check cancellation of [media events](https://html.spec.whatwg.org/multipage/media.html#mediaevents)
  through `preventDefault()`.
  Repeat a native event name on an unrelated element. Preserve custom event propagation.
  Compare [summary clicks](tests/ng-mocks-trigger/click-controls.spec.ts) with native clicks in the same runner.
  Check [shadow host delivery](tests/ng-mocks-trigger/shadow-click.spec.ts), cancellation and explicit `composed: false`.
  Enable a disabled option group and click the same option again.
  For [checkbox and radio clicks](tests/ng-mocks-trigger/click-controls.spec.ts), check selection, cancellation,
  form updates and label forwarding. Compare clicks on label content with native clicks in the same runner.
  Include a label for a text input and a label around a disabled button.
  Compare [submit and reset buttons](tests/ng-mocks-trigger/form-buttons.spec.ts) with native clicks.
  Cancel native submissions to prevent navigation. Check [named controls](tests/ng-mocks-trigger/form-names.spec.ts)
  that hide DOM properties on the form. For parent traversal in another window, render the iframe with
  `MockRender`. The commit hook converts `appendChild` to `append`, which Angular 5 and 6 types lack.
  Pass a named boolean for [event capture](tests/ng-mocks-change/single-select.spec.ts). The commit hook
  converts a boolean literal to an options object that Angular 5's DOM types reject.
  Dispatch [keyboard shortcuts](tests/ng-mocks-trigger/keyup.spec.ts) to an Angular shortcut binding.
  Check the final key, code and location after a modifier.
  For [physical shortcuts](tests/ng-mocks-trigger/key-code.spec.ts), use Angular's
  [code modifier](https://angular.dev/guide/templates/event-listeners#using-key-modifiers) and a different layout character.
  Check [keyboard events across a shadow root](tests/ng-mocks-trigger/shadow-keyboard.spec.ts).
  For [pointer events](tests/ng-mocks-trigger/pointer.spec.ts), check bubbling and cancellation independently.
  Compare [native notifications](tests/ng-mocks-trigger/notifications.spec.ts) with custom events of the same
  name. Check `preventDefault()` on the target and on the parent.
  For [text edits](tests/ng-mocks-change/native.spec.ts), read the native value getter during the event.
  Compare the form value with an equivalent input set by the browser.
  Check [named callbacks](tests/ng-mocks-change/explicit-callbacks.spec.ts) with observing host listeners.
  Distinguish built-in methods from application callbacks with the same name. Check writes after errors.
  Count callback getter reads. Check the receiver and [OnPush rendering after touch](tests/ng-mocks-touch/on-push-accessor.spec.ts).
  Verify native radio selection, option IDs and blur when a callback name is supplied.
  Try an [unmatched select value](tests/ng-mocks-change/single-select.spec.ts) starting with a registered ID.
  Check the next selection and a value rewritten by an input listener.
  For plain selects, check both `value` and `selectedIndex` during change and blur.
  Angular 5's Jest DOM proxy rejects writes through own accessors on selects.
  Check the [selected accessor](tests/ng-mocks-change/native-callbacks.spec.ts) on a native input.
  Compare its own and [inherited listeners](tests/ng-mocks-change/inherited-callbacks.spec.ts) with unrelated listeners.
  For [renderer listeners](tests/ng-mocks-change/renderer-listeners.spec.ts), check deferred registration,
  control replacement and an unrelated validator on the same input.
  Check [listeners installed during writes](tests/ng-mocks-change/renderer-writes.spec.ts) in `writeValue` and
  `setDisabledState`. Enable an initially disabled control.
  Check sealed accessors inside and outside a form. Reconnect a control after a one-time event without a disposer.
  Compare [native listeners](tests/ng-mocks-change/native-listeners.spec.ts) with renderer listeners.
  Check one-time events, removal with the matching capture flag, abort and restoration of the DOM methods.
  Install a replacement during the first event. Check the second edit and fallback after disposal.
  Reset TestBed before a queued form registration runs. Verify that the observer stays removed.
  For [signal listener aborts](tests/ng-mocks-change/signal-renderer.spec.ts), use the iframe's DOM
  `AbortController`. Zone.js cannot use a Node.js signal with jsdom's event methods.
  Compare [constructor and initialization listeners](tests/ng-mocks-change/renderer-setup.spec.ts) with callback registration.
  Test [separate accessor providers](tests/ng-mocks-change/renderer-provider.spec.ts) with both `useClass` and `useFactory`.
  Check a private accessor and an unrelated listener from `viewProviders` on View Engine.
  When a factory returns an existing accessor and hides its cleanup, preserve DOM dispatch.
  Apply the same rule to [overlapping async registrations](tests/ng-mocks-change/async-registration.spec.ts)
  when the listener cannot be attributed to one operation. Keep the event filter for a single registration.
  Test explicit change and touch callbacks separately.
  Check that an edit reaches only the selected control in a repeated view.
  Include class fields, a forwarded token or recipe, a provider getter and a TestBed override.
  Register the accessor directly through a constructor parameter and [inject](tests/ng-mocks-change/renderer-inject.spec.ts).
  Repeat the field case with [signal forms](tests/ng-mocks-change/signal-renderer.spec.ts).
  Check a listener installed in `ngAfterViewInit`.
  Replace a listener through a [bound input setter](tests/ng-mocks-change/input-listeners.spec.ts). Check normalization and blur.
  For [deferred replacements](tests/ng-mocks-change/deferred-callbacks.spec.ts), remove the old listener before and after the wait.
  For [RxJS subscriptions](tests/ng-mocks-change/async-from-event.spec.ts), check direct storage, grouped cleanup,
  operator chains, independent parent subscriptions and restoration after TestBed reset.
  For [outputs](tests/ng-mocks-change/grouped-observable.spec.ts), check positional callbacks, observers and subscribers.
  Compare the [callback context](tests/ng-mocks-change/observer-context.spec.ts) with native RxJS.
  Check delivery on completion and [EventEmitter](tests/ng-mocks-change/grouped-output.spec.ts) binding during subscription.
  Repeat with [a void hook](tests/ng-mocks-change/deferred-subscriptions.spec.ts) that stores subscriptions later.
  Create the group after an async step. Compare [constructor cleanup](tests/ng-mocks-change/initial-teardown.spec.ts)
  with [grouped subscriptions](tests/ng-mocks-change/late-from-event.spec.ts).
  Share [a notifier](tests/ng-mocks-change/shared-notifier.spec.ts), [a cleanup group](tests/ng-mocks-change/shared-cleanup.spec.ts)
  or [a parent DestroyRef](tests/ng-mocks-change/shared-destroy-ref.spec.ts) between two controls.
  Verify that each control receives only its own events.
  Keep the element in a [constructor closure](tests/ng-mocks-change/subscription-closure.spec.ts).
  Check [repeated local providers](tests/ng-mocks-change/lazy-closure.spec.ts) and a
  [signal form accessor](tests/ng-mocks-change/signal-closure.spec.ts).
  Replace [a cleanup stream](tests/ng-mocks-change/replacement-notifier.spec.ts) without replacing the form.
  Compare [filtered cleanup](tests/ng-mocks-change/filtered-notifier.spec.ts) with a
  [parent preview](tests/ng-mocks-change/parent-stream.spec.ts) in both subscription orders.
  Compare [effects](tests/ng-mocks-change/effect-listeners.spec.ts) and [render callbacks](tests/ng-mocks-change/after-render-listeners.spec.ts)
  with native edits. Keep sibling listeners separate. Repeat with an empty outlet injector.
  Check registration method identity after a control replacement or a rename inside and outside a form.
  Queue two renames before waiting for the form to stabilize.
  Inject a listener on the same element. Check that the selected accessor still receives the edit.
  Repeat with a kept factory and direct, private and re-exported standalone imports. Verify reset with a sealed validator.
  Include a [signal field](tests/ng-mocks-change/signal-renderer.spec.ts) and an accessor that only writes through the renderer.
  Create a standalone root directly. Repeat after TestBed reset and after a template override.
  Check registration method identity and OnPush rendering after blur.
  Check [direct registration on NgControl](tests/ng-mocks-change/manual-callbacks.spec.ts) without a provider.
  Add and remove host listeners through TestBed. Select a radio whose bound option is false.
  For [custom radios](tests/ng-mocks-change/radio-custom.spec.ts), compare a typed option with a native value
  changed during focus. Keep a [separate local provider](tests/ng-mocks-change/radio-local-provider.spec.ts) lazy.
  Include a `(value)` listener beside a static option and an explicitly undefined binding.
  For [form model controls](tests/ng-mocks-change/forms-model-controls.spec.ts), check the pending value before
  blur and the committed value after touch. Expose change and touch on separate directives of the same host.
  Repeat with a shadowed `constructor`. Check [real and mocked signal fields](tests/ng-mocks-change/signal-native.spec.ts)
  without reading the instance getter.
  Check a [real accessor with a mocked child](tests/ng-mocks-change/accessor-instance.spec.ts).
  Read `instance` or `target` only after identifying the form proxy.
  Run the [disabled fieldset cases](tests/ng-mocks-change/native.spec.ts) with `sh test.sh a5es5`.
  Its browser and Jest runners disagree on `:disabled`. Check the first legend and re-enabling the fieldset.
  Check disabled [inner editors](tests/ng-mocks-change/disabled-component.spec.ts) and controls disabled during focus.
  Check the real control on a [mocked binding](tests/ng-mocks-change/disabled-binding.spec.ts).
  Distinguish a [bound disabled input](tests/ng-mocks-change/disabled-model.spec.ts) from an HTML attribute.
- Check [symbol parameters](tests/mock-render-factory/property-keys.spec.ts) with explicit and inferred bindings.
  Write an [aliased input](tests/mock-render-metadata/input-mirrors.spec.ts) by field name and through
  `ngMocks.stubMember`. Check lifecycle hooks. Supply a separate parameter named after the
  [signal field](tests/issue-14894/test.spec.ts) and check the signal identity.
  After an object stub, change the original parameter. Check read-only parameters and replaced getters.
  Retrieve [callable stubs](tests/mock-render-factory/value-keys-injection.spec.ts) through the wrapper.
  Copy the [binding](tests/mock-render-factory/param-getters.spec.ts) back to its source and compare descriptors.
  Check subsequent writes [without Zone.js](tests/mock-render-factory/zoneless.spec.ts) and compare
  [callable pipe values](tests/mock-render-factory/pipe-values.spec.ts) by identity.
  Reuse a wrapper as parameters for another fixture. Destroy the first fixture and update the original field or alias.
  Check a write through the wrapper when the parameter is sealed or its setter is replaced.
  After replacing a setter, write directly to the parameters. Copy a generated pair and check both owners.
  Install [accessors](tests/mock-render-factory/accessors-zoneless.spec.ts) before and after rendering.
  Copy only the scheduled getter. Preserve the target setter and update the source after its fixture is destroyed.
  Restore the original getter. Rebind an intermediate wrapper before and after teardown.
  Copy each accessor back onto its own parameter with `stubMember`. Check the descriptor before reading it.
  Compare a numeric binding with its string name in `valueKeys`, generated templates and zoneless scheduling.
  Repeat with a copied parameter whose setter was replaced before rendering.
  Replace the source of a live copy. Check notifications after wrapper reuse and fixture destruction.
  Copy an unscheduled field into a live input. Check a sibling after writing through a nested wrapper.
  Share sealed parameters between two live fixtures. Count notifications for a nested write.
  Change the [callback owner](tests/mock-render-factory/value-keys.spec.ts) while keeping the same function.
  Copy a whole wrapper. Check the template method receiver and replace only the copy's output handler.
  Copy one getter under a different name. Use it as both a method and a value on the receiving wrapper.
  For a scheduled input, check the stored payload and explicit stubs after a copy changes the key.
  Schedule two copies of one wrapper. Check that a copied setter still updates a fixture with sealed parameters.
  For [copied setters](tests/mock-render-factory/copied-setters-zoneless.spec.ts), distinguish a supplied setter
  from the scheduler that wraps it. Replace the prototype accessor after the child gains its own pair.
  Render both the prototype and its child. Check updates before and after the child gains its own setter.
  Render the child first. Check a sealed parent and an intermediate prototype.
  For [class parameters](tests/mock-render-factory/zoneless-prototype.spec.ts), replace a method or accessor
  after rendering. Check the receiver and the first assignment to the instance.
  Copy the binding back to its supplying prototype. Verify the descriptor before reading the property.
  Distinguish an inherited function payload from a callback and check the receiver.
  Repeat after deleting a child field and through a sealed accessor with an intermediate prototype.
  Copy only the getter before the first child write. Update the source after its fixture is destroyed.
  Compare an inherited writable field with an explicit copy under another name. Check the first child write,
  the setter receiver, stub identity and a frozen child.
  Check for [binding cycles](tests/mock-render-factory/param-getters.spec.ts) through an inherited property and a shadowed one.
  Keep the [view context](tests/issue-3811/test.spec.ts) on its fixture. Include inherited wrappers and
  public fields that shadow generated members.
  Preserve the [string-only component mirrors](tests/issue-14999/angular.spec.ts) when no parameters are supplied.
  When an [input and output share an alias](tests/mock-render-factory/shared-alias.spec.ts), check the input
  function by identity and the output receiver after reassignment.
  For [output payloads](tests/mock-render-param-ref/output-payload.spec.ts), emit a function as data and then
  emit again. Check shared parameters, inherited wrapper getters and setters that emit during a write.
  Copy the getter and setter separately from another key. Check the callback receiver and the stored value.
  Reinstall a payload as a handler with `stub` and `stubMember`. Check shared and independent parameters.
  Repeat with [a scheduled input](tests/mock-render-factory/zoneless.spec.ts) and an ignored write.
  Emit through one copy of the input and receive the next event through another. Check an event stored
  before scheduling. Reinstall the callback on a wrapper passed to a second fixture.
  Retrieve [explicit stubs](tests/mock-render-factory/value-keys-zoneless.spec.ts) through both copies.
  Rebind one copy to a separate parameter that contains the same function.
  Compare inferred and explicit bindings for a non-enumerable parameter. Verify which writes update the view.
- Compare [HTML strings](tests/ng-mocks-format-text/test.spec.ts) with literal text from native nodes
  and containers. Decode entities only in the original HTML string.
  Format flat and filtered `childNodes` lists and nested arrays. Check separately selected containers for complete content.
  For [HTML formatting](tests/ng-mocks-format-html/test.spec.ts), place comment markers and tag delimiters
  inside quoted attributes. Keep a real comment outside the attribute.
  Compare both quote styles before `>`. Preserve spaces in quoted text.
  Compare gaps after a doctype with spaces around comparison signs in text.
- For provider defaults, compare omitted values, explicit `undefined`, and automatic mocks with the same
  [registered default](tests/mock-builder-cache/providers.spec.ts). Check direct tokens and
  [forward references](tests/mock-provider/forward-reference.spec.ts), including a class declared after its provider.
  Check the [registered key](tests/mock-provider/registered-reference.spec.ts) when the reference changes
  between injector creation and the first request. Reuse the recipe in a child injector.
  Include an [empty string token](tests/mock-builder-cache/string-tokens.spec.ts). Check that
  [ngMocks.guts](tests/ng-mocks-guts/string-tokens.spec.ts) keeps the recipe without adding a bare token.
  Repeat with a token named after an internal setting. Check direct and mixed TestBed configurations.
  Check [recursive keep and wipe](tests/ng-mocks-global-keep/string-tokens.spec.ts) with an empty string.
  For [forwarded providers](tests/mock-builder-cache/forwarded-providers.spec.ts), change the recipe and its token
  separately between builds. Check registration order, exclusions, and reuse of the same constructor recipe.
  Compare the factory receiver and repeated multi registrations with native TestBed.
  [Switch between direct and forwarded tokens](tests/ng-mocks-faster/forwarded-providers.spec.ts) that resolve to the same value. Check the original fields
  that a factory can read through `this`. Count dependency getter calls on the first build and on reuse.
  Share a [forward reference](tests/mock-builder-cache/forwarded-dependencies.spec.ts) between a factory and
  a constructor. Count reads before injection on a cache hit and a cache miss.
  For [shared multi recipes](tests/mock-builder-cache/multi-providers.spec.ts), register the same object through
  an import and a direct provider. Repeat with a separate recipe. Check that excluded wrappers stay lazy.
  Change a forwarded recipe inside a replacement or standalone import between builds.
  Count reads of a wrapper getter and a shared token before TestBed configures the injector.
  Repeat with a [node or view provider](tests/mock-builder-cache/node-multi-providers.spec.ts).
  Check the module token after changing the forward reference between build and injection.
  Use a separate native comparison when TestBed can rewrite an inherited provider list.
  For [module replacements](tests/mock-builder-cache/replacement-providers.spec.ts), register a token from the
  discarded module in a mocked sibling. Check the actual imports of the replacement against native TestBed.
  Register a host through [standalone siblings](tests/mock-builder-cache/standalone-siblings.spec.ts) in both orders.
  Check getter reads and root dependencies when a later registration removes an import.
  Change a retained provider or import list between `build()` and injection without resetting TestBed.
  Reuse one [forward reference](tests/mock-builder-cache/replacement-providers.spec.ts) across a wrapper and
  a bare import. Count getter and callback reads before injection on [retained and discarded paths](tests/mock-builder-cache/standalone-forwarded.spec.ts).
  Repeat with a [re-export](tests/mock-builder-cache/module-imports.spec.ts) and with
  [distinct provider recipes](tests/mock-builder-cache/forwarded-providers.spec.ts) that share a token.
  Keep per-build maps on the resolver. A [string provider token](tests/mock-builder-cache/string-tokens.spec.ts)
  can replace a map stored under the same name in the shared configuration.
  Compare a standalone host with a separate mock of the same host. Check [root injection](tests/root-providers/module-injection.spec.ts)
  during module construction and when a lazy provider is first requested.
  Repeat with a [node provider](tests/mock-builder-cache/replacement-nodes.spec.ts) in the replacement.
  Check its value on the element and the sibling's value in the module injector.
- For `useValue` identity assertions across View Engine and Ivy, use a class instance.
  View Engine can copy plain objects when it compiles [value providers](tests/ng-mocks-global-exclude/providers.spec.ts).
- When a parent reuses a generated import, check its re-exports and bare class providers against the imported declaration.
  For a [classic replacement of a standalone import](tests/ng-mocks-global-replace/standalone.spec.ts),
  test the child before and after the parent. Check for duplicate declarations and providers from an earlier owner.
  For [template overrides](tests/ng-mocks-global-replace/owner-overrides.spec.ts), check the first
  `TestBed.createComponent` and render the selector directly. A second TestBed configuration or
  a generated host can hide a missing declaration. Reuse the same metadata after reset.
  Test the active fixture and reuse after reset. Inject component and directive mocks before rendering.
  Do not supply view dependencies to the module injector. See the [module and view provider cases](tests/issue-15764).
  Count [forwarded node aliases](tests/mock-builder-cache/node-aliases.spec.ts) before configuring TestBed.
  For [alias reuse](tests/ng-mocks-faster/node-alias.spec.ts), count compilations for stable and changed targets.
  Compare a real component with a mocked child whose form provider uses a generated proxy.
  Repeat [direct mocks](tests/mock-builder-cache/direct-node-aliases.spec.ts) after changing a provider token,
  class or multi flag. Check the original mock, the new mock and reuse by a parent module.
  Exclude a self alias or supply a replacement. Count reads of discarded provider getters.
  Check [global exclusion of a form accessor](tests/control-value-accessor-form-control/test.spec.ts) after cache reuse.
  Change the [alias target](tests/issue-15764/providers.spec.ts) between a direct mock and a module build.
  Change a [provider token](tests/issue-15764/provider-tokens.spec.ts) or move a recipe between
  [providers and viewProviders](tests/issue-15764/provider-lists.spec.ts). Check the multi flag before
  resolving a class reference. Count calls to discarded references.
  Change the [recipe kind](tests/issue-15764/provider-recipes.spec.ts) on the same object.
  Count getter reads before and after injection. Include [interceptor filtering](tests/mock-builder-cache/interceptors.spec.ts)
  and root dependency discovery.
- For [multi providers](tests/issue-15001/test.spec.ts), keep the cases with and without explicit view dependencies.
- For [ngMocks.guts](tests/issue-15000/guts.spec.ts), test the same wrapper alone and with a real import.
  Copy only the [kept wrapper](tests/ng-mocks-guts/wrapper-replacement.spec.ts) into a new imports array.
  Repeat with a [bare module](tests/ng-mocks-guts/copied-imports.spec.ts) and a
  [standalone component](tests/ng-mocks-guts/standalone-copy.spec.ts). Compare copying the imports with passing
  the original metadata. Verify that a later native TestBed can use the same class without the request's choices.
  Check [local providers](tests/ng-mocks-guts/local-copy.spec.ts) after adding a declaration. Remove a sibling of
  [a standalone component](tests/ng-mocks-guts/standalone-local-copy.spec.ts). Add a
  [forwarded key](tests/ng-mocks-guts/standalone-forwarded.spec.ts) after the first exclusion.
  For [late module tokens](tests/ng-mocks-guts/late-module.spec.ts), check the fallback class order and an imported
  value whose class needs constructor arguments. Keep ordinary wrapper getters lazy during discovery.
  Check local and global choices, then reuse the original wrapper in a separate TestBed.
  Count [wrapper getter reads](tests/ng-mocks-guts/wrapper-providers.spec.ts) before configuring TestBed.
  Switch the [forwarded wrapper or its module](tests/mock-module/cached-wrapper-targets.spec.ts) during cache reuse.
  Count provider reads on discarded wrappers and after a retained sibling excludes the module.
  Modify a nested import in place. Add a re-export to an empty list. Render the original and current mocks.
  Compare [multi provider identity](tests/ng-mocks-guts/multi-providers.spec.ts) with native TestBed
  for imports and [re-exports without an import](tests/ng-mocks-guts/reexports.spec.ts).
  Give a [native replacement wrapper](tests/mock-builder-cache/replacement-providers.spec.ts) a provider setter
  so TestBed can apply and restore overrides.
  Mixed TestBed configuration can resolve the selected modules again. Check local choices against global defaults.
  Copy both metadata arrays. Test an added import and a real module that supersedes a mock.
  Repeat with a bare nested import. Reuse its mock when an explicit choice matches a global default.
  Supersede one of two wrappers. Check the surviving wrapper and any kept sibling after copying the imports.
  Interleave wrappers from two requests. Apply each request once in the order of its first active wrapper.
  Supersede a nested wrapper. Check the order of parent providers and modules kept outside the ordered imports.
  Replace a kept sibling while retaining the declarations. Its choices must not affect the replacement.
  Repeat with two kept siblings and a shared token. Replace the last mock in the original imports and in a copy.
  Copy only the imports. Retarget a kept wrapper in place with and without a surviving mock.
  Inject a kept module by its original token after mocking a single provider. Count constructions.
  Check [module-scoped services](tests/issue-15000/module-scope.spec.ts) and later TestBed overrides.
  Remove a [provider group](tests/issue-15000/provider-groups.spec.ts) or a wrapped import before mocking one of its tokens.
  Compare [repeated providers](tests/issue-15000/repeated-providers.spec.ts) with separate copies in native TestBed.
  Angular versions differ in how they compare repeated object references during removal.
  Test a direct removal on the generated parent against the resolved group. Repeat with a wrapped import.
  Remove an unchanged nested import or [environment provider](tests/issue-14933/test.spec.ts) after changing a sibling.
  Check [real dependencies](tests/issue-15000/real-dependencies.spec.ts) after TestBed adds, removes or replaces imports.
  Count provider getter reads on removed branches and their re-exports.
  Compare [shared multi factories](tests/issue-15000/wrapper-multi.spec.ts) in direct and nested wrappers with native TestBed.
  Repeat across separate configurations. Remove a copied wrapper after one of its providers changes.
  Alternate overrides of a kept module and its generated subclass. Reuse the same build after reset.
  Change a [replacement module](tests/mock-builder-cache/replacement-providers.spec.ts) before and after the
  first build. Reset TestBed and check the active providers again.
  Override an import added by TestBed after [caching its parent](tests/mock-module/cached-resolutions.spec.ts).
  Count unrelated forward reference reads during invalidation.
  Check which group remains if an exclusion makes two groups equal.
  Remove the only mocked provider or wrapper between configurations. Keep an unrelated token with a factory.
  Count provider getter reads through TestBed configuration. Discovery and the builder must share the same result.
  Request an isolated mock before and after the shared imports to check provider scope.
- For [Angular infrastructure](tests/issue-15005), compare real framework references with application classes
  and tokens that share their names. Check decorated root providers in View Engine and Ivy.
  Check [interceptor exclusions](tests/ng-mocks-global-exclude/interceptor-token.spec.ts) and
  [kept parents of framework imports](tests/mock-builder-cache/shared-common-module.spec.ts).
  Check [root effects](tests/issue-14613/root-providers.spec.ts) on Angular 17 and the latest target with
  `NG_MOCKS_ROOT_PROVIDERS` mocked. Verify that an unrelated application token stays mocked.
- For provider-policy fixes, assert original recipes independently of cached declaration classes. Keep decisions
  and class sentinels must preserve module recipes unless a concrete provider override applies. Preserve normal
  declaration-reference remapping inside kept value recipes. See the [provider recipes](tests/ng-mocks-global-keep/provider-recipes.spec.ts)
  and [injectable declaration cases](tests/ng-mocks-global-keep/injectable-declaration.spec.ts).
  Compare [competing provider fields](tests/mock-builder-cache/competing-values.spec.ts) with native Angular on both engines.
  View Engine can emit `ɵinj`. Use the [compiler's module metadata](libs/ng-mocks/src/lib/common/core.compiler-module.ts).
  Check [constructor dependencies](tests/mock-builder-cache/optional-dependencies.spec.ts) and [cache reuse](tests/mock-builder-cache/optional-factory.spec.ts).
- For [route resolvers](tests/routing-resolver/title.spec.ts), check the route injector and TestBed separately.
  Use the same pages in a navigation provider and in `RouterModule.forChild`. Check both registration orders.
  Check [child routes and menu data](tests/routing-resolver/navigation.spec.ts) separately.
  Preserve shared references within one registration. Isolate [separate registrations](tests/routing-resolver/shared-navigation.spec.ts)
  and [sibling route providers](tests/routing-resolver/alias-target.spec.ts).
  Check [page aliases](tests/routing-resolver/alias-page.spec.ts) with a route provider that hides a parent implementation.
  Keep guard filtering for [independent route lists](libs/ng-mocks/src/lib/mock-service/guards.spec.ts).
- Compare references inside kept values with the selected class from `getMockedNgDefOf`. For an injected mock,
  use `isMockOf`. Mock instances use the original prototype, so `instanceof` the generated class can fail.
  See [retained imports](tests/issue-15764/test.spec.ts).
  Check [symbol keys and accessors](tests/mock-builder-cache/kept-values.spec.ts) during remapping and cache reuse.
  Keep application getters idle during both operations.
  For [registered routes](tests/routing-resolver/route-getters.spec.ts), check the fields Angular reads
  for guards, resolvers, children, components and providers. Keep unrelated route data lazy.
  Put [the module that declares the class](tests/ng-mocks-guts/kept-sibling-values.spec.ts) before and after the provider.
  Repeat with a [configured module](tests/ng-mocks-guts/kept-wrapper-values.spec.ts). Check the original wrapper.
  Include [direct and nested host directives](tests/ng-mocks-guts/host-values.spec.ts) on a standalone component.
  Add or remove the module on reuse. Repeat with a shared intermediate module and verify unchanged parent identity.
  Compare [an explicit sibling mock](tests/ng-mocks-guts/declaration-values.spec.ts) with a cached child of another module.
  Change [a decorated provider and its nested list](tests/mock-builder-cache/declaration-values.spec.ts)
  independently. Check that [replaced getters and forward references](tests/mock-builder-cache/recipe-reuse.spec.ts)
  stay idle during cache comparison.
  Edit a [returned provider group](tests/mock-builder-cache/multi-providers.spec.ts) separately from the input.
  Check recipes that also appear as ordinary data.
  Change a [module provider token](tests/mock-builder-cache/module-provider-changes.spec.ts) into and out of
  an exclusion. Check reuse of [explicit wrappers](tests/mock-builder-cache/kept-values.spec.ts) independently.
  Change a [decorated import](tests/mock-builder-cache/module-imports.spec.ts) or a
  [factory dependency](tests/mock-builder-cache/provider-dependencies.spec.ts) between builds. Count real constructions.
  Compare the [selected provider](tests/mock-builder-cache/provider-recipes.spec.ts) with its token's constructor.
  For [provider overrides](tests/root-providers/declaration-recipe-overrides.spec.ts), check the strategy that Angular selects.
  Compare optional fields with getters. Check constructor and field injection separately.
  Keep the selected [interceptor](tests/ng-mocks-global-exclude/interceptor-overrides.spec.ts) when a factory is unset.
  Count getter and forward reference calls on the first build and on reuse.
  Test a constructor provider with and without explicit dependencies. Repeat on a node with a different module value.
  When testing a declaration's root policy, let a [local provider](tests/root-providers/declaration-node-providers.spec.ts)
  request the root first. Check the declaration's direct request separately.
  Compare [alias-first and direct injection](tests/root-providers/declaration-builder-alias.spec.ts).
  Check [late and multi aliases](tests/root-providers/declaration-multi-alias-scopes.spec.ts) in both orders.
  Verify that [early direct lookups](tests/root-providers/declaration-early-lookup.spec.ts) leave field policies intact.
  Check [late class and factory providers](tests/root-providers/module-overrides.spec.ts) in
  `beforeCompileComponents` and a later TestBed configuration. Include a builder with no initial providers.
  For classic declarations, distinguish [one-argument builders](tests/issue-14560/test.spec.ts) from
  [strict builders](tests/issue-14899/default.spec.ts). A strict builder keeps roots discovered only by
  a field initializer unless the test [requests mocks](tests/root-providers/declaration-classic.spec.ts).
  Compare [strict and flex mode](tests/issue-2647/config-flags.spec.ts) with and without unrelated options.
  Check declaration defaults before and after a local override. Clear defaults between builds.
  Reconfigure an [initial standalone root](tests/mock-builder-cache/root-flags.spec.ts), a mocked module
  and a [kept service](tests/issue-14899/root-options.spec.ts).
  Check the final import order, including [standalone imports](tests/mock-builder-cache/standalone.spec.ts)
  and [replacements](tests/mock-builder-cache/replacement-providers.spec.ts). Check the original module
  alongside a generated sibling. Count forward references per build before Angular compiles the module.
  Apply [standalone import overrides](tests/mock-builder-cache/standalone-overrides.spec.ts) before and after a build.
  Check [kept and replacement parents](tests/mock-builder-cache/standalone-parent-overrides.spec.ts).
  Removed imports must not read provider getters or [select root mocks](tests/mock-builder-cache/standalone-factories.spec.ts).
  Distinguish the [native class factory](tests/mock-builder-cache/native-factories.spec.ts) from a custom factory
  when the compiler exposes both.
  Check explicit dependencies and replaced recipes. Reverse the setup order when a
  [node and module](tests/mock-builder-cache/node-dependencies.spec.ts) provide the same token.
  Check shared references across repeated value providers and between `providers` and `viewProviders`.
  Compare identity with native TestBed and repeat after mutating a nested value.
- For [class queries](tests/ng-mocks-reveal/provider-tokens.spec.ts), put a provider for the directive token
  before the matching node. Check that the provider stays lazy and remains available for injection.
  For [template directives](tests/mock-render-metadata/template-selector.spec.ts), check the anchor and input
  default after a selector override. A [dynamic child](tests/mock-render-metadata/template-child.spec.ts)
  can precede the anchor in the debug tree.
  For a directive with a required tag, check the native host and its properties. See
  [NgOptimizedImage](tests/mock-render-metadata/image-selector.spec.ts) and
  [input bindings](tests/mock-render-metadata/input-selector.spec.ts).
  Check [class and style selectors](tests/mock-render-metadata/styling-selector.spec.ts) on View Engine and Ivy.
  Verify that Angular creates one instance and forwards the input. Find a template by its bound styling input.
  For [lookup fallbacks](tests/ng-mocks-reveal/traversal.spec.ts), test both an existing and a missing match
  with a fallback that can also look like a selector.
- For [attribute lookups](tests/ng-mocks-render/attribute-getters.spec.ts), distinguish a bound input from a CSS class
  or style value with the same name. Count getter calls on the field and its alias.
  Check [an input alias](tests/ng-mocks-reveal/aliased-input.spec.ts) when the instance shadows `constructor`.
- For [embedded views](tests/ng-mocks-crawl/embedded-views.spec.ts), render the same template twice.
  Check the order and identity of the results under each root and under their common parent.
  For [container text](tests/ng-mocks-format-text/test.spec.ts), put separating spaces inside child elements.
  Compare the nested container with its parent and the individual elements.
  Check [root text in embedded views](tests/issue-289/test.spec.ts) in View Engine.
  The injector can point to an element outside the text node's view.
  For [projected templates](tests/mock-component-render/reduced.spec.ts), reorder the query before a partial
  render or hide. Check the surviving view and its context.
  Check [projected nodes](tests/ng-mocks-crawl/projected-content.spec.ts) under their rendered parent.
  Keep [private view providers](tests/ng-mocks-find-instance-token/view-providers.spec.ts) lazy.
  Include an [outlet injector](tests/ng-mocks-find-instance-token/embedded-injector.spec.ts).
  Give two [template references](tests/rerender-rendered-content-child/selectors.spec.ts) names that differ
  only by `$` and `_`. Check the rendered `data-key` and `data-prop` labels.
  For [pipe lookups](tests/ng-mocks-find-instances/pipe.spec.ts), use a binding without a text node.
  Include a component host that also injects `ViewContainerRef`.
  Compare a text binding with a parent property binding and a sibling `ng-container`.
  For [selector alternatives](tests/ng-mocks-reveal/compound-selectors.spec.ts), put different matches in one fixture.
  Check [template and container anchors](tests/ng-mocks-reveal/anchor-selectors.spec.ts) on both engines.
  Compare [template properties and output bindings](tests/ng-mocks-reveal/output-selector.spec.ts) with host metadata.
  View Engine can merge [host and template entries](tests/ng-mocks-reveal/host-selectors.spec.ts).
  Compare [ID selectors](tests/mock-render-metadata/id-selector.spec.ts) with a literal host on Angular 9 and later.
  For [data-prefixed bindings](tests/ng-mocks-global-replace/owner-data-bindings.spec.ts), compare a native template
  and a replacement. Check [literal data attributes](tests/ng-mocks-global-replace/owner-data-attributes.spec.ts)
  after a template override.
  Distinguish the static selector from classes added by a binding.
  Give [class selectors](tests/ng-mocks-find/class-selectors.spec.ts) a static `injector` or `nativeElement`.
  Run `sh test.sh a10` for [tag matches](tests/ng-mocks-reveal-all/317.spec.ts).
  Early Ivy stores the tag in `tagName`. Later records use `value`.
  For [token lookups](tests/ng-mocks-find-instance-token/fallback.spec.ts), distinguish a missing token from
  an explicit `undefined`. Check the fixture, a container, and its children. Count lazy provider calls.
  Compare scoped and unscoped searches [before rendering](tests/ng-mocks-find-instance-token/without-fixture.spec.ts).
  Repeat after [destroying the latest fixture](tests/ng-mocks-find/destroyed-fixtures.spec.ts).
  Check direct host view destruction and the [directive fixture](tests/ng-mocks-find/directive-fixture.spec.ts).
  Compare a [direct child provider](tests/ng-mocks-find-instance-token/local-providers.spec.ts) with an alias
  to an inherited instance. Check that the direct lookup leaves the parent factory idle.
  For projected children, compare the declaration parent with the wrapper around `ng-content` in both
  View Engine and Ivy. Count calls to private host and wrapper factories.
  Insert a template under another provider with both an element and a container outlet.
  Compare the declaration injector, the [outlet injector](tests/ng-mocks-find-instance-token/embedded-injector.spec.ts)
  and the insertion anchor. Keep the structural directive accessible.
  Check a template at its own anchor on Angular 9. Early Ivy links the anchor to its template.
  Search for [template references](tests/ng-mocks-find-instance-token/template-ref.spec.ts) across ordinary
  nodes and structural anchors. Count each template once.
  Use two [structural shorthand selectors](tests/ng-mocks-find-template-ref/static-selectors.spec.ts)
  on the same element type. Check each anchor separately.
  Compare errors from a declaring container with errors outside the scope of a separate outlet.
  Let the outlet delegate to the anchor through nested injectors. Run singular lookups before the plural search.
  Check the first error and count factory calls. Preserve intermediate providers and inherited injector fields.
  Inherit the anchor fields and replace only the outlet's `get` method.
  Check outlet providers on Angular 14 and the latest target. Some injectors forward `SkipSelf` to the outlet.
  Return a fresh object on every outlet lookup. Count reads inside a nested component as well.
  For [host tag names](tests/ng-mocks-find-instance-token/host-tag-name.spec.ts), nest equal tags.
  Include containers and text nodes. Resolve a forwarded target on siblings and in repeated views.
  Read an unrelated local provider with the same primitive value between lookups.
  Resolve the child's own directive again after the inherited lookup.
  Use the same object on the anchor and in the outlet. Repeat with the anchor's own injector.
  Check which factories run during singular and plural lookups.
  For [container aliases](tests/ng-mocks-find-instance-token/container-alias.spec.ts), put only the alias target
  on the container. Count ancestor factory calls and forward reference reads for singular and plural lookups.
  Compare [alias chains](tests/ng-mocks-find-instance-token/aliased-providers.spec.ts) in `providers` and
  `viewProviders` with the native injector. Check that lookup does not evaluate forward references again.
  Compare [inherited primitive aliases](tests/ng-mocks-find-instance-token/primitive-aliases.spec.ts)
  with equal local values. Distinguish an explicit `undefined` from a missing parent registration.
  Forward the whole recipe. Check the first alias before and after the second resolves.
  Forward the key inside a forwarded recipe. Register it on two hosts with different keys.
  Check [provider proxies](tests/ng-mocks-find-instance-token/provider-proxy.spec.ts) that hide an alias from reflection.
  Count reads of array getters and calls to unrelated parent factories.
  Check [provider precedence](tests/ng-mocks-find-instance-token/provider-precedence.spec.ts) with an
  unset factory or alias. Count getter reads and verify the factory receiver.
  Include [host directives](tests/ng-mocks-find-instance-token/host-directives.spec.ts) and a shared
  public and private recipe. Resolve the public alias from projected content.
  Replace a provider through a token getter. Check getter reads and a direct TestBed override.
  Repeat beside a multi provider or another token's replacement. Check whether TestBed also replaced the
  [private provider](tests/ng-mocks-find-instance-token/view-providers.spec.ts) with the same token.
  Check forwarded tokens beside an overridden getter. View Engine can override the resolved token.
  Forward a multi key and a whole multi recipe beside a singleton. Check both values of a multi getter without reading it again.
  Ivy matches the original provider key before it resolves the forward reference.
  Override a different directive on the same host. Check that its provider order stays local to that directive.
  Repeat with a direct override on the same directive. Check the actual TestBed provider order.
  Test [aliases to native references](tests/ng-mocks-find-instance-token/container-alias.spec.ts) on the element and its container.
  Check the [local injector, template and view container](tests/ng-mocks-find-instance-token/local-providers.spec.ts)
  without starting an ancestor factory.
  Search from a [wrapper](tests/ng-mocks-find-instance-token/scoped-parent.spec.ts) above a local provider.
  Repeat with an [outlet injector](tests/ng-mocks-find-instance-token/scoped-outlet.spec.ts).
  Compare nested template anchors and component hosts with the insertion site.
  Supply a sibling template through a [nested outlet](tests/ng-mocks-find-instance-token/nested-outlet.spec.ts).
  Include Angular 16 when checking the host across a view boundary.
  Check that the module factory stays idle until the fixture root is searched.
  Forward the entire multi provider. Keep the parent factory lazy without rereading the provider's getters.
  Resolve an unrelated child token with the same object as the parent before looking up a forwarded alias.
  Run `sh test.sh a9` for [private provider visibility](tests/ng-mocks-render/private-view-provider.spec.ts).
  Check both content queries and [local aliases](tests/ng-mocks-find-instance-token/view-providers.spec.ts).
  Ivy stores the provider count at different bit offsets. Read visibility from the provider factories.

## Spec and Documentation Examples

### Learn from existing examples

- Before editing specs or docs, read the closest functional specs and matching articles. Select them by behavior.
  Use table examples for rows and columns, form controls for input and validation, and queries for projected
  dependencies. If there is no direct example, search across library boundaries. File proximity alone is insufficient.
  Compare bindings, rendered content, and kept or mocked dependencies.
- For core behavior, start in `examples` and `tests`. For integrations, start in `tests-e2e/src` and
  `docs/articles/guides/libraries`. Search for the behavior and API names.
- Record reference paths and why each applies. Follow their filenames, suite names, setup, ng-mocks helpers,
  inline assertions, and comments. Follow the articles' teaching order, tool links, and annotated examples.
- Use simple comments to explain what each example does and why its setup, timing, or assertions matter.
  Preserve useful explanations during refactoring. Step labels alone cannot replace them.
- Keep existing example names and structure when extending an example. A similar variant can reuse them.
  For new form examples, use clear names such as `inputValue` for component state and `inputName` for an
  independent HTML name. Match names when the binding requires it, such as a `formControlName` and its group key.
  Avoid unrelated renames.
- If the references do not establish a pattern, check similar local history or merged non-bot PRs.
  Explain any necessary departure. Compare the finished change with the references before reporting completion.

### Place and name executable specs

- Put documented core cases in `examples/<ExampleName>`. Use `test.spec.ts` for the classic case.
  Place named variants such as `signals.spec.ts` beside it. Match existing suite names, such as `ExampleName:signals`.
- Put focused library regressions in `tests/issue-<number>`. Put integrations in the relevant `tests-e2e/src`
  suite. Keep core examples out of `tests-e2e/src/app`.
- Follow `Test Style` for each file's version, feature, environment, and compiler constraints.

### Write the articles

- Edit public docs only when readers need new or corrected information. Examples include a non-obvious constraint,
  a meaningful example, or a change to usage or migration guidance. Omit obvious capability statements and
  repetitions of the API contract. A fix alone does not require a docs change.
- Distinguish testing a real declaration from mocking it as a dependency. Give independent API uses separate
  articles. Identify decorator and signal examples. For each of `ContentChild` and `ContentChildren`, keep
  separate articles for testing and mocking. Include both decorator and signal approaches in each article.
- For form guides, follow the simple declaration, setup, and find → read → change → assert sequence in the
  [form guide reference](.agents/skills/clean-doc-examples/references/forms.md). Keep validation and advanced
  cases in their relevant articles. If the guide contains the only explanation of an outstanding source request,
  preserve it in the appropriate article or API reference.
- Write each published example as ordinary code for one Angular version. Match that version's APIs, syntax,
  and defaults. State the version briefly when readers need it to use the example.
- Preserve the tested setup, behavior, and meaningful assertions. Remove compatibility-only flags, casts, guards,
  marker methods, and fallback syntax from the article. Keep options required by the selected version or taught
  in the article. Keep compatibility code in executable specs. Omit per-version patch instructions from live
  examples. Follow the [docs-example skill](.agents/skills/clean-doc-examples/SKILL.md).
- Before finishing, check embedded snippets and source links against the executable specs.
- Include both `Try it on CodeSandbox` and `Try it on StackBlitz` for each documented executable example. Follow
  existing sandbox URL and suite-filter patterns. Include the links even if `ng-mocks-sandbox` lacks the new
  example or Angular version. The sandbox updates after release.
- Introduce guides in `docs/sidebars.js`. Place related articles together. Add backlinks to existing articles
  only on request. Edit existing articles when documented behavior changes or content needs correction.

## Test Style

- Leave one blank line between adjacent `it` blocks.
- Give each spec file one purpose. Put tests of `ngMocks.faster()` in [its suite](tests/ng-mocks-faster).
  For issue regressions or runner-specific cases, keep the required location and use `faster` in the filename.
  Keep ordinary feature tests that only share a stable setup in their feature suite.
- Put a short multiline comment immediately before the first `describe` in each new or changed regression spec.
  Explain the original failure and what the tests protect. Include relevant side effects or compatibility limits.
  Keep existing issue links. See the [provider lookup regression](tests/ng-mocks-find-instances/directive-tokens.spec.ts).
- Keep spec files focused and readable for humans and agents. Split distinct behaviors or fixtures into named spec
  files when a suite becomes hard to follow. Prefer explicit cases to conditional setup.
  Write separate tests for the first build and cache reuse. Avoid boolean loops that switch the setup.
- Give each `@NgModule` class in a spread spec file a distinct name, even in separate `it` blocks.
  Angular 11 Ivy identifies modules by file and class name. For `Double route analyzing for 'file#Name'`,
  rename the duplicate classes and their references to describe each case.
  Follow [the local module examples](tests/mock-module/cached-resolutions.spec.ts).
  Run `sh test.sh a11` after the last addition or rename of an `@NgModule` class in a spread spec.
- Angular 5 through 7 reject trailing commas in tuple types (TS1009). If Prettier splits a tuple across lines,
  use a short [type alias](tests/ng-mocks-change/renderer-listeners.spec.ts). Verify the formatted spec with
  `sh test.sh a5es5`.
- Similar component, directive, service, or module definitions in separate specs provide isolation. Do not combine
  files or share fixtures solely to remove these definitions.
- For an Angular component ID collision (NG0912) in a spec, add a uniquely named empty public method to
  the fixture. Include the class and scenario in its name. Preserve the selector, host attributes and bindings.
  Follow the [global replacement specs](tests/ng-mocks-global-replace/test.component.spec.ts).
- Compare the setup, action, assertions and state with existing tests on upstream and in the latest release.
  Check renamed or moved cases. Preserve existing specs and add separate regressions.
  Get maintainer approval before changing an existing case, except for matcher interference below.
- You can correct or combine cases you added in the current change. Preserve each distinct API, lifecycle,
  cache, side-effect and compatibility check. Verify that the corrected regression still catches the original
  defect. Run it in isolation and in the full suite. Explain why the correction was necessary.
- Reduce repeated coverage. Keep independent cases out of a single assertion-heavy `it`. Use a short comment for
  non-obvious coverage when helpful. Keep the executable assertions.
- Never add test helper functions. Write setup, actions, and assertions inline. Repeat short blocks when needed
  to make the regression clear across spread targets.
- Keep spread specs compatible with Jasmine, Jest, and Vitest. Use assertions that all three support.
  If a matcher changes what the assertion measures, isolate the comparison, even in a released spec.
  Keep the original setup, action, expected result and side-effect checks. For [getter read counts](tests/mock-builder-cache/recipe-reuse.spec.ts),
  use `expect(actual === expected).toBe(true)`. Formatting both objects can invoke the getter even on success.
  Prefer inline counters, captured arguments, or ng-mocks helpers over runner-specific spies in all specs,
  including root unit tests. For exact errors, use
  `toThrow(new Error(message))`. Jest 30 removed `toThrowError`.
- For [string tokens](tests/ng-mocks-find-instance-token/string.spec.ts), specify the result type on
  `ngMocks.get` and `ngMocks.findInstance`. Include the fallback type when supplied, as in
  `ngMocks.get<string, null>(child, 'theme', null)`. Older Jasmine types can infer `Spy<never>` without it.
  For [string inputs](tests/mock-render-metadata/own-overrides.spec.ts), use `ngMocks.input<string>(el, name, undefined)`
  when a missing binding should return `undefined`.
- Prefer static ES imports. For APIs missing in older Angular targets, gate the file in `test-spread.conf` with
  `versions=` or `features=`. Never bypass TypeScript compatibility with dynamic imports or runtime skips.
- Some root tests only transpile TypeScript. For APIs that require an Angular compiler transform, follow the
  existing compiler-metadata check pattern. Verify that compiled spread targets execute the actual cases. Keep
  the file's Angular version or feature gate as well.
- Forward injected constructor arguments explicitly in [derived test directives](tests/ng-mocks-change/renderer-setup.spec.ts).
  Angular 14 ES5 can miss the dependencies of an inherited constructor.
  For custom `NgControl` providers, delegate to a `FormControl`. Angular 13 ES5 Jest cannot call the native
  `NgControl` constructor from a downlevel subclass.
- The `features=ivy` gate includes Angular 9–11. These projects share specs between Ivy and View Engine.
  Some Jest runs also use View Engine in a profile named `ivy-zoned`.
  For an Ivy-only fixture, check [the declaration metadata](tests/ng-mocks-input/directive-instance.spec.ts)
  before configuring TestBed. Run `sh test.sh a11` to verify both engines.
- Use `tests/issue-<number>` for the direct reproducer when it tests the appropriate runtime. Add an in-file
  `@see` issue link near the suite. Explain subtle root causes in a short comment. Put broader related-policy
  tests in the relevant feature suite.
- Gate each spread test at the API's actual introduction version, feature boundary, and environment boundary. The reporter's version
  alone is insufficient. Split independently testable APIs with different boundaries. When a regression must
  combine them, use their first common boundary.
- Prefer public-interface regression and preservation tests in `tests`. These can include named specs beside an issue's
  `test.spec.ts`. Add specs under `libs` only if the behavior cannot be tested through the public interface.
  Explain the limitation. Pair internal coverage with a real-Angular regression where applicable.
  Assert the reported outcome, preserved behavior, and absence of relevant side effects.
- For an issue with a third-party library already in `tests-e2e`, add a regression with the real library in
  `tests-e2e/src`. If it exposes a core defect, reproduce the relevant providers, bindings, and registration
  with repository-owned declarations in `tests`. Keep the dependency out of core and versioned regression targets.
  For form controls, use the [forms investigation checklist](.agents/skills/triage-issue/references/forms.md).
  Check injector identity, callback registration, and real, kept, and mocked behavior independently.
- For spread tests that require Zone.js, set `environments=zoned` in `test-spread.conf`. This separates zoned
  and zoneless cases without project-specific exclusions.
- Name root profile scripts `test:<project>[:<es>]:<profile>`. Use the same profile suffixes for project
  scripts and configuration files. Keep the [CircleCI matrix](.circleci/config.yml) and each project's
  aggregate `test` script in sync. Follow the [runner and profile conventions](CONTRIBUTING.md).

## Code Quality Commands

- Use functional tests during investigation and implementation. Finish the solution and functional validation
  before running Prettier, ESLint, or TypeScript checks or fixing their findings. Run these checks immediately before commit.
- Run root quality checks in the main service container:
  - `docker compose run --rm ng-mocks npm run prettier:repo`
  - `docker compose run --rm ng-mocks npm run prettier:check`
  - `docker compose run --rm ng-mocks npm run lint`
  - `docker compose run --rm ng-mocks npm run ts:check`
- For parallel worktrees, prefix direct `docker compose` commands with the same `COMPOSE_PROJECT_NAME` as the wrappers.
- If ESLint flags `ngMocks.find` as `Array.prototype.find` in a runner project, check its local
  `node_modules/ng-mocks`. Run the project's installation and test wrappers to supply the package types.
- Keep normal commit hooks enabled. Let them run the checks they cover. Do not run these checks separately first.
  Run the remaining required checks through
  Docker at this stage. Resolve all findings before the commit succeeds.
- For tooling migrations, use official packages and their exported presets. Remove a direct subpackage only when
  the official umbrella package replaces it and the repository no longer imports it.

## Lockfiles and Dependency Refresh

- Keep this section short. Keep the detailed procedure in `.agents/skills/update-package-locks/SKILL.md`.
  Use that skill when a refresh is required.
- Never delete `package-lock.json` files to regenerate them.
- For a conflict, keep the dependency PR's lockfile as the regeneration base. Never hand-merge the conflict block.
  Run the wrapper's update and install passes for that target.
- Resolve an existing dependency PR in an isolated worktree on its branch. Push to the same PR. Preserve its history.
- Use a unique `COMPOSE_PROJECT_NAME` for parallel worktrees.

## Angular Major and E2E Maintenance

- Start with `CONTRIBUTING.md`. If it conflicts with the current layout, follow the repository files.
  Correct the documentation in the same change.

## Validation Expectations

- After code, dependency, or workflow changes, apply these minimum checks:
  1. Run `sh test.sh <target>` for each changed project or suite.
  2. Run `sh test.sh root` only when root files changed.
  3. Run `sh test.sh e2e` only when `tests-e2e` or shared e2e files changed.
  4. Run `sh test.sh coverage` when core behavior or coverage-sensitive code changed.
- You may skip tests for docs-only or agent-guidance-only changes. State this in the final summary if you skip them.
- Report CI status for the current PR head. If the task requires green CI, wait for all required jobs.
  Resolve failures within scope or report the specific blocker. Local results and earlier commits cannot confirm the current status.
- For timing discrepancies and runner failures, use the [release validation procedure](.agents/skills/audit-release/references/validation.md).
  Report local and CI results separately. Identify the affected profile and build.
- While CI runs, inspect security-tool findings, including `Code scanning results / CodeQL`. Check comments from
  the verified GitHub Advanced Security app (`github-advanced-security[bot]`). Fix valid findings.
  Confirm resolution on the current PR head, even when checks are green.

## Commit and Release Semantics

- Use a conventional subject that describes each local commit. For a squash merge, summarize the whole PR and
  its highest release effect in the PR title. On a single-commit branch, match the title to the commit subject.
  GitHub normally uses the title for the squash commit.
- Use `type(optional-scope): imperative summary`. Use a lowercase type. Preserve established scope casing such as
  `MockBuilder`, `TestBed`, or `README`. Omit the final period.
- `.commitlintrc.yml` accepts `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`,
  and `test`. For a commit or aggregate PR, choose the type from its actual effect. File selection and a preferred
  release outcome do not determine the type.

  | Commit form                                                             | Use it when                                                 | semantic-release result |
  | ----------------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------- |
  | `feat(<scope>): ...`                                                    | The published package gains a user-visible capability       | minor                   |
  | `fix(<scope>): ...`                                                     | Published behavior is corrected                             | patch                   |
  | `perf(<scope>): ...`                                                    | Published runtime performance improves                      | patch                   |
  | recognized `revert: ...`                                                | A commit from an earlier release is conventionally reverted | patch                   |
  | `docs(README): ...`                                                     | The packaged root README changes                            | patch                   |
  | `build`, `chore`, `ci`, other `docs`, `refactor`, `style`, or `test`    | The change should wait for another release trigger          | no release              |
  | any allowed type except `docs(README)` with a `BREAKING CHANGE:` footer | Published compatibility is intentionally broken             | major                   |

- A release-silent commit does not trigger a release. Generated notes normally omit it. Changes to packaged inputs
  still ship when another commit triggers a release. Use an accurate silent type for CI, tests, internal refactors,
  dependencies, agent guidance, or release tooling when the change does not change the published package. For a
  semantic-release configuration repair, use `build(release): ...`. Reserve `fix(release): ...` for a published fix.
- Use `build` for internal agent or developer instructions, skills, and knowledge documents. Example:
  `build(agents): preserve form investigation guidance`. Use `docs` for public website articles. Use `docs(README)`
  for a packaged root README change. It triggers a patch.
- A conventional revert of a released commit triggers a patch. An original commit and its matching revert cancel
  each other in the same unreleased range. A plain `revert: ...` without `This reverts commit <hash>` is silent.
- `[skip release]` and `[release skip]` exclude a commit from release analysis regardless of type or footer.
  Use these markers only on explicit maintainer direction for an exceptional generated or duplicate commit.
  Never hide a release required by a user-visible change.
- Use the required release type for a user-visible fix or feature. For several related effects in one PR, use
  the type with the highest required release.
- semantic-release uses the Angular commit parser. Use the canonical `BREAKING CHANGE:` footer for a major
  release. Neither `!` nor `BREAKING-CHANGE:` triggers a major release here. A matching `docs(README)` rule
  always selects patch. Never use it for a breaking source or API change. Default Angular release notes omit
  the matching docs entry.
- Use the conventional PR title as the squash commit subject. A true merge or rebase merge can retain child
  commit messages. After filtering release-skip commits and revert pairs, the highest remaining trigger determines the release.
- Commitlint limits headers and footer lines to 100 characters. Wrap body prose at 100 characters by convention,
  even though the configured body limit is relaxed. Leave room in the PR title for GitHub's automatic
  ` (#<pr-number>)` suffix.

## Pull Request Quality

- Prefer `for`, `while` and `if` for iteration and branching. Use them in place of callbacks such as
  `map` and `forEach` when practical. Keep callbacks that an API requires.
- Prefer module-level helper functions in the library. Use `protected` only when a class needs the member and
  subclass access preserves the published contract. Preserve required privacy on exported types.
  Specs can use private members when the use case requires them.
- Split independent decisions into named functions before a block reaches the ESLint complexity limit.
- Prefer `undefined` for absent values. Preserve `null` when Angular or another API uses it.
  Keep explicit `null` in tests that check that value.
- Prefer existing library helpers with the required semantics, including in tests. One example is
  `coreDefineProperty` for compatible property definitions.
- Avoid `any` where possible, including in tests. Prefer inference, concrete types, or narrower object shapes.
  Consider `unknown` with narrowing or `never` when the semantics fit and the target TypeScript version supports
  them. Try a different declaration or approach before accepting `any`. Never use a cast solely to hide a type error.
- Follow `Spec and Documentation Examples` before editing specs or docs. If the guidance and examples leave a
  pattern unclear, inspect comparable local history or recent merged non-bot PRs. Prefer human-authored examples
  over generated dependency-update text.
- Keep the implementation focused. Follow `Test Style` for issue reproducers, compatibility gates, layered coverage,
  and preservation assertions.
- Follow `Write the articles` when readers need new or corrected guidance on the public contract, supported
  versions, or an upgrade path. Update the relevant API docs, compatibility tables, or migration guidance.
  Restoring expected behavior alone does not require public docs. If users must update code or tests, explain the
  safe update path and unaffected cases. Leave versioned release history to the autogenerated changelog.
- Follow [Maintaining internal knowledge](#maintaining-internal-knowledge) to record reusable discoveries and resolved guidance gaps.
  Keep temporary task status in work notes.
- For build, packaging, and release-tooling bugs, validate the final artifact or loaded configuration with existing
  repository commands in Docker when available. If a required check is missing, discuss it with the user before adding tools.
  Never invent an ad-hoc assertion or probe.
- Use a conventional title for the complete PR and its squash release effect. In issue comments, PR descriptions,
  and non-trivial commit bodies, describe the problem and its fix.
- Include the reported issue number in the title when it helps trace the change and fits the 100-character header
  limit. Put the closing keyword in the PR body.
- Prefer these sections for PR descriptions. Use level-two Markdown headings:
  - `Why` explains the reported symptom, root cause, and relevant issue or prior PR.
  - `What` summarizes behavior, regression coverage, and docs changes. Omit raw diff lists.
  - `Impact` states the user or maintainer outcome, important preserved behavior or non-goals, and whether public
    docs changed or were unnecessary.
  - Use `Where` in place of `Impact` when affected locations help reviewers more than an outcome section.
- Use `Fixes #...` or `Closes #...` for a completed issue. For a reference that should stay open, use
  `Related to #...`, `Follow-up to #...`, or equivalent wording.
- PR descriptions may include detail. Commitlint line limits do not apply to them. Keep validation blocks,
  exact validation commands, logs, and local test results in internal work notes. Include them in a PR description or commit
  body only if the user requests publication.
- For a PR that fixes multiple issues, group the fixes by affected behavior. Give each distinct issue
  its own list item. State the symptom and correction. List unresolved decisions separately.

## Git Safety

- Use destructive Git operations such as `git reset --hard` or a force-push only if the user explicitly requests
  history rewriting.
- Before a rebase or a change with many conflicts, inspect the branch state. Prefer recoverable steps.
- When a rewrite is necessary, create a safety branch before destructive operations whenever possible.

## Expectations for Repo Skills

- Keep `.agents/skills/*/SKILL.md` consistent with this runbook and the current scripts.
- Each repository skill should include:
  1. When to use it.
  2. A plain Markdown task list template.
  3. Exact repository commands.
  4. Required validation.
  5. Safety rules.

### Maintaining internal knowledge

- During the task, record confirmed reusable findings and maintainer decisions in internal agent or developer
  guidance. Apply the separate documentation-value rule to public website articles.
- Keep instructions short. Link to standards and authoritative docs. Do not copy their explanations. Add only
  the repository-specific instructions needed to apply them.
- Use the smallest suitable location:
  - `AGENTS.md` for shared rules. Use `CONTRIBUTING.md` for developer workflows.
  - An existing `SKILL.md` when its trigger and workflow fit.
  - A linked `references/*.md` file for details specific to one skill.
  - A new `.agents/skills/<task-name>/SKILL.md` for a distinct, repeatable task outside existing skills.
- Keep each rule in one place. Link its source or specs. Replace stale guidance. Do not create a skill for each
  issue. Keep unconfirmed diagnoses and temporary CI or branch state in work notes.
- Check skill discovery, relative links, and agreement with current repo commands. Use existing validation
  rules. Add no tests or tools for prose-only edits. Name the updated guidance paths in the completion summary.
