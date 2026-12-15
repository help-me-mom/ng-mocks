import { Type } from '../../common/core.types';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { BuilderData } from './types';

export const resolveImport = (def: unknown) =>
  ngMocksUniverse.config.get('mockNgDefResolver').get(def) ?? ngMocksUniverse.getBuildDeclaration(def);

export default (def: Type<any>, moduleImports: Map<Type<any>, BuilderData['moduleImports']>) => {
  const ngModule = resolveImport(def);
  const wrappers = moduleImports.get(def);
  return wrappers ? wrappers.map(({ providers }) => (providers ? { ngModule, providers } : ngModule)) : [ngModule];
};
