import { Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';
import checkGutsCache, { rememberGutsWrapper, reuseGutsSelection } from '../mock/check-guts-cache';
import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { MockPipe } from '../mock-pipe/mock-pipe';
import { createResolveProvider } from '../mock-service/helper.resolve-provider';

import { resolveMockModule } from './mock-module';

const processDefMap: Array<[any, any]> = [
  ['c', MockComponent],
  ['d', MockDirective],
  ['p', MockPipe],
];

const processDef = (entry: ModuleEntry, resolutions: CoreDefStack<any, any>) => {
  const { value: def, wrapper } = entry;
  if (wrapper) {
    // The wrapper owns provider choices in addition to those of its module.
    return checkGutsCache(def, () => resolveMockModule(def, resolutions));
  }
  if (isNgDef(def, 'm')) {
    return resolveMockModule(def);
  }
  if (ngMocksUniverse.hasBuildDeclaration(def)) {
    return ngMocksUniverse.getBuildDeclaration(def);
  }
  // A kept module can import an existing standalone mock with its own module graph.
  if (ngMocksUniverse.flags.has('skipMock') && ngMocksUniverse.getResolution(def) !== 'mock' && !readMockOf(def)) {
    return def;
  }
  for (const [flag, func] of processDefMap) {
    if (isNgDef(def, flag)) {
      return func(def);
    }
  }
};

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
  (input: unknown) => {
    const entry = resolveModuleEntry(input);
    const { value: def, token: detectedDef } = entry;
    // Even a sibling's cached exclusion depends on the wrapper's current module.
    if (entry.wrapper) {
      rememberGutsWrapper(input, entry);
    }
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

    if (ngMocksUniverse.isExcludedDef(detectedDef)) {
      return createResolveExcluded(def, resolutions, change);
    }
    ngMocksUniverse.touches.add(detectedDef);

    const [mockDef, dependencies] = resolutions.capture(() => processDef(entry, resolutions));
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
  ngModule?: object,
): {
  resolve: (def: any) => any;
  resolveProvider: (def: Provider) => any;
} => {
  const resolve = createResolve(resolutions, change);
  const resolveProvider = createResolveProvider(resolutions, change, ngModule);

  return {
    resolve,
    resolveProvider,
  };
};
