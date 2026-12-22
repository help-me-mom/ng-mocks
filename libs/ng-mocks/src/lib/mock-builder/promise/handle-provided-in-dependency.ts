import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { AnyDeclaration } from '../../common/core.types';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import ngMocksUniverse from '../../common/ng-mocks-universe';

export const getProviderScope = (token: unknown) =>
  resolveForwardRef(coreReflectProvidedIn(token), ngMocksUniverse.config.get('mockNgDefResolver')?.forwardRefs);

export default (provide: AnyDeclaration<unknown>): void => {
  if (ngMocksUniverse.touches.has(provide)) {
    return;
  }

  const providedIn = getProviderScope(provide);
  if (!providedIn) {
    return;
  }

  if (ngMocksUniverse.config.get('ngMocksDepsSkip').has(providedIn)) {
    ngMocksUniverse.config.get('ngMocksDepsSkip').add(provide);
  }
};
