import { getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';

export default () => {
  ngMocksUniverse.cacheDeclarations.clear();
  getModuleResolutionStore().scoped.delete(ngMocksUniverse.cacheDeclarations);
  ngMocksUniverse.config.get('ngMocksDepsSkip')?.clear();
};
