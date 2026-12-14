import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockBuilder, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');
const TARGET = new InjectionToken<string>('target');

describe('package entries:provider cache', () => {
  afterEach(ngMocks.reset);

  it('isolates a fresh CommonJS provider from a changed ESM recipe', async () => {
    const first = { provide: TARGET, useValue: 'initial' };
    MockBuilder().provide(first).build();
    first.useValue = 'updated';

    await commonJs.MockBuilder().provide({
      provide: TARGET,
      useValue: 'initial',
    });
    expect(TestBed.inject(TARGET)).toBe('initial');
  });

  it('reuses equivalent value providers across entries', () => {
    const first = commonJs
      .MockBuilder()
      .provide({ provide: TARGET, useValue: 'initial' })
      .build();
    const second = MockBuilder()
      .provide({ provide: TARGET, useValue: 'initial' })
      .build();

    expect(second.providers![0]).toBe(first.providers![0]);
    TestBed.configureTestingModule(second);
    expect(TestBed.inject(TARGET)).toBe('initial');
  });
});

describe('package entries:faster provider cache', () => {
  ngMocks.faster();

  it('refreshes a CommonJS factory when its receiver loses a field', async () => {
    const recipe = {
      provide: TARGET,
      value: 'initial',
      useFactory(): string {
        return this.value ?? 'default';
      },
    };
    await commonJs.MockBuilder().provide(recipe);
    expect(TestBed.inject(TARGET)).toBe('initial');
    TestBed.resetTestingModule();

    Reflect.deleteProperty(recipe, 'value');
    await MockBuilder().provide(recipe);
    expect(TestBed.inject(TARGET)).toBe('default');
  });
});
