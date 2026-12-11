import { Injectable } from '@angular/core';

import coreReflectProvidedIn from './core.reflect.provided-in';

@Injectable({ providedIn: 'root' })
class Parent {}

class Child extends Parent {}

describe('core.reflect.provided-in', () => {
  it('reads the registration of the requested class', () => {
    expect(coreReflectProvidedIn(Parent)).toBe('root');
    expect(coreReflectProvidedIn(Child)).toBeUndefined();
  });
});
