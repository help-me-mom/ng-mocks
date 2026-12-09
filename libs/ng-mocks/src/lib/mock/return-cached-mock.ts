import { NG_MOCKS } from '../common/core.tokens';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

export const getCachedMockEntry = (declaration: unknown): [any, Map<unknown, unknown>] => {
  try {
    const mocks = funcGetLastFixture()?.debugElement.injector.get(NG_MOCKS, null);
    if (mocks) {
      const result = mocks.get(declaration);
      if (result && isMockNgDef(result)) {
        return [result, mocks];
      }
    }
  } catch {
    // nothing to do.
  }

  const declarations = ngMocksUniverse.cacheDeclarations;
  return [declarations.get(declaration), declarations];
};

export default (declaration: unknown) => getCachedMockEntry(declaration)[0];
