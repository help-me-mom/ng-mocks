import { InjectionToken, Provider } from '@angular/core';
import { TestModuleMetadata } from '@angular/core/testing';

import { Choices as Resolutions, getGutsChoices } from '../mock/check-guts-cache';
import { isKeptDependency } from '../mock/has-guts-changes';
import { createMockBuilder, mockBuilderProvider } from '../mock-builder/mock-builder';
import { withActiveDeclaration } from '../mock-builder/promise/with-active-declaration';
import { collectImportedProviders } from '../mock-helper/func.collect-imported-providers';
import helperUseFactory from '../mock-service/helper.use-factory';

import { flatten, isEnvironmentProviders, readField } from './core.helpers';
import coreReflectProvidedIn from './core.reflect.provided-in';
import { NG_MOCKS_ROOT_PROVIDERS } from './core.tokens';
import { AnyDeclaration } from './core.types';
import { collectWrapperProviders, funcExtractDeps } from './func.extract-deps';
import { isForwardReference } from './func.extract-forward-ref';
import { isNgDef } from './func.is-ng-def';
import { isNgInjectionToken, isStringOrInjectionToken } from './func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';
import orderImports from './func.order-imports';
import { getModuleProviders, ModuleEntry, resolveModuleEntry } from './func.resolve-module-entry';
import funcResolveProvider, { shareProviderRecipes } from './func.resolve-provider';
import { getActiveComponent, getActiveModule, getOverriddenModules } from './ng-mocks-template-overrides';
import {
  collectEntries,
  collectRequests,
  Entry,
  getActiveEntries,
  hasRemovedImport,
  invalidPlacement,
  needsRebuild,
  selectEntries,
  Selections,
} from './ng-mocks-test-bed-entries';
import { beforeCompilation, rememberTestBedProvider, withMetadata } from './ng-mocks-test-bed-providers';
import ngMocksUniverse from './ng-mocks-universe';

type Dependencies = Set<AnyDeclaration<unknown>>;

// Only the active real graph can keep a shared provider in a mocked sibling.
const collectRealDependencies = (
  resolved: ModuleEntry,
  dependencies: Dependencies,
  visited: Dependencies,
  shouldTraverse: (dependency: AnyDeclaration<unknown>) => boolean,
  providerTokens?: Dependencies,
) => {
  collectWrapperProviders(resolved, dependencies, providerTokens);
  funcExtractDeps(resolved.token, dependencies, 'module', visited, shouldTraverse, {
    providerTokens,
    resolveComponent: getActiveComponent,
    resolveDeclaration: providerTokens ? withActiveDeclaration : undefined,
    resolveModule: getActiveModule,
  });
};

// Only surviving kept imports can claim choices shared with a superseded wrapper.
const getSiblingChoices = (
  request: Resolutions,
  imports: Map<object, unknown>,
  shouldTraverse: (dependency: AnyDeclaration<unknown>) => boolean,
  dependencies: Dependencies,
  visited: Dependencies,
  localTokens: Dependencies,
): Resolutions => {
  const siblings = request.siblings;
  if (!siblings || !hasRemovedImport(siblings.original, imports)) {
    return request;
  }
  const scoped: Dependencies = new Set();
  const providerTokens: Dependencies = new Set();
  const seen: Dependencies = new Set();
  const { kept, original, resolutions } = siblings;
  let removed = false;
  for (const source of kept) {
    if (imports.get(source) !== original.get(source)) {
      removed = true;
      continue;
    }
    collectRealDependencies(
      resolveModuleEntry(source),
      scoped,
      seen,
      token => resolutions.get(token) !== 'exclude' && shouldTraverse(token),
      providerTokens,
    );
  }
  for (const def of seen) {
    visited.add(def);
  }
  const choices: Resolutions = new Map(removed ? undefined : request);
  for (const dependency of scoped) {
    dependencies.add(dependency);
  }
  for (const token of providerTokens) {
    localTokens.add(token);
  }
  // A module used as a token can carry an explicit exclusion without becoming an import.
  for (const dependency of [...scoped, ...providerTokens]) {
    if (resolutions.has(dependency)) {
      choices.set(dependency, resolutions.get(dependency));
    }
  }
  return choices;
};

// Use the same registrations for discovery and the builder. Both the list
// and its provider keys can come from getters.
const prepareRealWrappers = (active: Entry[], native: boolean) => {
  const pending = new Map<object, object>();
  const resolvedProviders = new Map<object, object>();
  const { forwardRefs: references, moduleEntries } = ngMocksUniverse.config.get('mockNgDefResolver');
  for (const item of active) {
    const { isMock, resolved } = item;
    if (isMock || !resolved?.wrapper) {
      continue;
    }
    const providers = getModuleProviders(resolved);
    if (providers) {
      resolved.providers = flatten(providers);
      const entries = [];
      for (const provider of resolved.providers) {
        // A real wrapper can refer to a token declared after configureTestingModule.
        const deferred = isForwardReference(provider) || isForwardReference(readField(provider, 'provide'));
        const copy = deferred ? provider : funcResolveProvider(provider, resolvedProviders, references);
        if (copy !== provider) {
          moduleEntries.set(provider, { value: provider, token: copy.provide });
        }
        // Preserve explicit TestBed registrations when a sibling needs a global mock.
        // ngMocks.guts requests its own provider choices even on kept imports.
        if (deferred || (native && ngMocksUniverse.getResolution(resolveModuleEntry(copy).token) === 'mock')) {
          const slot = { provide: new InjectionToken('deferred provider'), useValue: undefined };
          pending.set(slot, copy);
          entries.push(slot);
        } else {
          entries.push(copy);
        }
      }
      // A nested import of the same wrapper still registers its original multi recipes.
      item.resolved = { ...resolved, providers: entries };
    }
  }
  return pending;
};

const keepRealDependencies = (selected: Selections, active: Entry[], requests: Map<Resolutions, Set<Resolutions>>) => {
  const builder = createMockBuilder([NG_MOCKS_ROOT_PROVIDERS], ngMocksUniverse.config.get('mockNgDefResolver'));
  const activeImports = getActiveEntries(active);
  const dependencies: Dependencies = new Set();
  const visited: Dependencies = new Set();
  const choices: Resolutions = new Map();
  const localTokens: Dependencies = new Set();
  const expose = new Set<unknown>();
  const shouldTraverse = (dependency: AnyDeclaration<any>): boolean => {
    // A direct import takes precedence over the choices carried by ngMocks.guts.
    const direct = selected.get(dependency);
    if (direct) {
      return !direct.isMock;
    }
    return isKeptDependency(choices, dependency);
  };
  for (const [request, locals] of requests) {
    const siblings = getSiblingChoices(request, activeImports, shouldTraverse, dependencies, visited, localTokens);
    for (const local of [siblings, ...locals]) {
      for (const [def, choice] of local) {
        choices.set(def, choice);
        if (request.siblings?.expose.has(def)) {
          expose.add(def);
        }
      }
    }
  }
  let keepModules: true | 'providers' = true;
  const trackLocal = [...choices].some(([token, choice]) => choice === 'mock' && isStringOrInjectionToken(token));
  for (const { entry, isMock, resolved, source } of active) {
    if (isMock) {
      // Only a change to the declaration scope requires a separate class in a mixed graph.
      keepModules = 'providers';
      continue;
    }
    // Temporary provider modules preserve registration order. Their recipes
    // have already been resolved and do not request a keep in other modules.
    if (!getGutsChoices(source)) {
      collectRealDependencies(
        resolved ?? resolveModuleEntry(entry),
        dependencies,
        visited,
        shouldTraverse,
        trackLocal ? localTokens : undefined,
      );
    }
  }
  // Discovery skips the original imports of an explicitly mocked module.
  // A wrapper added by TestBed still supplies its own real providers.
  for (const owner of getOverriddenModules()) {
    if (visited.has(owner)) {
      // getActiveModule recorded the override when discovery visited this owner.
      const { moduleOverride } = resolveModuleEntry(owner);
      for (const input of flatten(moduleOverride!.addedImports ?? [])) {
        const entry = resolveModuleEntry(input);
        if (selected.get(entry.token)?.isMock) {
          collectWrapperProviders(entry, dependencies);
        }
      }
    }
  }
  const keepDependency = (def: AnyDeclaration<unknown>) => {
    const options = {
      dependency: true,
      export: expose.has(def),
      __ngMocksKeepModule: isNgDef(def, 'm') && keepModules,
    };
    builder.keep(def, options);
  };
  for (const dependency of dependencies) {
    if (selected.has(dependency)) {
      continue;
    }
    // A global module keep also needs the TestBed override policy for its providers.
    const resolution = ngMocksUniverse.getResolution(dependency);
    if (!resolution || (resolution === 'keep' && isNgDef(dependency, 'm'))) {
      keepDependency(dependency);
    }
  }

  return { activeImports, builder, choices, keepDependency, keepModules, localTokens };
};

// Angular uses the provider itself as the instance key across TestBed calls.
// Restore the caller's multi recipes after resolving the mixed module graph.
const shareWrapperProviders = (imports: unknown[], pending: Map<object, object>, choices: Resolutions) => {
  const resolved = new Map<object, object>();
  const references = new Map<unknown, unknown>();
  for (const entry of imports) {
    if (!isNgModuleDefWithProviders(entry) || !entry.providers) {
      continue;
    }
    const providers = entry.providers;
    if (pending.size === 0) {
      shareProviderRecipes(providers);
      continue;
    }
    // Apply exclusions before Angular sees the real recipe. The caller's
    // wrapper and any nested registration keep their own provider lists.
    beforeCompilation(() => {
      for (let index = 0; index < providers.length; index += 1) {
        const provider = pending.get(providers[index]);
        if (!provider) {
          continue;
        }
        const recipe = funcResolveProvider(provider, resolved, references);
        const { token } = resolveModuleEntry(recipe);
        if ((choices.get(token) ?? ngMocksUniverse.getResolution(token)) === 'exclude') {
          providers[index] = [];
        } else {
          providers[index] = recipe;
          rememberTestBedProvider(token);
        }
      }
      shareProviderRecipes(providers);
    });
  }
};

// A late key can supply a kept class. Resolve it before Angular validates
// constructors and keep the original order of explicit TestBed providers.
const restoreFallbacks = (metadata: TestModuleMetadata, entries: Entry[], retained?: Resolutions) => {
  let late = retained?.late;
  for (const { local } of entries) {
    const current = (local?.request ?? local)?.late;
    if (current && current !== late) {
      late = late ? new Map([...late, ...current]) : current;
    }
  }
  if (!late?.size) {
    return metadata;
  }
  const slots = late;
  const fallback = new Set(slots.values());
  collectImportedProviders(metadata.imports ?? [], fallback);
  const unplaced = new Set(fallback);
  // A recipe can occur twice or inside another list. Each empty group
  // identifies a position without changing the caller's provider objects.
  const providers: Provider[] = [];
  const append = (list: Provider[]) => {
    for (const entry of list) {
      const service = slots.get(entry);
      if (service) {
        if (fallback.has(service)) {
          unplaced.delete(service);
          providers.push(service);
        }
      } else if (isEnvironmentProviders<Provider>(entry)) {
        append(entry.ɵproviders);
      } else if (Array.isArray(entry)) {
        append(entry);
      } else {
        providers.push(entry);
      }
    }
  };
  append(metadata.providers ?? []);
  return withMetadata(metadata, { providers: [...unplaced, ...providers] });
};

// A bare token has no module recipe. Replay explicit choices even when
// TestBed can use the generated declarations without a builder rebuild.
const applyTokenChoices = (choices: Resolutions, fallbacks: Provider[], localTokens?: Dependencies) => {
  for (const [token, mode] of choices) {
    if (!isStringOrInjectionToken(token)) {
      continue;
    }
    if (mode === 'mock') {
      // Mocking a component's own value must leave its independent root factory intact.
      if (!localTokens?.has(token) && (coreReflectProvidedIn(token) || ngMocksUniverse.getOverrides().has(token))) {
        fallbacks.push(helperUseFactory(token));
      }
    } else {
      rememberTestBedProvider(token);
    }
  }
};

const resolveTestBedModule = (input: TestModuleMetadata, fallbacks: Provider[]): TestModuleMetadata | undefined => {
  const entries = collectEntries(input);
  const retained =
    getGutsChoices(input.imports) ?? getGutsChoices(input.declarations) ?? getGutsChoices(input.providers);
  const moduleDef = restoreFallbacks(input, entries, retained);
  if (!needsRebuild(entries, retained)) {
    if (retained) {
      applyTokenChoices(retained, fallbacks);
    }
    for (const { local } of entries) {
      if (local && local !== retained) {
        applyTokenChoices(local, fallbacks);
      }
    }
    return moduleDef;
  }
  // Let Angular validate invalid placements before MockBuilder infers where each declaration belongs.
  if (entries.some(invalidPlacement)) {
    return undefined;
  }

  const selected = selectEntries(entries);
  // Keep the provider choices of ngMocks.guts when resolving a mixed TestBed again.
  const { active, requests } = collectRequests(retained, entries, selected);
  const pending = prepareRealWrappers(active, !retained && requests.size === 0);
  const { activeImports, builder, choices, keepDependency, keepModules, localTokens } = keepRealDependencies(
    selected,
    active,
    requests,
  );
  applyTokenChoices(choices, fallbacks, localTokens);
  // A root mock cannot override a local service. Replay the choice on the kept owner.
  const tokenOptions = { dependency: true, __ngMocksUseRecipe: true };
  for (const [def, choice] of choices) {
    if (selected.has(def)) {
      continue;
    }
    if (choice === 'keep') {
      keepDependency(def);
    } else if (choice === 'exclude') {
      builder.exclude(def);
    } else if (typeof def === 'string') {
      builder.mock(def, def, tokenOptions);
    } else if (isNgInjectionToken(def)) {
      builder.mock(def, def, tokenOptions);
    } else if (typeof def === 'function' && (!isNgDef(def) || isNgDef(def, 'i'))) {
      builder.mock(def, def, tokenOptions);
    }
  }
  const imports: unknown[] = [];
  const providerModules: unknown[] = [];
  for (const { def, entry, isImport, isMock, local, resolved, source } of active) {
    if (local?.owner && !activeImports.has(local.owner)) {
      continue;
    }
    const target = resolved?.wrapper ? { ngModule: source, providers: getModuleProviders(resolved) } : source;
    if (isImport) {
      imports.push(target);
      // Reusing the temporary module keeps its resolved recipes in the original order.
      if (getGutsChoices(source)) {
        providerModules.push(entry);
        continue;
      }
    }
    const module = isNgDef(source, 'm');
    const options = { export: !module, exportAll: false, onRoot: true, __ngMocksKeepModule: module && keepModules };
    if (isMock) {
      // Reapply only the exports selected for this ngMocks.guts request.
      const selectedExports = module && def.prototype.__ngMocksConfig.config;
      const config = {
        ...options,
        exportAll: !!selectedExports?.exportAll,
        __ngMocksExports: selectedExports?.__ngMocksExports,
        __ngMocksMock: def,
        __ngMocksUseRecipe: choices.size > 0 && module,
      };
      // Injectable declarations interpret a second argument as a provider override.
      builder.mock(target as never, def.prototype.__ngMocksConfig.transform, config);
    } else {
      builder.keep(target, options);
    }
  }

  const built = builder.build();
  shareWrapperProviders(built.imports!, pending, choices);
  const providers = moduleDef.providers ?? [];

  return withMetadata(moduleDef, {
    ...built,
    imports: orderImports([...built.imports!, ...providerModules], imports),
    providers: [...providers, ...built.providers!],
  });
};

export default (moduleDef: TestModuleMetadata, fallbacks: Provider[]): TestModuleMetadata | undefined => {
  if (
    !moduleDef ||
    typeof moduleDef !== 'object' ||
    flatten(moduleDef.providers ?? []).indexOf(mockBuilderProvider) !== -1
  ) {
    return moduleDef;
  }
  return resolveTestBedModule(moduleDef, fallbacks);
};
