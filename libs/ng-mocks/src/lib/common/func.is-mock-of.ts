import { PipeTransform } from '@angular/core';

import { MockedComponent } from '../mock-component/types';
import { MockedDirective } from '../mock-directive/types';
import { MockedModule } from '../mock-module/types';
import { MockedPipe } from '../mock-pipe/types';
import { getConstructorPrototype } from '../mock-service/check.is-object-prototype';
import { getInstanceConstructor } from '../mock-service/helper.extract-property-descriptor';

import { AnyType, Type } from './core.types';
import funcIsMock, { callableMocks } from './func.is-mock';
import { isNgDef } from './func.is-ng-def';

const matchesDeclaration = (instance: object, declaration: AnyType<unknown>) => {
  const constructor = getInstanceConstructor(instance);
  // An application callback can replace the constructor on the prototype itself.
  return constructor
    ? constructor === declaration
    : getConstructorPrototype(declaration) === Object.getPrototypeOf(instance);
};

/**
 * Checks whether the instance derives from a mock module.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(moduleInstance, RealModule, 'm'); // returns true
 * isMockOf(moduleInstance, ArbitraryClass, 'm'); // returns false
 * ```
 */
export function isMockOf<T>(instance: any, declaration: Type<T>, ngType: 'm'): instance is MockedModule<T>;

/**
 * Checks whether the instance derives from a mock component.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(componentInstance, RealComponent, 'c'); // returns true
 * isMockOf(componentInstance, ArbitraryClass, 'c'); // returns false
 * ```
 */
export function isMockOf<T>(instance: any, declaration: Type<T>, ngType: 'c'): instance is MockedComponent<T>;

/**
 * Checks whether the instance derives from a mock directive.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(directiveInstance, RealDirective, 'd'); // returns true
 * isMockOf(directiveInstance, ArbitraryClass, 'd'); // returns false
 * ```
 */
export function isMockOf<T>(instance: any, declaration: Type<T>, ngType: 'd'): instance is MockedDirective<T>;

/**
 * Checks whether the instance derives from a mock pipe.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(pipeInstance, RealPipe, 'p'); // returns true
 * isMockOf(pipeInstance, ArbitraryClass, 'p'); // returns false
 * ```
 */
export function isMockOf<T extends PipeTransform>(
  instance: any,
  declaration: Type<T>,
  ngType: 'p',
): instance is MockedPipe<T>;

/**
 * Checks whether the instance is a mocked injectable.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(serviceInstance, RealService, 'i'); // returns true
 * isMockOf(serviceInstance, ArbitraryClass, 'i'); // returns false
 * ```
 */
export function isMockOf<T>(instance: any, declaration: AnyType<T>, ngType: 'i'): instance is T;

/**
 * Checks whether the instance derives from a mock type.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/isMockOf
 *
 * ```ts
 * isMockOf(componentInstance, RealComponent); // returns true
 * isMockOf(pipeInstance, RealPipe); // returns true
 * isMockOf(pipeInstance, ArbitraryClass); // returns false
 * ```
 */
export function isMockOf<T>(instance: any, declaration: AnyType<T>): instance is T;

export function isMockOf<T>(instance: any, declaration: AnyType<T>, ngType?: any): instance is T {
  if (typeof instance === 'function') {
    instance = callableMocks.get(instance);
  }
  return (
    funcIsMock(instance) &&
    matchesDeclaration(instance, declaration) &&
    // A provider can mock the same class without installing the render helpers.
    ((ngType !== 'c' && ngType !== 'd') || Object.prototype.hasOwnProperty.call(instance, '__ngMocksCtor')) &&
    (ngType ? isNgDef(declaration, ngType) : isNgDef(declaration))
  );
}
