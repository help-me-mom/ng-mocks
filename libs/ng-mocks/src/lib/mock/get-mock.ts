import { extendClass, flatten } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyType } from '../common/core.types';
import { getNgType } from '../common/func.get-ng-type';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import ngMocksUniverse from '../common/ng-mocks-universe';

import returnCachedMock from './return-cached-mock';

const hasDeclarationProvider = (def: AnyType<unknown>): boolean => {
  const meta = coreReflectDirectiveResolve(def);
  return flatten([meta.providers, meta.viewProviders]).some(provider => {
    const type = typeof provider === 'function' && provider !== def && getNgType(provider);
    return type && type !== 'Injectable';
  });
};

export default (def: any, type: any, func: string, cacheFlag: string, base: any, decorator: any) => {
  funcImportExists(def, func);

  if (isMockNgDef(def, type)) {
    return def;
  }

  // A module can select different class providers. Leave the earlier mock intact.
  if (
    ngMocksUniverse.flags.has(cacheFlag) &&
    ngMocksUniverse.cacheDeclarations.has(def) &&
    (!ngMocksUniverse.config.get('mockNgDefResolver')?.afterImports || !hasDeclarationProvider(def))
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
