import { NG_MOCKS_ROOT_PROVIDERS } from '../../common/core.tokens';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { getProviderScope } from './handle-provided-in-dependency';
import skipDep from './skip-dep';
import { BuilderData } from './types';

export default (parameters: Set<any>, mockDef: BuilderData['mockDef'], def: any): void => {
  if (skipDep(def)) {
    return;
  }
  // A kept module owns its scoped providers even when the test mocks all roots.
  const kept = ngMocksUniverse.config.get('ngMocksDepsSkip');
  if (!kept.has(def) || (mockDef.has(NG_MOCKS_ROOT_PROVIDERS) && !kept.has(getProviderScope(def)))) {
    parameters.add(def);
  }
};
