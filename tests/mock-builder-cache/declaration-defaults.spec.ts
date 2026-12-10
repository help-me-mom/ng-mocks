import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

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
}

@Component({
  selector: 'cache-field-owner',
  standalone: true,
  template: '',
})
class FieldOwner {
  public readonly service = inject(ValueService);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('MockBuilder:global declaration defaults', () => {
  afterEach(() => {
    ngMocks.globalWipe(ValueService);
    ngMocks.defaultConfig(FieldOwner);
  });

  it('uses the same global concrete keep for cold and warm builders', async () => {
    MockBuilder(ConstructorOwner)
      .keep(FieldOwner, { rootDependencies: 'keep' })
      .build();
    ngMocks.globalKeep(ValueService);
    await MockBuilder(ConstructorOwner).keep(FieldOwner, {
      rootDependencies: 'keep',
    });

    const warmConstructor =
      TestBed.createComponent(ConstructorOwner).componentInstance
        .service;
    const warmField =
      TestBed.createComponent(FieldOwner).componentInstance.service;
    const warmRoot = TestBed.inject(ValueService);

    TestBed.resetTestingModule();
    await MockBuilder(ConstructorOwner).keep(FieldOwner, {
      rootDependencies: 'keep',
    });

    const coldConstructor =
      TestBed.createComponent(ConstructorOwner).componentInstance
        .service;
    const coldField =
      TestBed.createComponent(FieldOwner).componentInstance.service;
    const coldRoot = TestBed.inject(ValueService);
    expect(coldConstructor.value).toBe('real');
    expect(coldField).toBe(coldConstructor);
    expect(coldRoot).toBe(coldConstructor);
    expect(warmConstructor.value).toBe('real');
    expect(warmField).toBe(warmConstructor);
    expect(warmRoot).toBe(warmConstructor);
  });

  it('uses the base root policy after wiping a declaration customisation', async () => {
    ngMocks.defaultConfig(FieldOwner, { rootDependencies: 'mock' });
    ngMocks.globalWipe(FieldOwner);
    await MockBuilder(FieldOwner).keep(NG_MOCKS_ROOT_PROVIDERS);

    const instance =
      TestBed.createComponent(FieldOwner).componentInstance;
    expect(isMockOf(instance.service, ValueService)).toBe(false);
    expect(instance.service).toBe(TestBed.inject(ValueService));
  });
});

describe('MockBuilder:faster declaration defaults', () => {
  ngMocks.faster();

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
