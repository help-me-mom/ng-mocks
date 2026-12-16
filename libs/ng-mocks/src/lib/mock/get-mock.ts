import CoreDefStack from '../common/core.def-stack';
import { extendClass, flatten } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyType } from '../common/core.types';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import ngMocksUniverse from '../common/ng-mocks-universe';

import checkGutsCache from './check-guts-cache';
import { hasChangedSelection, isDeclarationProvider } from './clone-providers';
import returnCachedMock from './return-cached-mock';

const hasContextualProvider = (def: AnyType<unknown>, references: Map<unknown, unknown>): boolean => {
  if (hasChangedSelection(ngMocksUniverse.cacheDeclarations.get(def), references)) {
    return true;
  }
  const meta = coreReflectDirectiveResolve(def);
  for (const provider of flatten([meta.providers, meta.viewProviders])) {
    if (isDeclarationProvider(def, resolveForwardRef(provider, references))) {
      return true;
    }
  }
  return false;
};

const resolve = (def: any, cacheFlag: string, base: any, decorator: any) => {
  const resolver: CoreDefStack<unknown, unknown> | undefined = ngMocksUniverse.config.get('mockNgDefResolver');
  // A module can select different class providers. Leave the earlier mock intact.
  if (
    ngMocksUniverse.flags.has(cacheFlag) &&
    ngMocksUniverse.cacheDeclarations.has(def) &&
    (!resolver?.afterImports || !hasContextualProvider(def, resolver.forwardRefs))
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

  return isMockNgDef(def, type) ? def : checkGutsCache(def, () => resolve(def, cacheFlag, base, decorator));
};
