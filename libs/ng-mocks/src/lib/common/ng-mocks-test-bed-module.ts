import { TestModuleMetadata } from '@angular/core/testing';

import { getGutsChoices } from '../mock/check-guts-cache';
import { createMockBuilder, mockBuilderProvider } from '../mock-builder/mock-builder';

import { flatten } from './core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS } from './core.tokens';
import { AnyDeclaration } from './core.types';
import { collectWrapperProviders, funcExtractDeps } from './func.extract-deps';
import { resolveForwardRef } from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import { isNgDef } from './func.is-ng-def';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';
import { isStandalone } from './func.is-standalone';
import orderImports from './func.order-imports';
import { getModuleProviders, resolveModuleEntry } from './func.resolve-module-entry';
import funcResolveProvider, { shareProviderRecipes } from './func.resolve-provider';
import { getActiveModule, getOverriddenModules } from './ng-mocks-template-overrides';
import ngMocksUniverse from './ng-mocks-universe';

type Selections = Map<AnyDeclaration<any>, { isMock: boolean; start: number }>;

const collectEntries = (moduleDef: TestModuleMetadata) => {
  const entries = [];
  const references = ngMocksUniverse.config.get('mockNgDefResolver').forwardRefs;
  for (const key of ['imports', 'declarations'] as const) {
    let previous: unknown;
    for (const input of flatten(moduleDef[key])) {
      const entry = resolveForwardRef(input, references);
      if (!entry || entry === previous) {
        continue;
      }
      const resolved = typeof entry === 'object' ? resolveModuleEntry(entry) : undefined;
      const def = resolved ? resolved.token : entry;
      const mockOf = readMockOf(def);
      const isImport = key === 'imports';
      const local = getGutsChoices(entry);
      // MockBuilder already keeps one bare import. Each wrapper or temporary
      // provider module still contributes its own providers in order.
      previous = isImport && typeof entry === 'function' && !local ? entry : undefined;
      entries.push({ def, entry, isImport, isMock: !!mockOf, local, resolved, source: mockOf || def });
    }
  }

  return entries;
};

type Entry = ReturnType<typeof collectEntries>[number];

type Resolutions = NonNullable<ReturnType<typeof getGutsChoices>>;

const getActiveImports = (entries: Entry[]) => {
  const imports = new Map<object, unknown>();
  for (const { entry, def, isImport } of entries) {
    if (isImport) {
      imports.set(entry, def);
    }
  }
  return imports;
};

// A caller can keep a wrapper object but point it at another module.
const hasRemovedImport = (original: Map<object, unknown>, imports: Map<object, unknown>) => {
  for (const [entry, def] of original) {
    if (imports.get(entry) !== def) {
      return true;
    }
  }
  return false;
};

// Removing the last mock can leave its provider module or a kept sibling in an otherwise real TestBed.
const needsRebuild = (entries: Entry[], retained?: Resolutions) => {
  let imports: Map<object, unknown> | undefined;
  for (const { isMock, local } of entries) {
    if (isMock !== entries[0].isMock) {
      return true;
    }
    if (local?.owner) {
      imports ??= getActiveImports(entries);
      if (!imports.has(local.owner)) {
        return true;
      }
    }
  }
  if (!retained?.siblings) {
    return false;
  }
  // A kept module supplies the original recipe until we apply exclusions and bare token mocks.
  for (const [def, choice] of retained) {
    if (choice === 'exclude' || (choice === 'mock' && (typeof def === 'string' || isNgInjectionToken(def)))) {
      return true;
    }
  }
  return hasRemovedImport(retained.siblings.original, imports ?? getActiveImports(entries));
};

// A copied imports array can combine wrappers from separate ngMocks.guts calls.
// Apply each request once, even if it supplied several wrappers.
const collectRequests = (retained: Resolutions | undefined, entries: Entry[], selected: Selections) => {
  const active: Entry[] = [];
  const requests = new Map<Resolutions, Set<Resolutions>>();
  const pending = new Set<Resolutions>();
  for (let index = 0; index < entries.length; index += 1) {
    const { local, source } = entries[index];
    const superseded = index < selected.get(source)!.start;
    if (!superseded) {
      active.push(entries[index]);
    }
    if (!local) {
      continue;
    }
    const request = local.request ?? local;
    // A discarded wrapper or its temporary provider module can still identify a kept sibling.
    if (superseded || local.owner) {
      if (request.siblings && !requests.has(request)) {
        requests.set(request, new Set());
        pending.add(request);
      }
      continue;
    }
    // The first active wrapper determines this request's position.
    if (pending.delete(request)) {
      requests.delete(request);
    }
    const group = requests.get(request) ?? new Set();
    if (local !== request) {
      group.add(local);
    }
    requests.set(request, group);
  }
  // Choices carried only by the arrays precede the active wrappers.
  if (retained?.siblings && !requests.has(retained)) {
    return { active, requests: new Map<Resolutions, Set<Resolutions>>([[retained, new Set()], ...requests]) };
  }
  return { active, requests };
};

const invalidPlacement = ({ def, isImport }: Entry): boolean =>
  isImport ? !isStandalone(def) && (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) : isStandalone(def);

const selectEntries = (entries: Entry[]): Selections => {
  const selected: Selections = new Map();
  // A change of mode supersedes earlier entries for the same source. Keep all
  // wrappers since the last change so each contributes providers in order.
  for (let index = 0; index < entries.length; index += 1) {
    const { source, isMock } = entries[index];
    if (selected.get(source)?.isMock !== isMock) {
      selected.set(source, { isMock, start: index });
    }
  }

  return selected;
};

type Dependencies = Set<AnyDeclaration<unknown>>;

// Only the active real graph can keep a shared provider in a mocked sibling.
const collectRealDependencies = (
  source: unknown,
  dependencies: Dependencies,
  visited: Dependencies,
  shouldTraverse: (dependency: AnyDeclaration<unknown>) => boolean,
  providerTokens?: Dependencies,
) => {
  const resolved = resolveModuleEntry(source);
  collectWrapperProviders(resolved, dependencies, providerTokens);
  funcExtractDeps(resolved.token, dependencies, 'module', visited, shouldTraverse, {
    providerTokens,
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
      source,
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
const prepareRealWrappers = (active: Entry[]) => {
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
        const recipe = resolveForwardRef(provider, references);
        const copy = funcResolveProvider(recipe, resolvedProviders, references);
        if (copy !== recipe) {
          moduleEntries.set(recipe, { value: recipe, token: copy.provide });
        }
        entries.push(copy);
      }
      // A nested import of the same wrapper still registers its original multi recipes.
      item.resolved = { ...resolved, providers: entries };
    }
  }
};

const keepRealDependencies = (selected: Selections, active: Entry[], requests: Map<Resolutions, Set<Resolutions>>) => {
  const builder = createMockBuilder([NG_MOCKS_ROOT_PROVIDERS], ngMocksUniverse.config.get('mockNgDefResolver'));
  const activeImports = getActiveImports(active);
  const dependencies: Dependencies = new Set();
  const visited: Dependencies = new Set();
  const choices: Resolutions = new Map();
  const shouldTraverse = (dependency: AnyDeclaration<any>): boolean => {
    // A direct import takes precedence over the choices carried by ngMocks.guts.
    const direct = selected.get(dependency);
    if (direct) {
      return !direct.isMock;
    }
    const resolution = choices.get(dependency) ?? ngMocksUniverse.getResolution(dependency);
    return !resolution || resolution === 'keep';
  };
  for (const [request, locals] of requests) {
    const siblings = getSiblingChoices(request, activeImports, shouldTraverse, dependencies, visited);
    for (const local of [siblings, ...locals]) {
      for (const [def, choice] of local) {
        choices.set(def, choice);
      }
    }
  }
  let keepModules: true | 'providers' = true;
  for (const { entry, isMock, source } of active) {
    if (isMock) {
      // Only a change to the declaration scope requires a separate class in a mixed graph.
      keepModules = 'providers';
      continue;
    }
    // Temporary provider modules preserve registration order. Their recipes
    // have already been resolved and do not request a keep in other modules.
    if (!getGutsChoices(source)) {
      collectRealDependencies(entry, dependencies, visited, shouldTraverse);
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
    const options = { dependency: true, __ngMocksKeepModule: isNgDef(def, 'm') && keepModules };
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

  return { activeImports, builder, choices, keepDependency, keepModules };
};

// Angular uses the provider itself as the instance key across TestBed calls.
// Restore the caller's multi recipes after resolving the mixed module graph.
const shareWrapperProviders = (imports: unknown[]) => {
  for (const entry of imports) {
    if (!isNgModuleDefWithProviders(entry) || !entry.providers) {
      continue;
    }
    shareProviderRecipes(entry.providers);
  }
};

const resolveTestBedModule = (moduleDef: TestModuleMetadata): TestModuleMetadata | undefined => {
  const entries = collectEntries(moduleDef);
  const retained =
    getGutsChoices(moduleDef.imports) ?? getGutsChoices(moduleDef.declarations) ?? getGutsChoices(moduleDef.providers);
  if (!needsRebuild(entries, retained)) {
    return moduleDef;
  }
  // Let Angular validate invalid placements before MockBuilder infers where each declaration belongs.
  if (entries.some(invalidPlacement)) {
    return undefined;
  }

  const selected = selectEntries(entries);
  // Keep the provider choices of ngMocks.guts when resolving a mixed TestBed again.
  const { active, requests } = collectRequests(retained, entries, selected);
  prepareRealWrappers(active);
  const { activeImports, builder, choices, keepDependency, keepModules } = keepRealDependencies(
    selected,
    active,
    requests,
  );
  // Both token overloads must mock the module recipe without supplying a value.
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
      const config = { ...options, __ngMocksMock: def, __ngMocksUseRecipe: choices.size > 0 && module };
      // Injectable declarations interpret a second argument as a provider override.
      builder.mock(target as never, def.prototype.__ngMocksConfig.transform, config);
    } else {
      builder.keep(target, options);
    }
  }

  const built = builder.build();
  shareWrapperProviders(built.imports!);
  const providers = moduleDef.providers ?? [];

  return {
    ...moduleDef,
    ...built,
    imports: orderImports([...built.imports!, ...providerModules], imports),
    providers: [...providers, ...built.providers!],
  };
};

export default (moduleDef: TestModuleMetadata): TestModuleMetadata | undefined => {
  if (!moduleDef || typeof moduleDef !== 'object' || (moduleDef.providers ?? []).indexOf(mockBuilderProvider) !== -1) {
    return moduleDef;
  }
  return resolveTestBedModule(moduleDef);
};
