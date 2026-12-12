import coreConfig from './core.config';
import { isNgInjectionToken } from './func.is-ng-injection-token';

export const isNeverMockProvider = (provide: unknown): boolean =>
  typeof provide === 'function'
    ? coreConfig.neverMockProvidedFunction.indexOf(provide.name) !== -1
    : isNgInjectionToken(provide) && coreConfig.neverMockToken.indexOf(provide.toString()) !== -1;
