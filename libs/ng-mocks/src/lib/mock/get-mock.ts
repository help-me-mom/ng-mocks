import CoreDefStack from '../common/core.def-stack';
import { extendClass } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { Type } from '../common/core.types';
import funcImportExists from '../common/func.import-exists';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { cacheDeclaration } from '../common/ng-mocks-declaration-cache';
import { sameRegistrations } from '../common/ng-mocks-module-registrations';
import ngMocksUniverse from '../common/ng-mocks-universe';
import type { MockedComponent } from '../mock-component/types';
import type { MockedDirective } from '../mock-directive/types';
import { withDeclarationResolver } from '../mock-module/resolve-value-declaration';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import checkGutsCache from './check-guts-cache';
import { hasChangedSelection } from './clone-providers';
import returnCachedMock, { reuseExplicitMock, reuseImports } from './return-cached-mock';

type Decorate = (def: Type<unknown>, mock: Type<unknown>) => void;
type MockSetup = [string, string, Type<unknown>, Decorate];

const resolve = (
  def: Type<unknown>,
  cacheFlag: string,
  base: Type<unknown>,
  decorator: Decorate,
  previous?: Type<unknown>,
) => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  // A module can select different class providers. Leave the earlier mock intact.
  const cached = ngMocksUniverse.flags.has(cacheFlag) && returnCachedMock(def);
  if (cached && (!resolver.afterImports || !hasChangedSelection(def, cached))) {
    // A sibling value provider can refer to this explicit declaration.
    if (ngMocksUniverse.config.get('ngMocksGutsDependencies')?.fromFixture) {
      cacheDeclaration(def, cached, true);
    }
    return reuseImports(def, cached);
  }

  const hasNgMocksDepsResolution = ngMocksUniverse.config.has('ngMocksDepsResolution');
  if (!hasNgMocksDepsResolution) {
    ngMocksUniverse.config.set('ngMocksDepsResolution', new Map());
  }

  const mock = extendClass(base);
  const hasMockNgDefConstruction = ngMocksUniverse.config.has('mockNgDefConstruction');
  if (!hasMockNgDefConstruction) {
    ngMocksUniverse.config.set('mockNgDefConstruction', new Set());
  }
  // Keep the active construction path separate from completed mock caches.
  ngMocksUniverse.config.get('mockNgDefConstruction').add(def);

  try {
    decorator(def, mock);

    // TestBed can update a kept standalone import without changing its class.
    const reuse =
      previous &&
      !hasChangedSelection(def, previous) &&
      sameRegistrations(coreReflectDirectiveResolve(previous).imports, coreReflectDirectiveResolve(mock).imports) &&
      sameRegistrations(resolveHostDirectives(previous), resolveHostDirectives(mock));
    const selected = reuse ? previous : mock;

    // istanbul ignore else
    if (ngMocksUniverse.flags.has(cacheFlag)) {
      cacheDeclaration(def, selected, ngMocksUniverse.config.get('ngMocksGutsDependencies')?.fromFixture);
    }

    return selected;
  } finally {
    ngMocksUniverse.config.get('mockNgDefConstruction').delete(def);
    if (!hasMockNgDefConstruction) {
      ngMocksUniverse.config.delete('mockNgDefConstruction');
    }

    if (!hasNgMocksDepsResolution) {
      ngMocksUniverse.config.delete('ngMocksDepsResolution');
    }
  }
};

export default function getMock<T>(def: Type<T>, type: 'c', ...setup: MockSetup): Type<MockedComponent<T>>;
export default function getMock<T>(def: Type<T>, type: 'd', ...setup: MockSetup): Type<MockedDirective<T>>;
export default function getMock(
  def: Type<unknown>,
  type: 'c' | 'd',
  func: string,
  cacheFlag: string,
  base: Type<unknown>,
  decorator: Decorate,
) {
  funcImportExists(def, func);

  return withDeclarationResolver(def, () =>
    (type === 'c' ? isMockNgDef(def, 'c') : isMockNgDef(def, 'd'))
      ? reuseExplicitMock(def)
      : checkGutsCache<Type<unknown>>(def, previous => resolve(def, cacheFlag, base, decorator, previous)),
  );
}
