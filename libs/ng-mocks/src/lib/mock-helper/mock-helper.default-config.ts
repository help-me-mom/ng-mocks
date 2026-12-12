import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { IMockBuilderConfig, IMockBuilderConfigKeep } from '../mock-builder/types';

export default <T>(
  def: AnyDeclaration<T> | string | Array<AnyDeclaration<T> | string>,
  config?: IMockBuilderConfig & IMockBuilderConfigKeep,
): void => {
  const map = ngMocksUniverse.getConfigMock();
  for (const input of flatten(def)) {
    const item = funcExtractForwardRef(input);
    if (config) {
      map.set(item, config);
    } else {
      map.delete(item);
    }
  }
};
