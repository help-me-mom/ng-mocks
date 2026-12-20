import { Component, NgModule } from '@angular/core';

import { trackDependencyList } from '../mock-service/helper.track-values';
import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import coreConfig from './core.config';
import { flatten, readField } from './core.helpers';
import { AnyDeclaration, dependencyKeys, Type } from './core.types';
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

// importProvidersFrom registers both a module factory and a multi provider
// with the module as its value. A bare module token alone does not set scope.
export const collectEnvironmentModules = (providers: unknown[], modules: Set<unknown>) => {
  const factories = new Set<unknown>();
  const values = new Set<unknown>();
  for (const provider of providers) {
    if (provider && typeof provider === 'object') {
      if ('useFactory' in provider) {
        factories.add(readField(provider, 'provide'));
      } else if ('useValue' in provider && readField(provider, 'multi')) {
        values.add(readField(provider, 'useValue'));
      }
    }
  }
  for (const value of values) {
    if (factories.has(value) && isNgDef(value, 'm')) {
      modules.add(value);
    }
  }
};

type DeferList = (list: unknown[], providers: boolean) => boolean;

// Each wrapper registers its own providers, even when another import already visited the module.
export const collectWrapperProviders = (
  entry: ModuleEntry,
  dependencies: Set<AnyDeclaration<unknown>>,
  providerTokens?: Set<AnyDeclaration<unknown>>,
  environmentModules?: Set<unknown>,
  deferList?: DeferList,
): void => {
  if (entry.wrapper) {
    // When scanning for late keys, leave wrapper getters for the actual registration.
    const list = deferList && !environmentModules ? readField(entry.wrapper, 'providers') : getModuleProviders(entry);
    const providers = flatten(Array.isArray(list) ? list : []);
    if (deferList?.(providers, true)) {
      return;
    }
    if (environmentModules) {
      collectEnvironmentModules(providers, environmentModules);
    }
    for (const provider of providers) {
      const resolved = resolveModuleEntry(provider);
      if (isDeclarationToken(resolved, true)) {
        providerTokens?.add(resolved.token);
      } else {
        dependencies.add(resolved.token);
      }
    }
  }
};

// Discovery and decoration must reuse the same result from a wrapper getter.
const isSharedList = (field: string, type: string) =>
  field === 'imports' ||
  field === 'exports' ||
  field === 'hostDirectives' ||
  (type === 'NgModule' && field === 'providers');

const trackProvider = (token: AnyDeclaration<unknown>, local: boolean, declarationToken: boolean) => {
  if (local || declarationToken) {
    ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(token);
  }
  // A TestBed provider does not replace a declaration's own providers.
  if (local) {
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.add(token);
  }
};

export const funcExtractDeps = (
  def: any,
  result: Set<AnyDeclaration<any>>,
  recursive: boolean | 'module' = false,
  visited = new Set<AnyDeclaration<any>>(),
  shouldTraverse?: (dependency: AnyDeclaration<any>, standaloneImport: boolean) => boolean,
  options?: {
    consumers?: Map<unknown, Set<unknown>>;
    deferList?: DeferList;
    environmentModules?: Set<unknown>;
    keepDeclaration?: (type: Type<unknown>, inherited: boolean) => boolean | 'defer';
    mocked?: Set<Type<unknown>>;
    providerTokens?: Set<AnyDeclaration<unknown>>;
    resolveModule?: (type: Type<unknown>, metadata: NgModule) => NgModule;
    resolveDeclaration?: (type: Type<unknown>, metadata: Component) => Component;
    resolveComponent?: (type: Type<unknown>, metadata: Component) => Component;
    standaloneModules?: Set<Type<unknown>>;
  },
): Set<AnyDeclaration<any>> => {
  const { deferList, keepDeclaration, mocked, providerTokens, resolveModule, standaloneModules } = options ?? {};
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
    let decorator = meta[type];
    if (type === 'NgModule' && keep && resolveModule) {
      decorator = resolveModule(current, decorator);
    } else if (keep && options?.resolveDeclaration && (type === 'Component' || type === 'Directive')) {
      decorator = options.resolveDeclaration(current, decorator);
    } else if (type === 'Component' && keep && options?.resolveComponent) {
      decorator = options.resolveComponent(current, decorator);
    }
    visitDependencies(current, type, decorator, keep);
  };

  const visitDependencies = (
    current: Type<unknown>,
    type: string,
    decorator: Partial<Record<dependencyKeys, unknown[]>>,
    keep: boolean,
  ): void => {
    for (const field of coreConfig.dependencies) {
      const provider = field === 'providers' || field === 'viewProviders';
      const local = type !== 'NgModule' && provider;
      // A real declaration keeps its own injector. Its local tokens must not
      // select providers for a sibling module in the same TestBed.
      if (local && recursive === 'module') {
        // A copied guts request can still exclude or mock local tokens.
        // Keep those choices separate from actual module dependencies.
        const list = decorator[field];
        if (providerTokens && list && !deferList?.(list, true)) {
          for (const entry of flatten(list)) {
            providerTokens.add(resolveModuleEntry(entry).token);
          }
        }
        continue;
      }
      const dependencies =
        field === 'hostDirectives' && (type === 'Component' || type === 'Directive')
          ? resolveHostDirectives(current, !!options?.resolveDeclaration)
          : decorator[field];
      if (!dependencies || deferList?.(dependencies, provider)) {
        continue;
      }

      // Capture each list before filtering. Re-exports and declarations also affect the generated module.
      trackDependencyList(dependencies, undefined, local ? current : undefined);
      const shared = isSharedList(field, type);
      const entries = flatten(dependencies);
      if (provider && options?.environmentModules) {
        collectEnvironmentModules(entries, options.environmentModules);
      }
      for (const entry of entries) {
        const resolved = resolveModuleEntry(entry, shared);
        const itemType = resolved.token;
        // Cache invalidation can revisit incomplete provider metadata from another test.
        if (itemType === null || itemType === undefined) {
          continue;
        }
        // A repeated import still consumes the replacement even when its dependencies are already known.
        if (field === 'declarations' || field === 'imports') {
          options?.consumers?.get(itemType)?.add(current);
        }
        // A declaration used as a token affects cache reuse without importing its replacement.
        const declarationToken = provider && isDeclarationToken(resolved, recursive === 'module');
        if (declarationToken) {
          providerTokens?.add(itemType);
        } else {
          result.add(itemType);
        }
        trackProvider(itemType, local, declarationToken);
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
          collectWrapperProviders(resolved, result, providerTokens, options?.environmentModules, deferList);
        }
        visit(itemType, keep);
      }
    }
  };

  visit(def);

  return result;
};
