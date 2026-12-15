import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockBuilder, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');
const TARGET = new InjectionToken<string>('target');

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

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

  it('reuses spies after the same runner is selected again', async () => {
    commonJs.ngMocks.autoSpy('jest');
    try {
      await MockBuilder().mock(TargetService);
      const instance = TestBed.inject(TargetService);
      instance.read();
      expect(instance.read).toHaveBeenCalledTimes(1);
      TestBed.resetTestingModule();

      commonJs.ngMocks.autoSpy('jest');
      try {
        await commonJs.MockBuilder().mock(TargetService);
        expect(TestBed.inject(TargetService)).toBe(instance);
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a spy stored through accessors from both package entries', async () => {
    const token = new InjectionToken<{ read: () => string }>(
      'accessor',
    );
    commonJs.MockInstance.remember();
    ngMocks.autoSpy('default');
    try {
      commonJs.MockInstance(token, () => {
        const value = { read: () => 'original' };
        ngMocks.stub(value, 'read', 'get');
        commonJs.ngMocks.stub(value, 'read', 'set');
        value.read = commonJs.MockService(TargetService).read;
        return value;
      });
      await MockBuilder().mock(token);
      const previous = TestBed.inject(token);
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await commonJs.MockBuilder().mock(token);
      expect(TestBed.inject(token)).toBe(previous);
      TestBed.resetTestingModule();

      commonJs.ngMocks.autoSpy(() => () => 'updated');
      try {
        await MockBuilder().mock(token);
        expect(TestBed.inject(token).read()).toBe('updated');
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      ngMocks.autoSpy('reset');
      commonJs.MockInstance.restore();
    }
  });

  it('tracks a nested CommonJS accessor configured before the ESM build', async () => {
    class Client {
      public service = new TargetService();
    }

    const client = new Client();
    const token = new InjectionToken<{ client: Client }>('client');
    commonJs.ngMocks.stub(client, 'service', 'get');
    commonJs.ngMocks.stub(client, 'service', 'set');
    commonJs.MockInstance.remember();
    ngMocks.autoSpy('default');
    try {
      commonJs.MockInstance(token, () => {
        client.service = commonJs.MockService(TargetService);
        return { client };
      });
      await MockBuilder().mock(token);
      const previous = TestBed.inject(token).client.service;
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'updated');
      try {
        await commonJs.MockBuilder().mock(token);
        expect(TestBed.inject(token).client.service.read()).toBe(
          'updated',
        );
        expect(previous.read()).toBeUndefined();
      } finally {
        commonJs.ngMocks.autoSpy('reset');
      }
    } finally {
      ngMocks.autoSpy('reset');
      commonJs.MockInstance.restore();
    }
  });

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
