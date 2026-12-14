import { Provider } from '@angular/core';

import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectMeta from '../../common/core.reflect.meta';
import { Type } from '../../common/core.types';
import funcGetType from '../../common/func.get-type';
import { isNgDef } from '../../common/func.is-ng-def';
import { getProviderSource } from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { MockModule } from '../../mock-module/mock-module';
import mockNgDef from '../../mock-module/mock-ng-def';
import { trackValue } from '../../mock-service/helper.replace-with-mocks';
import collectDeclarations from '../../resolve/collect-declarations';

import { getMockOverrideDef } from './get-override-def';
import tryMockDeclaration from './try-mock-declaration';
import { BuilderData } from './types';

const isMultiRecipe = (source: object): source is Provider =>
  'provide' in source && 'multi' in source && !!source.multi && !('useValue' in source) && !('useExisting' in source);

// A nested providers array can lose a recipe without changing that recipe's fields.
const trackProviderList = (list: unknown[]): void => {
  trackValue(list);
  for (const provider of list) {
    if (Array.isArray(provider)) {
      trackProviderList(provider);
    }
  }
};

const resolveMockMetadata = (def: Type<unknown>): void => {
  const mock = ngMocksUniverse.config.get(def).__ngMocksMock;
  const meta = mock && coreReflectMeta(def);
  if (!meta) {
    return;
  }
  const override = getMockOverrideDef(def, mock, meta);
  ngMocksUniverse.configInstance.set(def, {
    ...ngMocksUniverse.configInstance.get(def),
    __ngMocksOverride: override,
  });
};

export default (
  keepDef: Set<any>,
  mockDef: Set<any>,
  replaceDef: Set<any>,
  moduleImports: BuilderData['moduleImports'],
): Map<Type<any>, BuilderData['moduleImports']> => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  resolver.resolveDeclaration = def => {
    if (!mockDef.has(def) || ngMocksUniverse.config.get('mockNgDefConstruction')?.has(def)) {
      return undefined;
    }

    // A reference in a kept module must not turn a mocked component's providers real.
    const kept = ngMocksUniverse.flags.delete('skipMock');
    try {
      tryMockDeclaration(def);
      return ngMocksUniverse.builtDeclarations.get(def);
    } finally {
      if (kept) {
        ngMocksUniverse.flags.add('skipMock');
      }
    }
  };
  for (const def of [...keepDef, ...mockDef, ...replaceDef]) {
    if (replaceDef.has(def) && !isNgDef(def, 'm')) {
      continue;
    }
    const meta = collectDeclarations(def);
    for (const list of [
      meta.NgModule?.providers,
      meta.Component?.providers,
      meta.Component?.viewProviders,
      meta.Directive?.providers,
    ]) {
      if (list) {
        trackProviderList(list);
      }
    }
    const providers = [...(meta.Component?.providers ?? []), ...(meta.Directive?.providers ?? [])];

    const deleteTouch = !ngMocksUniverse.touches.has(def);
    if (!mockDef.has(def)) {
      ngMocksUniverse.flags.add('skipMock');
    }

    if (isNgDef(def, 'm')) {
      ngMocksUniverse.builtDeclarations.set(def, MockModule(def));
      resolveMockMetadata(def);
    }
    if (providers.length > 0) {
      mockNgDef({ providers, skipMarkProviders: true, skipExports: true });
    }

    ngMocksUniverse.flags.delete('skipMock');
    if (deleteTouch) {
      ngMocksUniverse.touches.delete(def);
    }
  }
  for (const def of mockDef) {
    tryMockDeclaration(def);
    if (!isNgDef(def, 'm')) {
      resolveMockMetadata(def);
    }
  }

  // Keep the original multi recipe when a module already registered it. A copy
  // with a resolved forward reference would give Angular a second instance.
  const moduleProviders: Set<object> = ngMocksUniverse.config.get('ngMocksModuleProviders');
  ngMocksUniverse.config.delete('ngMocksModuleProviders');
  const shareRecipe = <T extends object>(provider: T): T | Provider => {
    const source = getProviderSource(provider);
    return source && moduleProviders.has(source) && isMultiRecipe(source) ? source : provider;
  };
  if (moduleProviders.size > 0) {
    const requested: BuilderData['providerDef'] = ngMocksUniverse.config.get('ngMocksRequestedProviders');
    for (const [token, providers] of requested) {
      if (Array.isArray(providers)) {
        requested.set(token, providers.map(shareRecipe));
      }
    }
  }

  // A kept value (for example a route) can reference a mock selected outside its module.
  const entriesByModule = new Map<Type<any>, BuilderData['moduleImports']>();
  const dependencies: Set<unknown> = ngMocksUniverse.config.get('ngMocksProviderDependencies');
  for (const { ngModule, providers: recipes } of moduleImports) {
    const providers = moduleProviders.size > 0 ? recipes?.map(shareRecipe) : recipes;
    const entries = entriesByModule.get(ngModule) ?? [];
    entriesByModule.set(ngModule, entries);
    if (!providers) {
      entries.push({ ngModule });
      continue;
    }

    for (const provider of flatten(providers)) {
      dependencies.add(funcGetType(provider));
    }
    // ngMocks.guts has already resolved the wrapper's recipes and multi flags.
    if (ngMocksUniverse.config.get(ngModule).__ngMocksUseRecipe) {
      entries.push({ ngModule, providers });
      continue;
    }
    if (keepDef.has(ngModule)) {
      ngMocksUniverse.flags.add('skipMock');
    }
    const [, resolved] = mockNgDef({ providers, skipExports: true }, ngModule);
    ngMocksUniverse.flags.delete('skipMock');
    entries.push({ ngModule, providers: resolved.providers ?? [] });
  }
  return entriesByModule;
};
