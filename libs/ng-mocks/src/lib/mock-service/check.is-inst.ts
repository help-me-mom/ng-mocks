import { isNgInjectionToken } from '../common/func.is-ng-injection-token';

export default (value: unknown): boolean =>
  value !== null &&
  typeof value === 'object' &&
  !isNgInjectionToken(value) &&
  typeof Object.getPrototypeOf(value) === 'object';
