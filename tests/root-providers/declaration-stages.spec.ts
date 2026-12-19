import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class SharedService {
  public readonly name = 'real';
}

@Component({
  selector: 'stage-constructor',
  standalone: true,
  template: '',
})
class ConstructorComponent {
  public constructor(public readonly service: SharedService) {}
}

@Component({
  selector: 'stage-inject',
  standalone: true,
  template: '',
})
class InjectComponent {
  public readonly service = inject(SharedService);
  public readonly repeated = inject(SharedService);
}

describe('root-providers:staged configuration', () => {
  it('keeps the field dependency after an earlier automatic constructor mock', async () => {
    TestBed.configureTestingModule(
      MockBuilder(ConstructorComponent).build(),
    );
    await MockBuilder().keep(InjectComponent, {
      rootDependencies: 'keep',
    });
    const mocked = TestBed.createComponent(ConstructorComponent)
      .componentInstance.service;
    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(isMockOf(mocked, SharedService)).toBe(true);
    expect(target.service.name).toBe('real');
    expect(target.repeated).toBe(target.service);
    expect(target.service).not.toBe(mocked);
  });

  it('keeps the field dependency before a later automatic constructor mock', async () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(InjectComponent, { rootDependencies: 'keep' })
        .build(),
    );
    await MockBuilder(ConstructorComponent);
    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    const mocked = TestBed.createComponent(ConstructorComponent)
      .componentInstance.service;
    expect(target.service.name).toBe('real');
    expect(target.repeated).toBe(target.service);
    expect(isMockOf(mocked, SharedService)).toBe(true);
    expect(target.service).not.toBe(mocked);
  });

  it('retains the explicit provider in a later setup with a scoped keep', async () => {
    const explicit = new SharedService();
    TestBed.configureTestingModule(
      MockBuilder(ConstructorComponent).build(),
    );
    await MockBuilder()
      .keep(InjectComponent, { rootDependencies: 'keep' })
      .provide({ provide: SharedService, useValue: explicit });
    expect(
      TestBed.createComponent(InjectComponent).componentInstance
        .service,
    ).toBe(explicit);
    expect(
      TestBed.createComponent(ConstructorComponent).componentInstance
        .service,
    ).toBe(explicit);
  });

  it('applies the second declaration policy after a shared TestBed setup', async () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(NG_MOCKS_ROOT_PROVIDERS)
        .keep(ConstructorComponent, { rootDependencies: 'keep' })
        .build(),
    );
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(InjectComponent, { rootDependencies: 'mock' });
    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    const original = TestBed.createComponent(
      ConstructorComponent,
    ).componentInstance;
    expect(isMockOf(target.service, SharedService)).toBe(true);
    expect(target.service).toBe(target.repeated);
    expect(original.service.name).toBe('real');
    expect(TestBed.inject(SharedService)).toBe(original.service);
  });

  it('keeps the first declaration policy when the second setup requests the real service', async () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(NG_MOCKS_ROOT_PROVIDERS)
        .keep(InjectComponent, { rootDependencies: 'mock' })
        .build(),
    );
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ConstructorComponent, { rootDependencies: 'keep' });
    const original = TestBed.createComponent(
      ConstructorComponent,
    ).componentInstance;
    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(original.service.name).toBe('real');
    expect(TestBed.inject(SharedService)).toBe(original.service);
    expect(isMockOf(target.service, SharedService)).toBe(true);
    expect(target.service).toBe(target.repeated);
  });
});
