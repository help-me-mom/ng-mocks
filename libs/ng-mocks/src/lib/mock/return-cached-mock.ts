import { NG_MOCKS } from '../common/core.tokens';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

export default (declaration: unknown) => {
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
