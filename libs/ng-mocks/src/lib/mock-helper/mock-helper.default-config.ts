import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { IMockBuilderConfig, IMockBuilderConfigKeep } from '../mock-builder/types';

export default <T>(
  def: AnyDeclaration<T> | string | Array<AnyDeclaration<T> | string>,
  config?: IMockBuilderConfig & IMockBuilderConfigKeep,
): void => {
  const map = ngMocksUniverse.getConfigMock();
  for (const item of flatten(def)) {
    if (config) {
      map.set(item, config);
    } else {
      map.delete(item);
    }
  }
};
