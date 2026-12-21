# Investigate providers and module reuse

Use the cases that share the reported cause. Follow [fix scope review](../../../../AGENTS.md#fix-scope-review).
Keep the public reproduction, relevant state and preservation checks in the work notes.

## Provider selection and declaration identity

- For root-provider failures, check for incorrect provider selection and for unconfigured mock return values separately.
  Compare the [documented policy](../../../../docs/articles/api/MockBuilder.md#ng_mocks_root_providers-token)
  with constructor and `inject()` behavior. Check both with and without auto-spies.
  Earlier tests can pass when dependency discovery misses a provider.
  Verify existing provider keeps or mock customizations before you change defaults or earlier regression expectations.
  For declaration-level root policies, test a shared service in both construction orders.
  Check Angular provider overrides, shared instances, and teardown. Compare direct requests with requests
  from [node providers](../../../../tests/root-providers/declaration-node-providers.spec.ts) and
  [child environment injectors](../../../../tests/root-providers/declaration-environment.spec.ts).
  Check [alias identity](../../../../tests/root-providers/declaration-aliases.spec.ts) with the declaration and TestBed as the first reader.
  Verify that matching mock policies share a root instance. Check opposing policies separately.
- For declarations that also have `@Injectable`, check declaration lookup and DI recipes separately.
  Preserve class selection and provider behavior. Compare mock classes with builder metadata.
  Mock instances expose the source prototype. Their `.constructor` does not identify the generated mock class.
  See [the injectable declaration regressions](../../../../tests/get-mocked-ng-def-of/injectable-declarations.spec.ts).
- For Angular 22+ `@Service` regressions, distinguish the injectable category from raw `Service` provider metadata.
  See [the Service regressions](../../../../tests/issue-15434) and
  [inherited factory cases](../../../../tests/root-providers/service-inheritance.spec.ts).
  Angular's compiler requires `inject()` for these services. It rejects constructor DI.
  It also rejects a second Angular decorator on the same `@Service` class.
  Use valid declaration subclasses to check category precedence.

## TestBed state and cached imports

- Preserve whether an earlier spec instantiated TestBed when reproducing duplicate module declarations.
  An extra injection or render can hide the error. Check whether a mocked dependency's real constructor ran.
  See the [module replacement regressions](../../../../tests/issue-15749).
- When changing global builder policies, test repeated builds on one builder and on equivalent fresh builders.
  Verify whether the same token controls a declaration, a provider, or both. Preserve the injector when an explicit provider masks a global decision.
  Check local providers, multi providers, alias targets, and references inside kept values before treating a global decision as masked.
  A nested `build()` in `beforeCompileComponents` must not reuse the outer compilation result.
  See the [effective policy cases](../../../../tests/issue-15719/faster-global-cache.spec.ts),
  the [builder reuse regression](../../../../tests/issue-15719/faster-builder-reuse.spec.ts)
  and the [root provider change](../../../../tests/ng-mocks-faster/root-provider-policy.spec.ts).
- For cached re-exports, warm a shared import through an earlier sibling. Verify that a repeated
  `ModuleWithProviders` import retains its provider choices and that the bare module excludes those choices.
  Compare [bare providers and explicit `useClass` recipes](../../../../tests/issue-15764/declarations.spec.ts) with and without `deps`.
  Compare cold and warm imports with native Angular provider order. See the [wrapper regression](../../../../tests/mock-module/cached-wrapper-resolutions.spec.ts)
  and the [import order cases](../../../../tests/mock-module/cache-order.spec.ts).
- When the package entries share a cached declaration, exercise both entries in one process.
  See the [CommonJS and ESM cases](../../../../e2e/jest/src/esm/issue-15749/test.spec.ts).
- In tests with mixed real and mock TestBed configurations, assert the identity of supplied mocks through injector tokens.
  Assert that the current dependency, provider, and export policies apply.
  Assert that nested and entry-component metadata are consistent.
  Assert native-only reuse after reset. Class reuse must not retain an earlier resolution.
  Before you expand the scope, check related native-override failures on unchanged upstream.
  Class regeneration and removal of rewritten metadata have distinct causes.
  A new remapping safeguard does not establish that an identity fix requires general remapping.
  When you retain nested mocks, check visibility from a host declared directly in TestBed.
  Compare [private imports, re-exports and explicit root imports](../../../../tests/mock-module/private-imports.spec.ts).
  Check that each retained class keeps its original scope.
