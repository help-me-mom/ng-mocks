import ngMocksUniverse from '../common/ng-mocks-universe';

import { applyGlobal } from './func.global-prepare';

export default applyGlobal(source => {
  ngMocksUniverse.getDefaults().set(source, ['exclude']);
});
