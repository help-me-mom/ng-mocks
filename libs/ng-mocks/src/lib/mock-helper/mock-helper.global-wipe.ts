import { AnyDeclaration } from '../common/core.types';
import funcIterateDeclaration from '../common/func.iterate-declaration';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcExtractTokens from '../mock-builder/func.extract-tokens';

import funcGlobalPrepare from './func.global-prepare';
import mockHelperDefaultMock from './mock-helper.default-mock';

const action = (source: AnyDeclaration<any>): void => {
  ngMocksUniverse.getDefaults().delete(source);
  if (ngMocksUniverse.getConfigMock().delete(source)) {
    const cachedModule = ngMocksUniverse.global.get('builder:module');
    if (funcExtractTokens(cachedModule?.providers).touches?.has(source)) {
      ngMocksUniverse.global.delete('builder:config');
    }
  }
  mockHelperDefaultMock(source);
};

export default (source: AnyDeclaration<any>, recursively = false): void => {
  funcGlobalPrepare();
  action(source);

  if (recursively) {
    funcIterateDeclaration(source, action);
  }
};
