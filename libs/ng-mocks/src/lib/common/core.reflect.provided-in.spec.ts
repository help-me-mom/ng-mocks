import { Injectable } from '@angular/core';

import coreReflectProvidedIn, {
  getDefinitionReader,
} from './core.reflect.provided-in';

@Injectable({ providedIn: 'root' })
class Parent {}

class Child extends Parent {}

describe('core.reflect.provided-in', () => {
  it('reads the registration of the requested class', () => {
    expect(coreReflectProvidedIn(Parent)).toBe('root');
    expect(coreReflectProvidedIn(Child)).toBeUndefined();
  });

  it('reads ngInjectableDef when Angular has no definition reader', () => {
    const read = getDefinitionReader({});
    expect(read({ ngInjectableDef: {} })?.providedIn).toBeUndefined();
    expect(
      read({ ngInjectableDef: { providedIn: 'root' } })?.providedIn,
    ).toBe('root');
  });

  it('prefers a registered ɵprov in the legacy reader', () => {
    const read = getDefinitionReader({});
    const ngInjectableDef = {
      providedIn: 'root',
      factory: () => 'legacy',
    };
    const current = {
      providedIn: 'platform',
      factory: () => 'current',
    };
    expect(read({ ngInjectableDef, ɵprov: current })).toBe(current);
    expect(
      read({ ngInjectableDef, ɵprov: { providedIn: null } }),
    ).toBe(ngInjectableDef);
  });

  it('respects a native reader that rejects legacy metadata', () => {
    const read = getDefinitionReader({
      ɵgetInjectableDef: () => null,
    });
    expect(
      read({ ngInjectableDef: { providedIn: 'root' } }),
    ).toBeNull();
  });
});
