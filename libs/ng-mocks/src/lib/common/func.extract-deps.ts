import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import coreConfig from './core.config';
import { flatten } from './core.helpers';
import { AnyDeclaration } from './core.types';
import { getNgType } from './func.get-ng-type';
import funcGetType from './func.get-type';
import ngMocksUniverse from './ng-mocks-universe';

export const funcExtractDeps = (
  def: any,
  result: Set<AnyDeclaration<any>>,
  recursive = false,
  visited = new Set<AnyDeclaration<any>>(),
  shouldTraverse?: (dependency: AnyDeclaration<any>) => boolean,
): Set<AnyDeclaration<any>> => {
  const visit = (current: any): void => {
    if (visited.has(current)) {
      return;
    }
    visited.add(current);

    const meta = collectDeclarations(current);
    const type = getNgType(current);
    // istanbul ignore if
    if (!type || type === 'Injectable') {
      return;
    }

    const decorator = meta[type];
    for (const field of coreConfig.dependencies) {
      const dependencies =
        field === 'hostDirectives' && (type === 'Component' || type === 'Directive')
          ? resolveHostDirectives(current)
          : decorator[field];
      if (!dependencies) {
        continue;
      }

      for (const item of flatten(dependencies)) {
        // istanbul ignore if: it is here for standalone things, however they don't support modules with providers.
        const itemType = funcGetType(item);
        result.add(itemType);
        // A TestBed provider does not replace a declaration's own providers.
        if (type !== 'NgModule' && (field === 'providers' || field === 'viewProviders')) {
          ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(itemType);
          ngMocksUniverse.config.get('ngMocksNodeProviders')?.add(itemType);
        }
        if (recursive && (!shouldTraverse || shouldTraverse(itemType))) {
          visit(itemType);
        }
      }
    }
  };

  visit(def);

  return result;
};
