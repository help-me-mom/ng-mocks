import { AnyType } from '../common/core.types';
import resolveReplacement from '../common/func.resolve-replacement';
import ngMocksUniverse from '../common/ng-mocks-universe';

import funcGlobalPrepare from './func.global-prepare';

export default (from: AnyType<unknown>, to: AnyType<unknown>): void => {
  const { source, destination } = resolveReplacement(from, to);
  funcGlobalPrepare();
  ngMocksUniverse.getDefaults().set(source, ['replace', destination]);
};
