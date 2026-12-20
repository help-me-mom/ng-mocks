import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

import { Type } from './core.types';
import ngMocksUniverse from './ng-mocks-universe';

type FixtureCaches = WeakMap<object, Map<unknown, Type<unknown>>>;

// A failing destroy callback can prevent later cleanup. Keep borrowed declarations and
// parents that captured them with the fixture, without changing the independent cache.
export const getDeclarationCache = (source: unknown) => {
  const fixtures: FixtureCaches | undefined = ngMocksUniverse.config.get('ngMocksFixtureCaches');
  if (fixtures) {
    const fixture = funcGetLastFixture();
    const local = fixture && fixtures.get(fixture);
    if (local?.has(source)) {
      return local;
    }
  }
  return ngMocksUniverse.cacheDeclarations;
};

export const cacheDeclaration = (source: unknown, mock: Type<unknown>, fromFixture?: boolean) => {
  const { config, cacheDeclarations } = ngMocksUniverse;
  if (!fromFixture) {
    cacheDeclarations.set(source, mock);
    return;
  }
  const fixture = funcGetLastFixture();
  if (fixture) {
    let fixtures: FixtureCaches = config.get('ngMocksFixtureCaches');
    if (!fixtures) {
      fixtures = new WeakMap();
      config.set('ngMocksFixtureCaches', fixtures);
    }
    let local = fixtures.get(fixture);
    if (!local) {
      local = new Map();
      fixtures.set(fixture, local);
    }
    local.set(source, mock);
  }
};
