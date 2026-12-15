import { trackDependencyList } from '../mock-service/helper.replace-with-mocks';
import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import coreConfig from './core.config';
import { flatten } from './core.helpers';
import { AnyDeclaration, Type } from './core.types';
import funcExtractForwardRef from './func.extract-forward-ref';
import { getNgType } from './func.get-ng-type';
import funcGetType from './func.get-type';
import ngMocksUniverse from './ng-mocks-universe';

export const funcExtractDeps = (
  def: any,
  result: Set<AnyDeclaration<any>>,
  recursive: boolean | 'module' = false,
  visited = new Set<AnyDeclaration<any>>(),
  shouldTraverse?: (dependency: AnyDeclaration<any>, standaloneImport: boolean) => boolean,
  standaloneModules?: Set<Type<unknown>>,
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
      const provider = field === 'providers' || field === 'viewProviders';
      const local = type !== 'NgModule' && provider;
      // A real declaration keeps its own injector. Its local tokens must not
      // select providers for a sibling module in the same TestBed.
      if (local && recursive === 'module') {
        continue;
      }
      const dependencies =
        field === 'hostDirectives' && (type === 'Component' || type === 'Directive')
          ? resolveHostDirectives(current)
          : decorator[field];
      if (!dependencies) {
        continue;
      }

      // Capture each list before filtering. Re-exports and declarations also affect the generated module.
      trackDependencyList(dependencies);
      for (const entry of flatten(dependencies)) {
        const item = funcExtractForwardRef(entry);
        const entries = ngMocksUniverse.config.get('ngMocksModuleEntries');
        const itemType = entries?.get(item)?.token ?? funcGetType(item);
        // A replacement or standalone import can bypass MockModule. Reuse its resolved entries during this build.
        if (field === 'imports' || field === 'exports' || (type === 'NgModule' && field === 'providers')) {
          entries?.set(entry, { value: item, token: itemType });
        }
        // A declaration used as a token affects cache reuse without importing its replacement.
        const declarationToken =
          provider && (getNgType(itemType) === 'NgModule' || ngMocksUniverse.getResolution(itemType) === 'replace');
        if (!declarationToken) {
          result.add(itemType);
        }
        if (local || declarationToken) {
          ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(itemType);
        }
        // A TestBed provider does not replace a declaration's own providers.
        if (local) {
          ngMocksUniverse.config.get('ngMocksNodeProviders')?.add(itemType);
        }
        const standaloneImport = type === 'Component' && field === 'imports';
        if (!recursive || (shouldTraverse && !shouldTraverse(itemType, standaloneImport))) {
          continue;
        }
        if (standaloneModules && standaloneImport && getNgType(itemType) === 'NgModule') {
          standaloneModules.add(itemType);
        }
        // A provider token can itself be a module. Only an import brings in
        // that module's dependencies. Leave it unvisited for a later import.
        if (!provider) {
          visit(itemType);
        }
      }
    }
  };

  visit(def);

  return result;
};
