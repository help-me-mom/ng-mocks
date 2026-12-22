import CoreDefStack from '../../common/core.def-stack';
import { getDependencyFlag } from '../../common/core.helpers';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { getProviderScope } from './handle-provided-in-dependency';

// Angular returns null for an absent optional token. Mocked multi providers still need their array.
export const includeDependency = (token: unknown, flags: unknown[]): boolean => {
  for (const flag of flags) {
    if (getDependencyFlag(flag) === 'Optional') {
      const owner = getProviderScope(token);
      // Discovery can also visit modules whose parent was never imported.
      const registered =
        typeof owner === 'function' ? ngMocksUniverse.config.get('ngMocksProviderRecipes').owners.has(owner) : !!owner;
      return registered || ngMocksUniverse.config.get('ngMocksMulti').has(token);
    }
  }
  return true;
};

// Extracts dependency among flags of parameters.
export default (decorators?: any[]): any => {
  if (!decorators) {
    return;
  }

  let provide: any;
  for (const decorator of decorators) {
    if (decorator && typeof decorator === 'object' && 'token' in decorator) {
      provide = decorator.token;
    }
    if (provide === undefined && decorator && (typeof decorator !== 'object' || !decorator.ngMetadataName)) {
      provide = decorator;
    }
  }

  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  const token = resolveForwardRef(provide, resolver.forwardRefs);
  if (resolver.forwardRefs.has(provide)) {
    resolver.dependencyRefs.set(provide, token);
  }
  return includeDependency(token, decorators) ? token : undefined;
};
