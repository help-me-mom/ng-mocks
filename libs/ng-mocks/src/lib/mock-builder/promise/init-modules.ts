import coreReflectMeta from '../../common/core.reflect.meta';
import { Type } from '../../common/core.types';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { MockModule } from '../../mock-module/mock-module';
import mockNgDef from '../../mock-module/mock-ng-def';
import collectDeclarations from '../../resolve/collect-declarations';

import { getMockOverrideDef } from './get-override-def';
import tryMockDeclaration from './try-mock-declaration';
import { BuilderData } from './types';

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
  const entriesByModule = new Map<Type<any>, BuilderData['moduleImports']>();
  for (const { ngModule, providers } of moduleImports) {
    const entries = entriesByModule.get(ngModule) ?? [];
    entries.push({ ngModule, providers });
    entriesByModule.set(ngModule, entries);
  }

  for (const def of [...keepDef, ...mockDef, ...replaceDef]) {
    const meta = collectDeclarations(def);
    const providers = [...(meta.Component?.providers ?? []), ...(meta.Directive?.providers ?? [])];

    const deleteTouch = !ngMocksUniverse.touches.has(def);
    if (!mockDef.has(def)) {
      ngMocksUniverse.flags.add('skipMock');
    }

    if (isNgDef(def, 'm')) {
      ngMocksUniverse.builtDeclarations.set(def, MockModule(def));
      resolveMockMetadata(def);
      for (const entry of entriesByModule.get(def) ?? []) {
        if (entry.providers) {
          const [, resolved] = mockNgDef({ providers: entry.providers, skipExports: true });
          entry.providers = resolved.providers ?? [];
        }
      }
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

  return entriesByModule;
};
