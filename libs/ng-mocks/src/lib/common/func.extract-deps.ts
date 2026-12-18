import { NgModule } from '@angular/core';

import { trackDependencyList } from '../mock-service/helper.replace-with-mocks';
import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import coreConfig from './core.config';
import { flatten } from './core.helpers';
import { AnyDeclaration, Type } from './core.types';
import { getNgType } from './func.get-ng-type';
import { isNgDef } from './func.is-ng-def';
import { getModuleProviders, ModuleEntry, resolveModuleEntry } from './func.resolve-module-entry';
import ngMocksUniverse from './ng-mocks-universe';

// An explicit recipe in a real module must not keep a sibling's template declaration.
const isDeclarationToken = ({ token, value }: ModuleEntry, realModule: boolean) => {
  const type = getNgType(token);
  return (
    type === 'NgModule' ||
    (realModule && value !== token && !!type && type !== 'Injectable') ||
    ngMocksUniverse.getResolution(token) === 'replace'
  );
};

// Each wrapper registers its own providers, even when another import already visited the module.
export const collectWrapperProviders = (
  entry: ModuleEntry,
  dependencies: Set<AnyDeclaration<unknown>>,
  providerTokens?: Set<AnyDeclaration<unknown>>,
): void => {
  if (entry.wrapper) {
    for (const provider of flatten(getModuleProviders(entry) ?? [])) {
      const resolved = resolveModuleEntry(provider);
      if (isDeclarationToken(resolved, true)) {
        providerTokens?.add(resolved.token);
      } else {
        dependencies.add(resolved.token);
      }
    }
  }
};

export const funcExtractDeps = (
  def: any,
  result: Set<AnyDeclaration<any>>,
  recursive: boolean | 'module' = false,
  visited = new Set<AnyDeclaration<any>>(),
  shouldTraverse?: (dependency: AnyDeclaration<any>, standaloneImport: boolean) => boolean,
  options?: {
    keepDeclaration?: (type: Type<unknown>, inherited: boolean) => boolean | 'defer';
    mocked?: Set<Type<unknown>>;
    providerTokens?: Set<AnyDeclaration<unknown>>;
    resolveModule?: (type: Type<unknown>, metadata: NgModule) => NgModule;
    standaloneModules?: Set<Type<unknown>>;
  },
): Set<AnyDeclaration<any>> => {
  const { keepDeclaration, mocked, providerTokens, resolveModule, standaloneModules } = options ?? {};
  const visit = (current: any, inherited = true): void => {
    if (visited.has(current) || (mocked && !inherited && mocked.has(current))) {
      return;
    }

    const meta = collectDeclarations(current);
    const type = getNgType(current);
    // istanbul ignore if
    if (!type || type === 'Injectable') {
      visited.add(current);
      return;
    }

    const keep = keepDeclaration ? keepDeclaration(current, inherited) : inherited;
    if (keep === 'defer') {
      return;
    }
    // A kept branch can reach an overridden child through a shared module or standalone import.
    // Its first visit as a mock must not hide the kept path.
    if (mocked && !inherited && !keep) {
      mocked.add(current);
    } else {
      visited.add(current);
    }
    const decorator = type === 'NgModule' && keep && resolveModule ? resolveModule(current, meta[type]) : meta[type];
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
      // Discovery and decoration must reuse the same result from a wrapper getter.
      const shared =
        field === 'imports' ||
        field === 'exports' ||
        field === 'hostDirectives' ||
        (type === 'NgModule' && field === 'providers');
      for (const entry of flatten(dependencies)) {
        const resolved = resolveModuleEntry(entry, shared);
        const itemType = resolved.token;
        // A declaration used as a token affects cache reuse without importing its replacement.
        const declarationToken = provider && isDeclarationToken(resolved, recursive === 'module');
        if (declarationToken) {
          providerTokens?.add(itemType);
        } else {
          result.add(itemType);
        }
        if (local || declarationToken) {
          ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(itemType);
        }
        // A TestBed provider does not replace a declaration's own providers.
        if (local) {
          ngMocksUniverse.config.get('ngMocksNodeProviders')?.add(itemType);
        }
        // Only imports bring in a module's dependencies. A repeated wrapper still contributes providers.
        if (!recursive || provider || (recursive === 'module' && !resolved.wrapper && visited.has(itemType))) {
          continue;
        }
        const standaloneImport = type === 'Component' && field === 'imports';
        if (shouldTraverse && !shouldTraverse(itemType, standaloneImport)) {
          continue;
        }
        if (standaloneModules && standaloneImport && isNgDef(itemType, 'm')) {
          standaloneModules.add(itemType);
        }
        if (recursive === 'module') {
          collectWrapperProviders(resolved, result, providerTokens);
        }
        visit(itemType, keep);
      }
    }
  };

  visit(def);

  return result;
};
