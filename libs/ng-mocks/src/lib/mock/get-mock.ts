import CoreDefStack from '../common/core.def-stack';
import { extendClass } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { Type } from '../common/core.types';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { withMockResolver } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import checkGutsCache, { sameRegistrations } from './check-guts-cache';
import { hasChangedSelection } from './clone-providers';
import { reuseExplicitMock, reuseImports } from './return-cached-mock';

const resolve = (def: any, cacheFlag: string, base: any, decorator: any, previous?: Type<unknown>) => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  // A module can select different class providers. Leave the earlier mock intact.
  if (
    ngMocksUniverse.flags.has(cacheFlag) &&
    ngMocksUniverse.cacheDeclarations.has(def) &&
    (!resolver.afterImports || !hasChangedSelection(def, ngMocksUniverse.cacheDeclarations.get(def)))
  ) {
    return reuseImports(def);
  }

  const hasNgMocksDepsResolution = ngMocksUniverse.config.has('ngMocksDepsResolution');
  if (!hasNgMocksDepsResolution) {
    ngMocksUniverse.config.set('ngMocksDepsResolution', new Map());
  }

  const mock = extendClass(base);
  const hasMockNgDefConstruction = ngMocksUniverse.config.has('mockNgDefConstruction');
  if (!hasMockNgDefConstruction) {
    ngMocksUniverse.config.set('mockNgDefConstruction', new Set());
  }
  // Keep the active construction path separate from completed mock caches.
  ngMocksUniverse.config.get('mockNgDefConstruction').add(def);

  try {
    decorator(def, mock);

    // TestBed can update a kept standalone import without changing its class.
    const reuse =
      previous &&
      !hasChangedSelection(def, previous) &&
      sameRegistrations(coreReflectDirectiveResolve(previous).imports, coreReflectDirectiveResolve(mock).imports) &&
      sameRegistrations(resolveHostDirectives(previous), resolveHostDirectives(mock));
    const selected = reuse ? previous : mock;

    // istanbul ignore else
    if (ngMocksUniverse.flags.has(cacheFlag)) {
      ngMocksUniverse.cacheDeclarations.set(def, selected);
    }

    return selected;
  } finally {
    ngMocksUniverse.config.get('mockNgDefConstruction').delete(def);
    if (!hasMockNgDefConstruction) {
      ngMocksUniverse.config.delete('mockNgDefConstruction');
    }

    if (!hasNgMocksDepsResolution) {
      ngMocksUniverse.config.delete('ngMocksDepsResolution');
    }
  }
};

export default (def: any, type: any, func: string, cacheFlag: string, base: any, decorator: any) => {
  funcImportExists(def, func);

  return withMockResolver(() =>
    isMockNgDef(def, type)
      ? reuseExplicitMock(def)
      : checkGutsCache<Type<unknown>>(def, previous => resolve(def, cacheFlag, base, decorator, previous)),
  );
};
