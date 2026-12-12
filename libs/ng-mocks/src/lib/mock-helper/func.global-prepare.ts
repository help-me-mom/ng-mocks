import { AnyDeclaration } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import funcIterateDeclaration from '../common/func.iterate-declaration';
import { getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';

const prepare = () => {
  ngMocksUniverse.cacheDeclarations.clear();
  getModuleResolutionStore().scoped.delete(ngMocksUniverse.cacheDeclarations);
  ngMocksUniverse.config.get('ngMocksDepsSkip')?.clear();
};

export const applyGlobal =
  (action: (source: AnyDeclaration<unknown>) => void) =>
  (input: AnyDeclaration<unknown>, recursively = false): void => {
    const source = funcExtractForwardRef(input);
    prepare();
    action(source);
    if (recursively) {
      funcIterateDeclaration(source, action);
    }
  };

export default prepare;
