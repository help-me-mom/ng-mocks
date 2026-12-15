import { InjectionToken } from '@angular/core';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

/**
 * Checks whether a variable is an Angular token.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isNgInjectionToken
 *
 * ```ts
 * isNgInjectionToken(APP_ID); // returns true
 * isNgInjectionToken(arbitraryVariable); // returns false
 * ```
 */
export const isNgInjectionToken = (token: any): token is InjectionToken<any> =>
  !!token &&
  typeof token === 'object' &&
  helperExtractPropertyDescriptor(token, 'ngMetadataName')?.value === 'InjectionToken';

// Neither kind of token can act as a class provider on its own.
export const isStringOrInjectionToken = (token: unknown): token is string | InjectionToken<unknown> =>
  typeof token === 'string' || isNgInjectionToken(token);
