import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectMeta from '../../common/core.reflect.meta';
import { Type } from '../../common/core.types';
import funcGetType from '../../common/func.get-type';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse, { getDeclarationConfig } from '../../common/ng-mocks-universe';
import { markNodeProviders } from '../../mock-module/mark-providers';
import { MockModule } from '../../mock-module/mock-module';
import mockNgDef from '../../mock-module/mock-ng-def';
import { createValueLookup, withMockedDependencies } from '../../mock-module/resolve-value-declaration';
import collectDeclarations from '../../resolve/collect-declarations';

import { getMockOverrideDef } from './get-override-def';
import tryMockDeclaration from './try-mock-declaration';
import { BuilderData } from './types';
import { withActiveDeclaration } from './with-active-declaration';

const resolveMockMetadata = (def: Type<unknown>): void => {
  const mock = getDeclarationConfig(def).__ngMocksMock;
  const meta = mock && coreReflectMeta(def);
  const override = meta && getMockOverrideDef(def, mock, meta);
  if (override) {
    ngMocksUniverse.configInstance.set(def, {
      ...ngMocksUniverse.configInstance.get(def),
      __ngMocksOverride: override,
    });
  }
  if (isNgDef(def, 'c') || isNgDef(def, 'd')) {
    // TestBed can supply an override. Otherwise read the providers of the generated class.
    const selected = override ?? coreReflectMeta(ngMocksUniverse.builtDeclarations.get(def));
    markNodeProviders(def, selected.providers, selected.viewProviders);
  }
};

export default (
  keepDef: Set<any>,
  mockDef: Set<any>,
  replaceDef: Set<any>,
  moduleImports: BuilderData['moduleImports'],
  standaloneModules: Set<Type<unknown>>,
): Map<Type<any>, BuilderData['moduleImports']> => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  const lookup = createValueLookup(mockDef);
  resolver.resolveDeclaration = def => {
    if (ngMocksUniverse.cacheDeclarations.has(def) || ngMocksUniverse.config.get('mockNgDefConstruction')?.has(def)) {
      return undefined;
    }
    if (!mockDef.has(def) && !lookup(def)) {
      return undefined;
    }

    return withMockedDependencies(() => {
      tryMockDeclaration(def);
      return ngMocksUniverse.builtDeclarations.get(def);
    });
  };
  for (const def of [...keepDef, ...mockDef, ...replaceDef]) {
    if (replaceDef.has(def) && !isNgDef(def, 'm')) {
      continue;
    }
    const meta = collectDeclarations(def);
    const original = meta.Component ?? meta.Directive;
    const active = original && !mockDef.has(def) ? withActiveDeclaration(def, original) : original;
    const providers = active?.providers ?? [];
    // Mocked views are resolved with the generated declaration, after its imports.
    const viewProviders = mockDef.has(def) ? undefined : active?.viewProviders;

    const deleteTouch = !ngMocksUniverse.touches.has(def);
    if (!mockDef.has(def)) {
      ngMocksUniverse.flags.add('skipMock');
    }

    if (isNgDef(def, 'm')) {
      ngMocksUniverse.builtDeclarations.set(def, MockModule(def));
      resolveMockMetadata(def);
    }
    if (providers.length > 0 || viewProviders?.length) {
      const [, resolved] = mockNgDef({ providers, viewProviders, skipMarkProviders: true, skipExports: true });
      if (!mockDef.has(def)) {
        markNodeProviders(def, resolved.providers, resolved.viewProviders);
      }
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

  // Resolve standalone imports before root discovery so nested overrides and shared
  // multi providers use the same registrations as TestBed.
  if (standaloneModules.size > 0) {
    ngMocksUniverse.flags.add('skipMock');
    mockNgDef({ imports: [...standaloneModules], skipExports: true });
    ngMocksUniverse.flags.delete('skipMock');
  }

  // A kept value (for example a route) can reference a mock selected outside its module.
  const entriesByModule = new Map<Type<any>, BuilderData['moduleImports']>();
  const dependencies: Set<unknown> = ngMocksUniverse.config.get('ngMocksProviderDependencies');
  for (const { ngModule, providers } of moduleImports) {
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
