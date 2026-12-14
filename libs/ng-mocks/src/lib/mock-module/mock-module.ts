import { NgModule } from '@angular/core';

import coreConfig from '../common/core.config';
import CoreDefStack from '../common/core.def-stack';
import { extendClass } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import { AnyType, Type } from '../common/core.types';
import decorateMock from '../common/decorate.mock';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import funcGetName from '../common/func.get-name';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import funcGetType from '../common/func.get-type';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgModuleDefWithProviders, NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { Mock } from '../common/mock';
import {
  getModuleResolutions,
  getModuleResolutionScope,
  getModuleResolutionStore,
} from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';
import checkGutsCache, { reuseGutsSelection } from '../mock/check-guts-cache';
import returnCachedMock from '../mock/return-cached-mock';
import { trackDependencyList, trackValue } from '../mock-service/helper.replace-with-mocks';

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
  if (!isRootModule && (flagKeep(resolution) || flagReplace(resolution))) {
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

const reuseModule = (source: Type<unknown>, selected?: Type<unknown>): Type<any> => {
  // A fixture can select the class, but its temporary overrides expire on reset.
  const mock = selected ?? returnCachedMock(source);
  const resolutions = getModuleResolutions(ngMocksUniverse.cacheDeclarations, source, mock);
  if (resolutions) {
    ngMocksUniverse.config.get('mockNgDefResolver')?.merge(resolutions);
  }

  return mock;
};

const getExistingMockModule = (ngModule: Type<any>, isRootModule: boolean): Type<any> | undefined => {
  const selected = ngMocksUniverse.config.get(ngModule)?.__ngMocksMock;
  if (selected) {
    return selected;
  }

  // Every module should be replaced with its mock copy only once to avoid errors like:
  // Failed: Type ...Component is part of the declarations of 2 modules: ...Module and ...Module...
  if (ngMocksUniverse.flags.has('cacheModule') && ngMocksUniverse.cacheDeclarations.has(ngModule)) {
    return reuseModule(ngModule);
  }

  // Now we check if we need to keep the original module or to replace it with some other.
  // and there is no override in its resolution.
  if (isRootModule || ngMocksUniverse.config.get('ngMocksDepsResolution')?.get(ngModule) === 'mock') {
    return undefined;
  }
  if (ngMocksUniverse.hasBuildDeclaration(ngModule)) {
    const instance = ngMocksUniverse.getBuildDeclaration(ngModule);
    if (isNgDef(instance, 'm') && instance !== ngModule) {
      return reuseModule(ngModule, instance);
    }
  }

  return undefined;
};

const detectMockModule = (ngModule: Type<any>, mockModule?: Type<any>): Type<any> => {
  if (mockModule) {
    return mockModule;
  }

  const [changed, ngModuleDef, resolutions] = mockNgDef(coreReflectModuleResolve(ngModule), ngModule);
  if (changed) {
    const parent = ngMocksUniverse.flags.has('skipMock') ? ngModule : Mock;
    const mock = extendClass(parent);

    // the last thing is to apply decorators.
    NgModule(ngModuleDef)(mock);
    decorateMock(mock, ngModule);
    getModuleResolutionStore().generated.set(mock, resolutions);

    return mock;
  }

  if (ngMocksUniverse.flags.has('cacheModule')) {
    getModuleResolutionScope(ngMocksUniverse.cacheDeclarations).set(ngModule, resolutions);
  }

  return ngModule;
};

const getMockProviders = (ngModule: Type<unknown>, ngModuleProviders: NgModule['providers']): NgModule['providers'] => {
  if (ngModuleProviders) {
    const [changed, ngModuleDef] = mockNgDef({ providers: ngModuleProviders, skipExports: true }, ngModule);

    return changed ? ngModuleDef.providers : ngModuleProviders;
  }

  return undefined;
};

const generateReturn = (module: any, mockModule: AnyType<any>, mockModuleProviders: NgModule['providers']): any => {
  if (!isNgModuleDefWithProviders(module)) {
    return mockModule;
  }
  return mockModule === module.ngModule && mockModuleProviders === module.providers
    ? module
    : { ngModule: mockModule, ...(mockModuleProviders ? { providers: mockModuleProviders } : {}) };
};

const resolveModuleClass = (
  ngModule: Type<any>,
  isRootModule: boolean,
  wrapperResolver?: CoreDefStack<any, any>,
): Type<any> | undefined => {
  // An explicitly supplied mock already owns its original dependency choices.
  const resolve = () =>
    isMockNgDef(ngModule, 'm')
      ? reuseModule(getSourceOfMock(ngModule), ngModule)
      : checkGutsCache(ngModule, () => detectMockModule(ngModule, getExistingMockModule(ngModule, isRootModule)));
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

export const resolveMockModule = (input: any, wrapperResolver?: CoreDefStack<any, any>): any => {
  const def = funcExtractForwardRef(input);
  funcImportExists(def, 'MockModule');

  const ngModule = funcGetType(def);
  const wrapper = isNgModuleDefWithProviders(def);
  const ngModuleProviders = wrapper ? def.providers : undefined;
  const flags = preProcessFlags(ngModule);
  // A top-level ModuleWithProviders must share the module's selections with its providers.
  const ownResolver = ngModuleProviders && !ngMocksUniverse.config.has('mockNgDefResolver');
  if (ownResolver) {
    ngMocksUniverse.config.set('mockNgDefResolver', new CoreDefStack());
  }
  try {
    const mockModule = resolveModuleClass(ngModule, flags.isRootModule, wrapperResolver);
    if (!mockModule) {
      return undefined;
    }
    // istanbul ignore else
    if (ngMocksUniverse.flags.has('cacheModule')) {
      ngMocksUniverse.cacheDeclarations.set(ngModule, mockModule);
    }
    if (ngMocksUniverse.flags.has('skipMock')) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(mockModule);
    }
    if (wrapper) {
      trackValue(def, ['ngModule', 'providers']);
      if (ngModuleProviders) {
        trackDependencyList(ngModuleProviders);
      }
    }
    const mockModuleProviders = getMockProviders(ngModule, ngModuleProviders);

    return generateReturn(def, mockModule, mockModuleProviders);
  } finally {
    if (ownResolver) {
      ngMocksUniverse.config.delete('mockNgDefResolver');
    }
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
  return resolveMockModule(def);
}
