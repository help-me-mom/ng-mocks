import { MockedComponent } from '../mock-component/types';
import { MockedDirective } from '../mock-directive/types';
import { MockedModule } from '../mock-module/types';
import { MockedPipe } from '../mock-pipe/types';
import { getConstructorPrototype } from '../mock-service/check.is-object-prototype';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { AnyType, Type } from './core.types';

// decorateMock installs a data property. A static accessor belongs to the application.
export const readRegisteredSource = (declaration: unknown) =>
  typeof declaration === 'function' ? helperExtractPropertyDescriptor(declaration, 'mockOf')?.value : undefined;

// A real TestBed import can have its own static mockOf method. Only generated
// declarations carry the configuration that MockBuilder needs to reuse them.
export const readMockOf = (declaration: unknown) => {
  const source = readRegisteredSource(declaration);
  return source && helperExtractPropertyDescriptor(getConstructorPrototype(declaration), '__ngMocksConfig')?.value
    ? source
    : undefined;
};

/**
 * Returns the original class of a mock module class.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/getSourceOfMock
 *
 * ```ts
 * getSourceOfMock(MockModule); // returns RealModule
 * getSourceOfMock(RealModule); // returns RealModule
 * ```
 */
export function getSourceOfMock<T>(declaration: AnyType<MockedModule<T>>): Type<T>;

/**
 * Returns the original class of a mock component class.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/getSourceOfMock
 *
 * ```ts
 * getSourceOfMock(MockComponent); // returns RealComponent
 * getSourceOfMock(RealComponent); // returns RealComponent
 * ```
 */
export function getSourceOfMock<T>(declaration: AnyType<MockedComponent<T>>): Type<T>;

/**
 * Returns the original class of a mock directive class.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/getSourceOfMock
 *
 * ```ts
 * getSourceOfMock(MockDirective); // returns RealDirective
 * getSourceOfMock(RealDirective); // returns RealDirective
 * ```
 */
export function getSourceOfMock<T>(declaration: AnyType<MockedDirective<T>>): Type<T>;

/**
 * Returns the original class of a mock pipe class.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/getSourceOfMock
 *
 * ```ts
 * getSourceOfMock(MockPipe); // returns RealPipe
 * getSourceOfMock(RealPipe); // returns RealPipe
 * ```
 */
export function getSourceOfMock<T>(declaration: AnyType<MockedPipe<T>>): Type<T>;

/**
 * Returns the original class of a mock class.
 *
 * @see https://ng-mocks.sudo.eu/api/helpers/getSourceOfMock
 *
 * ```ts
 * getSourceOfMock(MockClass); // returns RealClass
 * getSourceOfMock(RealClass); // returns RealClass
 * ```
 */
export function getSourceOfMock<T>(declaration: AnyType<T>): Type<T>;

export function getSourceOfMock<T>(declaration: any): Type<T> {
  return readMockOf(declaration) || declaration;
}
