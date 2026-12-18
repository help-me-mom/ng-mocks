import { NgModule } from '@angular/core';

import coreConfig from '../common/core.config';
import CoreDefStack from '../common/core.def-stack';
import { extendClass, flatten } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import { AnyType, Type } from '../common/core.types';
import decorateMock from '../common/decorate.mock';
import funcGetName from '../common/func.get-name';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { isNgDef } from '../common/func.is-ng-def';
import { NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import {
  getModuleProviders,
  ModuleEntry,
  resolveModuleEntry,
  withMockResolver,
} from '../common/func.resolve-module-entry';
import { Mock } from '../common/mock';
import { restoreModuleProviders, sameModuleLists } from '../common/ng-mocks-module-overrides';
import { appliedModuleOverrides } from '../common/ng-mocks-module-registration';
import { getModuleResolutionScope, getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import { getRetainedModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import checkGutsCache, {
  generatedEntries,
  rememberKeptModule,
  reuseGutsSelection,
  wasKept,
} from '../mock/check-guts-cache';
import { rememberProviderList } from '../mock/clone-providers';
import { reuseExplicitMock, reuseImports } from '../mock/return-cached-mock';
import { trackDependencyList, trackValue } from '../mock-service/helper.replace-with-mocks';

import markProviders from './mark-providers';
import mockNgDef from './mock-ng-def';

const flagMock = (resolution?: string): boolean => resolution === 'mock' && ngMocksUniverse.flags.has('skipMock');

const flagKeep = (resolution?: string): boolean => resolution === 'keep' && !ngMocksUniverse.flags.has('skipMock');

const flagReplace = (resolution?: string): boolean =>
  resolution === 'replace' && !ngMocksUniverse.flags.has('skipMock');

const flagNever = (ngModule?: any): boolean =>
  coreConfig.neverMockModule.indexOf(funcGetName(ngModule)) !== -1 && !ngMocksUniverse.flags.has('skipMock');

const preProcessFlags = (ngModule: AnyType<any>): { isRootModule: boolean; toggleSkipMockFlag: boolean } => {
  let toggleSkipMockFlag = false;
  let isRootModule = true;

  // A standalone component also resolves its imports as dependencies.
  if (ngMocksUniverse.flags.has('hasRootModule') || ngMocksUniverse.config.has('mockNgDefConstruction')) {
    isRootModule = false;
  } else {
    ngMocksUniverse.flags.add('hasRootModule');
  }

  const resolution = ngMocksUniverse.getResolution(ngModule);
  if (flagMock(resolution)) {
    toggleSkipMockFlag = true;
    ngMocksUniverse.flags.delete('skipMock');
  }
  if (flagNever(ngModule)) {
    toggleSkipMockFlag = true;
    ngMocksUniverse.flags.add('skipMock');
  }
  // A direct lookup can refresh an import previously kept by a parent.
  const kept = flagKeep(resolution) && (!isRootModule || wasKept(ngModule));
  if (kept || (!isRootModule && flagReplace(resolution))) {
    toggleSkipMockFlag = true;
    ngMocksUniverse.flags.add('skipMock');
  }

  return {
    isRootModule,
    toggleSkipMockFlag,
  };
};

const postProcessFlags = ({
  isRootModule,
  toggleSkipMockFlag,
}: {
  isRootModule: boolean;
  toggleSkipMockFlag: boolean;
}): void => {
  if (toggleSkipMockFlag && ngMocksUniverse.flags.has('skipMock')) {
    ngMocksUniverse.flags.delete('skipMock');
  } else if (toggleSkipMockFlag && !ngMocksUniverse.flags.has('skipMock')) {
    ngMocksUniverse.flags.add('skipMock');
  }
  if (isRootModule) {
    ngMocksUniverse.flags.delete('hasRootModule');
  }
};

const getExistingMockModule = (ngModule: Type<any>, isRootModule: boolean): Type<any> | undefined => {
  const selected = ngMocksUniverse.config.get(ngModule)?.__ngMocksMock;
  if (selected) {
    return selected;
  }

  // Every module should be replaced with its mock copy only once to avoid errors like:
  // Failed: Type ...Component is part of the declarations of 2 modules: ...Module and ...Module...
  if (ngMocksUniverse.flags.has('cacheModule') && ngMocksUniverse.cacheDeclarations.has(ngModule)) {
    return reuseImports(ngModule);
  }

  // Now we check if we need to keep the original module or to replace it with some other.
  // and there is no override in its resolution.
  if (isRootModule || ngMocksUniverse.config.get('ngMocksDepsResolution')?.get(ngModule) === 'mock') {
    return undefined;
  }
  if (ngMocksUniverse.hasBuildDeclaration(ngModule)) {
    const instance = ngMocksUniverse.getBuildDeclaration(ngModule);
    if (isNgDef(instance, 'm') && instance !== ngModule) {
      return reuseImports(ngModule, instance);
    }
  }

  return undefined;
};

// A provider override can keep the original module if Angular still sees the same declarations and imports.
const getProviderOverride = (original: NgModule, resolved: NgModule): NgModule | undefined => {
  const override: NgModule = { providers: resolved.providers };
  for (const key of ['declarations', 'imports', 'exports'] as const) {
    const before = flatten<unknown>(original[key] ?? []);
    const after = flatten<unknown>(resolved[key] ?? []);
    if (before.length !== after.length) {
      return undefined;
    }
    for (let index = 0; index < before.length; index += 1) {
      const entry = resolveModuleEntry(before[index]);
      if (before[index] === after[index] || entry.value === after[index]) {
        continue;
      }
      // Changing a wrapper's providers keeps its module in the same scope.
      if (key !== 'imports' || !entry.wrapper || entry.token !== resolveModuleEntry(after[index]).token) {
        return undefined;
      }
      override.imports = resolved.imports;
    }
  }
  return override;
};

const detectMockModule = (ngModule: Type<any>, mockModule?: Type<any>, previous?: Type<unknown>): Type<any> => {
  if (mockModule) {
    return mockModule;
  }

  const keep = ngMocksUniverse.flags.has('skipMock');
  const policy = keep && ngMocksUniverse.config.get(ngModule)?.__ngMocksKeepModule;
  const metadata = coreReflectModuleResolve(ngModule);
  const retained = keep ? getRetainedModule(ngModule, metadata) : undefined;
  // Resolve the active scope against the selected mocks before restoring additional providers.
  const original = retained ? (policy ? retained.original : retained.active) : metadata;
  const [changed, ngModuleDef, resolutions] = mockNgDef(original, ngModule);
  let selected = ngModule;
  const override =
    (changed || retained?.restore) &&
    policy &&
    // TestBed must still be able to override a parent after a child import changes.
    (getProviderOverride(original, ngModuleDef) ?? ((policy === true || retained) && ngModuleDef));
  if (retained && policy) {
    markProviders(retained.addedProviders);
    restoreModuleProviders(ngModuleDef, retained.addedProviders, override || undefined);
    if (override && retained.restoreImports) {
      // The previous configuration can have rewritten a wrapper in the removed group.
      override.imports = ngModuleDef.imports ?? [];
    }
  }
  if (override) {
    // Module-scoped services and later TestBed overrides require the original import.
    ngMocksUniverse.configInstance.set(ngModule, {
      ...ngMocksUniverse.configInstance.get(ngModule),
      __ngMocksOverride: override,
    });
  } else {
    // Removing the last excluded provider can leave the original and the subclass
    // with identical registrations. Reuse the subclass to avoid duplicate multi providers.
    const pending = previous && retained?.queue.slice(appliedModuleOverrides.get(previous) ?? 0);
    if (previous && previous !== ngModule && sameModuleLists(previous, ngModuleDef, pending)) {
      selected = previous;
    } else if (changed) {
      selected = extendClass(keep ? ngModule : Mock);
      NgModule(ngModuleDef)(selected);
      decorateMock(selected, ngModule);
      if (retained) {
        appliedModuleOverrides.set(selected, retained.queue.length);
      }
    }
    if (selected !== ngModule) {
      getModuleResolutionStore().generated.set(selected, resolutions);
    }
  }
  if (keep) {
    rememberKeptModule(ngModule, selected);
  }
  if (selected === ngModule && ngMocksUniverse.flags.has('cacheModule')) {
    getModuleResolutionScope(ngMocksUniverse.cacheDeclarations).set(ngModule, resolutions);
  }

  // A replacement may import the original class alongside the generated one.
  ngMocksUniverse.config.get('ngMocksModuleDefinitions')?.set(selected, {
    definition: ngModuleDef,
    kept: keep ? ngModule : undefined,
  });
  return selected;
};

const wrapModule = (entry: ModuleEntry, mockModule: Type<unknown>, providers: NgModule['providers']) => {
  const wrapperEntries = rememberProviderList(entry.wrapper);
  const resolved =
    providers && mockNgDef({ providers, wrapperEntries, skipExports: true }, entry.token as Type<unknown>);
  const selected = resolved?.[0] ? resolved[1].providers : providers;
  const wrapper =
    mockModule === entry.module && selected === providers
      ? entry.wrapper
      : { ngModule: mockModule, ...(selected ? { providers: selected } : {}) };
  if (wrapperEntries && wrapper && wrapper !== entry.wrapper) {
    generatedEntries.set(wrapper, { ...entry, module: mockModule, providers: resolved?.[1].providers });
  }
  // Keep the resolved list even when the wrapper retains its original forward references.
  ngMocksUniverse.config.get('ngMocksModuleDefinitions')?.set(wrapper, { definition: resolved?.[1] ?? {} });
  return wrapper;
};

const resolveModuleClass = (
  ngModule: Type<any>,
  isRootModule: boolean,
  wrapperResolver?: CoreDefStack<any, any>,
): Type<any> | undefined => {
  // An explicitly supplied mock already owns its original dependency choices.
  const resolve = () =>
    isMockNgDef(ngModule, 'm')
      ? reuseExplicitMock(ngModule)
      : checkGutsCache<Type<unknown>>(ngModule, previous =>
          detectMockModule(ngModule, getExistingMockModule(ngModule, isRootModule), previous),
        );
  if (!wrapperResolver) {
    return resolve();
  }
  if (wrapperResolver.has(ngModule)) {
    return reuseGutsSelection(ngModule, wrapperResolver.get(ngModule));
  }

  // The bare import owns these dependencies. Each wrapper supplies its own providers below.
  const [mockModule, dependencies] = wrapperResolver.capture(resolve);
  wrapperResolver.set(ngModule, mockModule, dependencies);

  return mockModule;
};

export const resolveMockModule = (input: unknown, wrapperResolver?: CoreDefStack<any, any>): any => {
  const entry = resolveModuleEntry(input);
  funcImportExists(entry.value, 'MockModule');
  const ngModule = entry.token as Type<unknown>;
  const flags = preProcessFlags(ngModule);
  try {
    const mockModule = resolveModuleClass(ngModule, flags.isRootModule, wrapperResolver);
    // A cached sibling can exclude the module. Leave its wrapper providers unread.
    if (!mockModule) {
      return undefined;
    }
    const providers = getModuleProviders(entry);
    // istanbul ignore else
    if (ngMocksUniverse.flags.has('cacheModule')) {
      ngMocksUniverse.cacheDeclarations.set(ngModule, mockModule);
    }
    if (ngMocksUniverse.flags.has('skipMock')) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(mockModule);
    }
    if (entry.wrapper) {
      trackValue(entry.wrapper, ['ngModule', 'providers']);
      if (providers) {
        trackDependencyList(providers);
      }
      return wrapModule(entry, mockModule, providers);
    }
    return mockModule;
  } finally {
    postProcessFlags(flags);
  }
};

/**
 * MockModule creates a mock module class out of an arbitrary module.
 * All declarations, imports, exports and providers will be mocked too.
 *
 * @see https://ng-mocks.sudo.eu/api/MockModule
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   imports: [
 *     MockModule(SharedModule),
 *   ],
 * });
 * ```
 */
export function MockModule<T>(ngModule: Type<T>): Type<T>;

/**
 * MockModule creates a mock module class with mock provides out of an arbitrary module with providers.
 * All declarations, imports, exports and providers will be mocked too.
 *
 * @see https://ng-mocks.sudo.eu/api/MockModule
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   imports: [
 *     MockModule(StoreModule.forRoot()),
 *   ],
 * });
 * ```
 */
export function MockModule<T>(ngModule: NgModuleWithProviders<T>): NgModuleWithProviders<T>;

export function MockModule(def: any): any {
  return withMockResolver(() => resolveMockModule(def));
}
