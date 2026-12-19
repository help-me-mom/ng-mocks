import { TestModuleMetadata } from '@angular/core/testing';

import ngMocksUniverse from './ng-mocks-universe';

const testModuleOptionsKey = 'test-bed:module-options';

// MockRender configures a second module. TestBed resets omitted options on each call.
const optionKeys = [
  'teardown',
  'errorOnUnknownElements',
  'errorOnUnknownProperties',
  'deferBlockBehavior',
  'rethrowApplicationErrors',
  'inferTagName',
  'animationsEnabled',
] as const;

export const getTestModuleOptions = (): Partial<TestModuleMetadata> =>
  ngMocksUniverse.global.get(testModuleOptionsKey) ?? {};

export const rememberTestModuleOptions = (moduleDef: TestModuleMetadata): void => {
  const options: Partial<TestModuleMetadata> = { ...moduleDef };
  delete options.declarations;
  delete options.imports;
  delete options.providers;
  delete options.schemas;
  for (const key of optionKeys) {
    if (!(key in options) && key in moduleDef) {
      Object.defineProperty(options, key, { value: moduleDef[key], enumerable: true });
    }
  }

  ngMocksUniverse.global.set(testModuleOptionsKey, options);
};

export const resetTestModuleOptions = (): void => {
  ngMocksUniverse.global.delete(testModuleOptionsKey);
};
