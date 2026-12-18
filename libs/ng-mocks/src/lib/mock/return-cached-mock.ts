import { NG_MOCKS } from '../common/core.tokens';
import { Type } from '../common/core.types';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { getModuleResolutions } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

import { reuseGutsSelection } from './check-guts-cache';

const returnCachedMock = (declaration: unknown) => {
  try {
    const result = funcGetLastFixture()?.debugElement.injector.get(NG_MOCKS, null)?.get(declaration);
    if (result && isMockNgDef(result)) {
      return result;
    }
  } catch {
    // nothing to do.
  }

  return ngMocksUniverse.cacheDeclarations.get(declaration);
};

// Standalone components and modules both carry the dependencies selected for their imports.
export const reuseImports = (source: Type<unknown>, mock = returnCachedMock(source)) => {
  const resolutions = getModuleResolutions(ngMocksUniverse.cacheDeclarations, source, mock);
  if (resolutions) {
    ngMocksUniverse.config.get('mockNgDefResolver').merge(resolutions);
  }
  return mock;
};

export const reuseExplicitMock = (mock: Type<unknown>) =>
  reuseGutsSelection(mock, reuseImports(getSourceOfMock(mock), mock));

export default returnCachedMock;
