import ngMocksUniverse from '../common/ng-mocks-universe';

import { applyGlobal } from './func.global-prepare';
import mockHelperDefaultMock from './mock-helper.default-mock';

export default applyGlobal(source => {
  ngMocksUniverse.getDefaults().delete(source);
  ngMocksUniverse.getConfigMock().delete(source);
  mockHelperDefaultMock(source);
});
