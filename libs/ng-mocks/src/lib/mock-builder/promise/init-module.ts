import { Type } from '../../common/core.types';
import { resolveImport } from '../../common/func.resolve-module-entry';

import { BuilderData } from './types';

export default (def: Type<any>, moduleImports: Map<Type<any>, BuilderData['moduleImports']>) => {
  const ngModule = resolveImport(def);
  const wrappers = moduleImports.get(def);
  return wrappers ? wrappers.map(({ providers }) => (providers ? { ngModule, providers } : ngModule)) : [ngModule];
};
