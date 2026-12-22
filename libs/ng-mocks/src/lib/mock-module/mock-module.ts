import { CommonModule } from '@angular/common';
import { ApplicationModule, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import CoreDefStack from '../common/core.def-stack';
import { extendClass, flatten } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import { AnyType, Type } from '../common/core.types';
import decorateMock from '../common/decorate.mock';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { isNgDef } from '../common/func.is-ng-def';
import { NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { getModuleProviders, ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { Mock } from '../common/mock';
import { cacheDeclaration } from '../common/ng-mocks-declaration-cache';
import { restoreModuleProviders, sameModuleLists } from '../common/ng-mocks-module-overrides';
import { appliedModuleOverrides } from '../common/ng-mocks-module-registration';
import { generatedEntries } from '../common/ng-mocks-module-registrations';
import { getModuleResolutionScope, getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import { getRetainedModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import checkGutsCache, { rememberKeptModule, reuseGutsSelection, usesFixture, wasKept } from '../mock/check-guts-cache';
import { rememberProviderList } from '../mock/clone-providers';
import returnCachedMock, { reuseExplicitMock, reuseImports } from '../mock/return-cached-mock';
import { trackDependencyList, trackValue } from '../mock-service/helper.track-values';

import { isReplacementOwner, removedReplacementOwner } from './get-replacement-module';
import markProviders from './mark-providers';
import mockNgDef from './mock-ng-def';
import { rememberReplacementTemplates } from './replacement-templates';
import { withDeclarationResolver } from './resolve-value-declaration';

const frameworkModules = new Set<unknown>([ApplicationModule, CommonModule, BrowserModule]);

const preProcessFlags = (ngModule: AnyType<unknown>) => {
  const skipMock = ngMocksUniverse.flags.has('skipMock');
  // A standalone component also resolves its imports as dependencies.
  const isRootModule =
    !ngMocksUniverse.flags.has('hasRootModule') && !ngMocksUniverse.config.has('mockNgDefConstruction');
  if (isRootModule) {
    ngMocksUniverse.flags.add('hasRootModule');
  }

  const resolution = ngMocksUniverse.getResolution(ngModule);
  // A direct lookup can refresh an import previously kept by a parent.
  const kept = resolution === 'keep' && (!isRootModule || wasKept(ngModule));
  if (frameworkModules.has(ngModule) || kept || (!isRootModule && resolution === 'replace')) {
    ngMocksUniverse.flags.add('skipMock');
  } else if (resolution === 'mock') {
    ngMocksUniverse.flags.delete('skipMock');
  }

  return { isRootModule, skipMock };
};

const postProcessFlags = ({ isRootModule, skipMock }: ReturnType<typeof preProcessFlags>): void => {
  if (skipMock) {
    ngMocksUniverse.flags.add('skipMock');
  } else {
    ngMocksUniverse.flags.delete('skipMock');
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
  const cached = ngMocksUniverse.flags.has('cacheModule') && returnCachedMock(ngModule);
  if (cached) {
    return reuseImports(ngModule, cached);
  }

  // Now we check if we need to keep the original module or to replace it with some other.
  // and there is no override in its resolution.
  if (isRootModule || ngMocksUniverse.config.get('ngMocksDepsResolution')?.get(ngModule) === 'mock') {
    return undefined;
  }
  if (ngMocksUniverse.hasBuildDeclaration(ngModule)) {
    const instance = ngMocksUniverse.getBuildDeclaration(ngModule);
    if (isNgDef(instance, 'm') && instance !== ngModule) {
      // Resolve an owner once with its selected declarations in place.
      return isReplacementOwner(instance) ? resolveMockModule(instance) : reuseImports(ngModule, instance);
    }
  }

  return undefined;
};

// Keep the injector scope when no declaration changes owners.
const getModuleOverride = (original: NgModule, resolved: NgModule): NgModule | undefined => {
  const override: NgModule = { providers: resolved.providers };
  let removed = false;
  for (const key of ['declarations', 'imports', 'exports'] as const) {
    const before = flatten<unknown>(original[key] ?? []);
    const after = flatten<unknown>(resolved[key] ?? []);
    let index = 0;
    for (const item of before) {
      const entry = resolveModuleEntry(item);
      if (key !== 'declarations' && before.length > after.length && ngMocksUniverse.isExcludedDef(entry.token)) {
        removed = true;
        if (key === 'imports') {
          override.imports = resolved.imports ?? [];
        } else {
          override.exports = resolved.exports ?? [];
        }
        continue;
      }
      const current = after[index];
      index += 1;
      if (item === current || entry.value === current) {
        continue;
      }
      // Changing a wrapper's providers keeps its module in the same scope.
      if (key !== 'imports' || !entry.wrapper || !current || entry.token !== resolveModuleEntry(current).token) {
        return undefined;
      }
      override.imports = resolved.imports;
    }
    if (index !== after.length) {
      return undefined;
    }
  }
  return removed && removedReplacementOwner(original, resolved) ? undefined : override;
};

const detectMockModule = (ngModule: Type<any>, mockModule?: Type<any>, previous?: Type<unknown>): Type<any> => {
  if (mockModule) {
    return mockModule;
  }

  const keep = ngMocksUniverse.flags.has('skipMock');
  const policy = keep && ngMocksUniverse.config.get(ngModule)?.__ngMocksKeepModule;
  const canOverride = keep && (policy || ngMocksUniverse.config.has('ngMocksModuleDefinitions'));
  const metadata = coreReflectModuleResolve(ngModule);
  const retained = keep ? getRetainedModule(ngModule, metadata) : undefined;
  // Resolve the active scope against the selected mocks before restoring additional providers.
  const original = retained ? (policy ? retained.original : retained.active) : metadata;
  const [changed, ngModuleDef, resolutions] = mockNgDef(original, ngModule);
  // Angular still checks declarations on the original imports after a TestBed removal.
  const removedOwner = retained && removedReplacementOwner(metadata, retained.active);
  let selected = ngModule;
  const override =
    (changed || retained?.restore) &&
    canOverride &&
    !removedOwner &&
    // TestBed must still be able to override a parent after a child import changes.
    (getModuleOverride(original, ngModuleDef) ?? (policy && (policy === true || retained) && ngModuleDef));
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
    if (retained) {
      appliedModuleOverrides.set(override, retained.queue.length);
    }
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
    } else if (changed || removedOwner) {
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
  rememberReplacementTemplates(selected, ngModule);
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

export const wrapModule = (entry: ModuleEntry, mockModule: Type<unknown>, providers: NgModule['providers']) => {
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
      cacheDeclaration(ngModule, mockModule, usesFixture(mockModule));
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
  return withDeclarationResolver(def, () => resolveMockModule(def));
}
