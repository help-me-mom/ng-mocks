import CoreDefStack from '../common/core.def-stack';
import { extendClass } from '../common/core.helpers';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { withMockResolver } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';

import checkGutsCache from './check-guts-cache';
import { hasChangedSelection } from './clone-providers';
import returnCachedMock from './return-cached-mock';

const resolve = (def: any, cacheFlag: string, base: any, decorator: any) => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  // A module can select different class providers. Leave the earlier mock intact.
  if (
    ngMocksUniverse.flags.has(cacheFlag) &&
    ngMocksUniverse.cacheDeclarations.has(def) &&
    (!resolver.afterImports || !hasChangedSelection(def, ngMocksUniverse.cacheDeclarations.get(def)))
  ) {
    return returnCachedMock(def);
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

    // istanbul ignore else
    if (ngMocksUniverse.flags.has(cacheFlag)) {
      ngMocksUniverse.cacheDeclarations.set(def, mock);
    }

    return mock as any;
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

  return isMockNgDef(def, type)
    ? def
    : withMockResolver(() => checkGutsCache(def, () => resolve(def, cacheFlag, base, decorator)));
};
