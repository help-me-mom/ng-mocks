import CoreDefStack from '../common/core.def-stack';
import coreDefineProperty from '../common/core.define-property';
import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../common/func.is-standalone';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { MockBuilderPerformance } from './mock-builder.performance';
import { defaultMock } from './promise/parse-mock-arguments';
import { IMockBuilder, IMockBuilderExtended } from './types';

export type MockBuilderParam = string | AnyDeclaration<any> | NgModuleWithProviders;
type BuilderArgs = Array<MockBuilderParam | MockBuilderParam[] | null | undefined>;

/**
 * MockBuilder provides reach and simple interfaces of chain functions
 * to build desired mock environment for tests.
 *
 * @see https://ng-mocks.sudo.eu/api/MockBuilder
 */
export function MockBuilder(
  keepDeclaration?: MockBuilderParam | MockBuilderParam[] | null | undefined,
  itsModuleAndDependenciesToMock?: MockBuilderParam | MockBuilderParam[] | null | undefined,
): IMockBuilderExtended;

export function MockBuilder(...args: BuilderArgs): IMockBuilder {
  return createMockBuilder(args);
}

export function createMockBuilder(args: BuilderArgs, discovery?: CoreDefStack<unknown, unknown>): IMockBuilder {
  const [keep, mock] = args;

  const instance = new MockBuilderPerformance(args.length < 2 ? { export: true } : { dependency: true }, discovery);
  const extensions: Map<any, any> = ngMocksUniverse.config.get('MockBuilderExtensions');
  for (const func of extensions ? extensions.keys() : []) {
    if (helperExtractPropertyDescriptor(instance, func)) {
      throw new Error(`MockBuilder.${func} is a base method and cannot be customized, please use a different name.`);
    }
    coreDefineProperty(instance, func, (...args: Array<any>) => {
      extensions.get(func)(instance, args);
      return instance;
    });
  }

  for (const input of flatten(keep ?? [])) {
    const declaration = funcExtractForwardRef(input);
    instance.keep(declaration, {
      export: true,
      shallow: isStandalone(declaration),
    });
  }
  for (const declaration of flatten(mock ?? [])) {
    instance.mock(declaration, defaultMock, {
      export: true,
      exportAll: true,
    });
  }

  return instance;
}

// TestBed uses this provider to recognize modules already resolved by either package entry.
export const mockBuilderProvider = getGlobalState('builder:provider', () => MockBuilder);

function mockBuilderExtend<K extends keyof IMockBuilderExtended & string>(
  func: K,
  callback?: (builder: IMockBuilderExtended, parameters: never) => void,
): void {
  const extensions: Map<string, typeof callback> = ngMocksUniverse.config.get('MockBuilderExtensions') ?? new Map();
  if (callback) {
    extensions.set(func, callback);
    ngMocksUniverse.config.set('MockBuilderExtensions', extensions);
  } else {
    extensions.delete(func);
  }
}

// istanbul ignore next: issue in istanbul https://github.com/istanbuljs/nyc/issues/1209
export namespace MockBuilder {
  /**
   * Adds a custom function to MockBuilder
   */
  export function extend<K extends keyof IMockBuilderExtended & string>(
    func: K,
    callback: (builder: IMockBuilderExtended, parameters: never) => void,
  ): void;

  /**
   * Removes a custom function from MockBuilder
   */
  export function extend<K extends keyof IMockBuilderExtended & string>(func: K): void;

  export function extend<K extends keyof IMockBuilderExtended & string>(
    func: K,
    callback?: (builder: IMockBuilderExtended, parameters: never) => void,
  ): void {
    mockBuilderExtend(func, callback);
  }
}
