import { DOCUMENT } from '@angular/common';

import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { isNeverMockProvider } from '../../common/func.is-never-mock-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';

const skipSystem = (provide: any): boolean => {
  if (!provide || provide === DOCUMENT || ngMocksUniverse.touches.has(provide)) {
    return true;
  }
  const resolution = ngMocksUniverse.getResolution(provide);
  return resolution === 'keep' || resolution === 'exclude' || (resolution !== 'mock' && isNeverMockProvider(provide));
};

// Checks if we should avoid mocking of the provider.
export default (provide: any): boolean => {
  if (skipSystem(provide)) {
    return true;
  }

  // Empty providedIn or things for a platform have to be skipped.
  const providedIn = coreReflectProvidedIn(provide);
  const skip = !providedIn || providedIn === 'platform';
  if (typeof provide === 'function' && skip) {
    return true;
  }

  return false;
};
