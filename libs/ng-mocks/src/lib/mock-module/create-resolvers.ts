import { Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import funcGetType from '../common/func.get-type';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgModuleDefWithProviders } from '../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../common/ng-mocks-universe';
import checkGutsCache, { reuseGutsSelection } from '../mock/check-guts-cache';
import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { MockPipe } from '../mock-pipe/mock-pipe';
import helperMockService from '../mock-service/helper.mock-service';

import { resolveMockModule } from './mock-module';

const processDefMap: Array<[any, any]> = [
  ['c', MockComponent],
  ['d', MockDirective],
  ['p', MockPipe],
];

const processDef = (def: any, resolutions: CoreDefStack<any, any>) => {
  if (isNgModuleDefWithProviders(def)) {
    // The wrapper owns provider choices in addition to those of its module.
    return checkGutsCache(def, () => resolveMockModule(def, resolutions));
  }
  if (isNgDef(def, 'm')) {
    return resolveMockModule(def);
  }
  if (ngMocksUniverse.hasBuildDeclaration(def)) {
    return ngMocksUniverse.getBuildDeclaration(def);
  }
  if (ngMocksUniverse.flags.has('skipMock') && ngMocksUniverse.getResolution(def) !== 'mock') {
    return def;
  }
  for (const [flag, func] of processDefMap) {
    if (isNgDef(def, flag)) {
      return func(def);
    }
  }
};

// resolveProvider is a special case because of the def structure.
const createResolveProvider =
  (resolutions: CoreDefStack<any, any>, change: () => void): ((def: Provider) => any) =>
  (def: Provider) =>
    helperMockService.resolveProvider(def, resolutions, change);

const createResolveExisting = (
  def: any,
  resolutions: CoreDefStack<any, any>,
  change: (flag?: boolean) => void,
): any => {
  const mockDef = reuseGutsSelection(def, resolutions.get(def));
  if (def !== mockDef) {
    change();
  }

  return mockDef;
};

const createResolveExcluded = (
  def: any,
  resolutions: CoreDefStack<any, any>,
  change: (flag?: boolean) => void,
): void => {
  resolutions.set(def, undefined);

  change();
};

const createResolve =
  (resolutions: CoreDefStack<any, any>, change: (flag?: boolean) => void): ((def: any) => any) =>
  (entry: any) => {
    const def = funcExtractForwardRef(entry);
    if (resolutions.has(def)) {
      return createResolveExisting(def, resolutions, change);
    }
    if (ngMocksUniverse.config.get('mockNgDefConstruction')?.has(def)) {
      // Mock templates do not need an import which points back into their current
      // construction path. Do not cache the omission: the outer resolver will
      // publish the completed mock after its decorator returns.
      change();

      return undefined;
    }

    const detectedDef = funcGetType(def);
    if (ngMocksUniverse.isExcludedDef(detectedDef)) {
      return createResolveExcluded(def, resolutions, change);
    }
    ngMocksUniverse.touches.add(detectedDef);

    const [mockDef, dependencies] = resolutions.capture(() => processDef(def, resolutions));
    if (ngMocksUniverse.flags.has('skipMock')) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(mockDef);
    }
    resolutions.set(def, mockDef, dependencies);
    change(mockDef !== def);

    return mockDef;
  };

export default (
  change: () => void,
  resolutions: CoreDefStack<any, any>,
): {
  resolve: (def: any) => any;
  resolveProvider: (def: Provider) => any;
} => {
  const resolve = createResolve(resolutions, change);
  const resolveProvider = createResolveProvider(resolutions, change);

  return {
    resolve,
    resolveProvider,
  };
};
