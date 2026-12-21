import CoreDefStack from '../../common/core.def-stack';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import ngMocksUniverse from '../../common/ng-mocks-universe';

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
  return token;
};
