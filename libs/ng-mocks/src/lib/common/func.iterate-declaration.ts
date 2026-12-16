import collectDeclarations from '../resolve/collect-declarations';

import coreConfig from './core.config';
import { flatten } from './core.helpers';
import { AnyDeclaration } from './core.types';
import funcExtractForwardRef from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';

const iterator = <T = any>(
  source: AnyDeclaration<T>,
  callback: (source: AnyDeclaration<T>) => void,
  scanned = new Set<any>(),
): void => {
  if (typeof source !== 'function') {
    return;
  }
  const meta = collectDeclarations(source);
  for (const decorator of meta.decorators) {
    // A Service is categorized as Injectable, but its metadata is stored under Service.
    const decoratorMeta = decorator === 'Injectable' ? (meta.Injectable ?? meta.Service) : meta[decorator];
    for (const key of coreConfig.dependencies) {
      if (!decoratorMeta[key]) {
        continue;
      }
      const entries = flatten(decoratorMeta[key]);
      for (const entry of entries) {
        const def = funcExtractForwardRef(entry);
        // Each wrapper contributes providers even if we already visited the module.
        if (isNgModuleDefWithProviders(def) && def.providers) {
          flatten(def.providers, entries);
        }
        const declaration = funcGetType(def);
        if ((!declaration && declaration !== '') || scanned.has(declaration)) {
          continue;
        }
        scanned.add(declaration);
        callback(declaration);
        iterator(declaration, callback, scanned);
      }
    }
  }
};

export default iterator;
