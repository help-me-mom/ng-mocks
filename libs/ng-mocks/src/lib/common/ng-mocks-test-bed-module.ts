import { TestModuleMetadata } from '@angular/core/testing';

import { getGutsChoices } from '../mock/check-guts-cache';
import { MockBuilder, mockBuilderProvider } from '../mock-builder/mock-builder';

import { flatten } from './core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS } from './core.tokens';
import { AnyDeclaration, AnyType } from './core.types';
import { funcExtractDeps } from './func.extract-deps';
import funcExtractForwardRef from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';
import { isStandalone } from './func.is-standalone';
import orderImports from './func.order-imports';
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
      // MockBuilder already keeps one bare import. Each wrapper or temporary
      // provider module still contributes its own providers in order.
      previous = isImport && typeof entry === 'function' && def === entry && !getGutsChoices(entry) ? entry : undefined;
      entries.push({ def, entry, isImport, isMock: !!mockOf, source: mockOf || def });
    }
  }

  return entries;
};

type Entry = ReturnType<typeof collectEntries>[number];

// A copied imports array can combine wrappers from separate ngMocks.guts calls.
// Apply each request once, even if it supplied several wrappers.
const collectGutsChoices = (moduleDef: TestModuleMetadata, entries: Entry[]) => {
  type Resolutions = Map<AnyDeclaration<unknown>, string | undefined>;
  const requests = new Map<Resolutions, Set<Resolutions>>();
  for (const { entry } of entries) {
    const local = getGutsChoices(entry);
    if (!local) {
      continue;
    }
    const request = local.request ?? local;
    const group = requests.get(request) ?? new Set([request]);
    group.add(local);
    requests.set(request, group);
  }
  // The original array can still carry choices after all its wrappers were superseded.
  const siblings = getGutsChoices(moduleDef.imports);
  const choices: Resolutions = new Map(siblings && !requests.has(siblings) ? siblings : undefined);
  for (const group of requests.values()) {
    for (const local of group) {
      for (const [def, choice] of local) {
        choices.set(def, choice);
      }
    }
  }
  return choices;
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

const keepRealDependencies = (selected: Selections) => {
  const builder = MockBuilder(NG_MOCKS_ROOT_PROVIDERS);
  const dependencies = new Set<AnyType<any>>();
  const visited = new Set<AnyType<any>>();
  const shouldTraverse = (dependency: AnyDeclaration<any>): boolean => {
    const resolution = ngMocksUniverse.getResolution(dependency);

    // A mock stops this path. A shared dependency can still be kept through
    // another real declaration.
    return !selected.get(dependency)?.isMock && (!resolution || resolution === 'keep');
  };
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

  return builder;
};

// Rebuild only mixed TestBed metadata. Let Angular validate invalid placements
// before MockBuilder infers where each declaration belongs.
export default (moduleDef: TestModuleMetadata): TestModuleMetadata | undefined => {
  if (!moduleDef || typeof moduleDef !== 'object' || (moduleDef.providers ?? []).indexOf(mockBuilderProvider) !== -1) {
    return moduleDef;
  }
  const entries = collectEntries(moduleDef);
  const mixed = entries.some(entry => entry.isMock !== entries[0].isMock);
  if (!mixed) {
    return moduleDef;
  }
  if (entries.some(invalidPlacement)) {
    return undefined;
  }

  const selected = selectEntries(entries);
  const builder = keepRealDependencies(selected);
  // Keep the provider choices of ngMocks.guts when resolving a mixed TestBed again.
  const active = entries.filter(({ source }, index) => index >= selected.get(source)!.start);
  const choices = collectGutsChoices(moduleDef, active);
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
  for (const { def, entry, isImport, isMock, source } of active) {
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
