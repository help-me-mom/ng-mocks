import { AnyDeclaration, AnyType } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import funcIterateDeclaration from '../common/func.iterate-declaration';
import resolveReplacement from '../common/func.resolve-replacement';
import { getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';

import mockHelperDefaultMock from './mock-helper.default-mock';

const clearCaches = () => {
  ngMocksUniverse.cacheDeclarations.clear();
  ngMocksUniverse.config.delete('ngMocksFixtureCaches');
  getModuleResolutionStore().scoped.delete(ngMocksUniverse.cacheDeclarations);
  ngMocksUniverse.config.get('ngMocksDepsSkip')?.clear();
};

const applyGlobal =
  (action: (source: AnyDeclaration<unknown>) => void) =>
  (input: AnyDeclaration<unknown>, recursively = false): void => {
    const source = funcExtractForwardRef(input);
    clearCaches();
    action(source);
    if (recursively) {
      funcIterateDeclaration(source, action);
    }
  };

const register = (resolution: 'exclude' | 'keep' | 'mock') =>
  applyGlobal(source => {
    ngMocksUniverse.getDefaults().set(source, [resolution]);
  });

export const mockHelperGlobalExclude = register('exclude');
export const mockHelperGlobalKeep = register('keep');
export const mockHelperGlobalMock = register('mock');

export const mockHelperGlobalReplace = (from: AnyType<unknown>, to: AnyType<unknown>): void => {
  const { source, destination } = resolveReplacement(from, to);
  clearCaches();
  ngMocksUniverse.getDefaults().set(source, ['replace', destination]);
};

export const mockHelperGlobalWipe = applyGlobal(source => {
  ngMocksUniverse.getDefaults().delete(source);
  ngMocksUniverse.getConfigMock().delete(source);
  mockHelperDefaultMock(source);
});
