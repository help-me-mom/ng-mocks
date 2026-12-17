import { TestModuleMetadata } from '@angular/core/testing';

import { getGutsChoices } from '../mock/check-guts-cache';
import { createMockBuilder, mockBuilderProvider } from '../mock-builder/mock-builder';

import { flatten } from './core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS } from './core.tokens';
import { AnyDeclaration } from './core.types';
import { funcExtractDeps } from './func.extract-deps';
import funcExtractForwardRef from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';
import { isStandalone } from './func.is-standalone';
import orderImports from './func.order-imports';
import { getModuleProviders, resolveModuleEntry, withMockResolver } from './func.resolve-module-entry';
import ngMocksUniverse from './ng-mocks-universe';

type Selections = Map<AnyDeclaration<any>, { isMock: boolean; start: number }>;

const collectEntries = (moduleDef: TestModuleMetadata) => {
  const entries = [];
  for (const key of ['imports', 'declarations'] as const) {
    let previous: unknown;
    for (const input of flatten(moduleDef[key])) {
      const entry = funcExtractForwardRef(input);
      if (!entry || entry === previous) {
        continue;
      }
      const def = funcGetType(entry);
      const mockOf = readMockOf(def);
      const isImport = key === 'imports';
      const local = getGutsChoices(entry);
      // MockBuilder already keeps one bare import. Each wrapper or temporary
      // provider module still contributes its own providers in order.
      previous = isImport && typeof entry === 'function' && def === entry && !local ? entry : undefined;
      entries.push({ def, entry, isImport, isMock: !!mockOf, local, source: mockOf || def });
    }
  }

  return entries;
};

type Entry = ReturnType<typeof collectEntries>[number];

type Resolutions = NonNullable<ReturnType<typeof getGutsChoices>>;

const getActiveImports = (entries: Entry[]) => {
  const imports = new Set<unknown>();
  for (const { entry, isImport } of entries) {
    if (isImport) {
      imports.add(entry);
    }
  }
  return imports;
};

const hasRemovedImport = (original: object[], imports: Set<unknown>) => {
  for (const entry of original) {
    if (!imports.has(entry)) {
      return true;
    }
  }
  return false;
};

// Removing the last mock can leave its provider module or a kept sibling in an otherwise real TestBed.
const needsRebuild = (entries: Entry[], retained?: Resolutions) => {
  let imports: Set<unknown> | undefined;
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
  return retained?.siblings && hasRemovedImport(retained.siblings.original, imports ?? getActiveImports(entries));
};

// A copied imports array can combine wrappers from separate ngMocks.guts calls.
// Apply each request once, even if it supplied several wrappers.
const collectRequests = (retained: Resolutions | undefined, entries: Entry[], imports: Set<unknown>) => {
  const requests = new Map<Resolutions, Set<Resolutions>>();
  for (const { local } of entries) {
    if (!local) {
      continue;
    }
    const request = local.request ?? local;
    // A temporary module outlives its wrapper in a copy. Only a kept sibling can still need its choices.
    if (local.owner && !imports.has(local.owner) && !request.siblings) {
      continue;
    }
    const group = requests.get(request) ?? new Set();
    if (local !== request) {
      group.add(local);
    }
    requests.set(request, group);
  }
  // Choices carried only by the arrays precede the active wrappers.
  return retained?.siblings && !requests.has(retained)
    ? new Map<Resolutions, Set<Resolutions>>([[retained, new Set()], ...requests])
    : requests;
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

// Only surviving kept imports can claim choices shared with a superseded wrapper.
const getSiblingChoices = (
  request: Resolutions,
  imports: Set<unknown>,
  shouldTraverse: (dependency: AnyDeclaration<unknown>) => boolean,
  dependencies: Dependencies,
  visited: Dependencies,
): Resolutions => {
  const siblings = request.siblings;
  if (!siblings || !hasRemovedImport(siblings.original, imports)) {
    return request;
  }
  const scoped: Dependencies = new Set();
  const seen: Dependencies = new Set();
  const { kept, resolutions } = siblings;
  for (const source of kept) {
    if (!imports.has(source)) {
      continue;
    }
    funcExtractDeps(source, scoped, 'module', seen, (token, _standalone, entry) => {
      if (resolutions.get(token) === 'exclude' || !shouldTraverse(token)) {
        return false;
      }
      if (entry.wrapper) {
        for (const provider of flatten(getModuleProviders(entry) ?? [])) {
          scoped.add(resolveModuleEntry(provider).token);
        }
      }
      return true;
    });
  }
  for (const def of seen) {
    visited.add(def);
  }
  const choices: Resolutions = new Map(hasRemovedImport(kept, imports) ? undefined : request);
  for (const dependency of scoped) {
    dependencies.add(dependency);
    if (resolutions.has(dependency)) {
      choices.set(dependency, resolutions.get(dependency));
    }
  }
  return choices;
};

const keepRealDependencies = (
  selected: Selections,
  imports: Set<unknown>,
  requests: Map<Resolutions, Set<Resolutions>>,
) => {
  const builder = createMockBuilder([NG_MOCKS_ROOT_PROVIDERS], ngMocksUniverse.config.get('mockNgDefResolver'));
  const dependencies: Dependencies = new Set();
  const visited: Dependencies = new Set();
  const choices: Resolutions = new Map();
  const shouldTraverse = (dependency: AnyDeclaration<any>): boolean => {
    const resolution = ngMocksUniverse.getResolution(dependency);

    // A mock stops this path. A shared dependency can still be kept through
    // another real declaration.
    return !selected.get(dependency)?.isMock && (!resolution || resolution === 'keep');
  };
  for (const [request, locals] of requests) {
    const siblings = getSiblingChoices(request, imports, shouldTraverse, dependencies, visited);
    for (const local of [siblings, ...locals]) {
      for (const [def, choice] of local) {
        choices.set(def, choice);
      }
    }
  }
  for (const [source, { isMock }] of selected) {
    // Temporary provider modules preserve registration order. Their recipes
    // have already been resolved and do not request a keep in other modules.
    if (!isMock && !getGutsChoices(source)) {
      funcExtractDeps(source, dependencies, 'module', visited, shouldTraverse);
    }
  }
  for (const dependency of dependencies) {
    if (!selected.has(dependency) && !ngMocksUniverse.getResolution(dependency)) {
      builder.keep(dependency, { dependency: true });
    }
  }

  return { builder, choices };
};

// Let Angular validate invalid placements before MockBuilder infers where each declaration belongs.
export default (moduleDef: TestModuleMetadata): TestModuleMetadata | undefined => {
  if (!moduleDef || typeof moduleDef !== 'object' || (moduleDef.providers ?? []).indexOf(mockBuilderProvider) !== -1) {
    return moduleDef;
  }
  const entries = collectEntries(moduleDef);
  const retained =
    getGutsChoices(moduleDef.imports) ?? getGutsChoices(moduleDef.declarations) ?? getGutsChoices(moduleDef.providers);
  if (!needsRebuild(entries, retained)) {
    return moduleDef;
  }
  if (entries.some(invalidPlacement)) {
    return undefined;
  }

  const selected = selectEntries(entries);
  // Keep the provider choices of ngMocks.guts when resolving a mixed TestBed again.
  const active = entries.filter(({ source }, index) => index >= selected.get(source)!.start);
  const activeImports = getActiveImports(active);
  const requests = collectRequests(retained, active, activeImports);
  const { builder, choices } = withMockResolver(() => keepRealDependencies(selected, activeImports, requests));
  // Both token overloads must mock the module recipe without supplying a value.
  const tokenOptions = { dependency: true, __ngMocksUseRecipe: true };
  for (const [def, choice] of choices) {
    if (selected.has(def)) {
      continue;
    }
    if (choice === 'keep') {
      builder.keep(def, { dependency: true });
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
  for (const { def, entry, isImport, isMock, local, source } of active) {
    if (local?.owner && !activeImports.has(local.owner)) {
      continue;
    }
    const target = isNgModuleDefWithProviders(entry) ? { ngModule: source, providers: entry.providers } : source;
    if (isImport) {
      imports.push(target);
      // Reusing the temporary module keeps its resolved recipes in the original order.
      if (getGutsChoices(source)) {
        providerModules.push(entry);
        continue;
      }
    }
    const module = isNgDef(source, 'm');
    const options = { export: !module, exportAll: false, onRoot: true };
    if (isMock) {
      const config = { ...options, __ngMocksMock: def, __ngMocksUseRecipe: choices.size > 0 && module };
      // Injectable declarations interpret a second argument as a provider override.
      builder.mock(target as never, def.prototype.__ngMocksConfig.transform, config);
    } else {
      builder.keep(target, options);
    }
  }

  const built = builder.build();

  return {
    ...moduleDef,
    ...built,
    imports: orderImports([...built.imports!, ...providerModules], imports),
    providers: [...(moduleDef.providers ?? []), ...built.providers!],
  };
};
