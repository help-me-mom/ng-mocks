import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class ValueService {
  public readonly value = 'real';
}

@Component({
  selector: 'cache-constructor-owner',
  standalone: true,
  template: '',
})
class ConstructorOwner {
  public constructor(public readonly service: ValueService) {}

  public fasterConstructorOwner() {}
}

@Component({
  selector: 'cache-field-owner',
  standalone: true,
  template: '',
})
class FieldOwner {
  public readonly service = inject(ValueService);

  public fasterFieldOwner() {}
}

/**
 * An unused declaration's default should not invalidate the active module.
 * Check both the compilation count and the injected service after reset.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15719
 */
describe('ngMocks.faster:declaration defaults', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  afterEach(() => ngMocks.defaultConfig(FieldOwner));

  it('retains the testing module when only an unused declaration default changes', async () => {
    let compilations = 0;
    const onCompile = () => {
      compilations += 1;
    };
    await MockBuilder(ConstructorOwner).beforeCompileComponents(
      onCompile,
    );
    const original = TestBed.inject(ValueService);

    // In faster mode a reset request defers teardown until the setup actually changes.
    TestBed.resetTestingModule();
    ngMocks.defaultConfig(FieldOwner, { rootDependencies: 'keep' });
    await MockBuilder(ConstructorOwner).beforeCompileComponents(
      onCompile,
    );

    expect(compilations).toBe(1);
    expect(TestBed.inject(ValueService)).toBe(original);
  });
});
