import { Type } from '../../common/core.types';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { BuilderData } from './types';

export default (def: Type<any>, moduleImports: Map<Type<any>, BuilderData['moduleImports']>) => {
  const ngModule = ngMocksUniverse.config.get('mockNgDefResolver').get(def) ?? ngMocksUniverse.getBuildDeclaration(def);
  const wrappers = moduleImports.get(def);
  return wrappers ? wrappers.map(({ providers }) => (providers ? { ngModule, providers } : ngModule)) : [ngModule];
};
