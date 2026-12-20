import {
  forwardRef,
  Injectable,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class FirstService {
  public read() {
    return 'first';
  }
}

@Injectable()
class SecondService {
  public read() {
    return 'second';
  }
}

/**
 * Resolving a forwarded token at first injection could select the wrong class and default mock.
 * Check direct factory calls, copied providers, module wrappers and registration after reset.
 * A shared reference resolves once per build and repeated multi providers retain Angular's identity.
 */
describe('MockProvider:registered reference', () => {
  afterEach(() => {
    ngMocks.defaultMock(FirstService);
    ngMocks.defaultMock(SecondService);
  });

  it('resolves the reference when the factory is called before registration', () => {
    const provider = MockProvider(forwardRef(() => FirstService));
    const service: FirstService = provider.useFactory();

    expect(service instanceof FirstService).toBe(true);
    expect(service.read()).toBeUndefined();
  });

  it('uses the class registered in each injector for the mock and its default', () => {
    ngMocks.defaultMock(FirstService, () => ({
      read: () => 'first mock',
    }));
    ngMocks.defaultMock(SecondService, () => ({
      read: () => 'second mock',
    }));
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    TestBed.configureTestingModule({ providers: [provider] });
    // Angular registers the providers before the first service request.
    ngMocks.get(Injector);
    service = SecondService;
    const first = ngMocks.get(FirstService);
    expect(first instanceof FirstService).toBe(true);
    expect(first.read()).toBe('first mock');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provider] });
    const second = ngMocks.get(SecondService);
    expect(second instanceof SecondService).toBe(true);
    expect(second.read()).toBe('second mock');
    expect(first.read()).toBe('first mock');
  });

  it('uses the class registered by a module wrapper before the first request', () => {
    @NgModule({})
    class WrappedFeatureModule {}

    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    TestBed.configureTestingModule({
      imports: [
        { ngModule: WrappedFeatureModule, providers: [provider] },
      ],
    });
    ngMocks.get(Injector);
    service = SecondService;

    expect(ngMocks.get(FirstService) instanceof FirstService).toBe(
      true,
    );
  });

  it('uses the class registered by a copy of the factory provider', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    TestBed.configureTestingModule({ providers: [{ ...provider }] });
    ngMocks.get(Injector);
    service = SecondService;

    expect(ngMocks.get(FirstService) instanceof FirstService).toBe(
      true,
    );
  });

  it('keeps the registered class while another mock looks up an alias', () => {
    @Injectable()
    class Port {}

    @NgModule({
      providers: [{ provide: Port, useExisting: FirstService }],
    })
    class FeatureModule {}

    let service = FirstService;
    let reads = 0;
    const provider = MockProvider(
      forwardRef(() => {
        reads += 1;
        return service;
      }),
    );
    TestBed.configureTestingModule({
      imports: [MockModule(FeatureModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    service = SecondService;
    const alias = ngMocks.get(Port);

    expect(ngMocks.get(FirstService) instanceof FirstService).toBe(
      true,
    );
    expect(ngMocks.get(FirstService) === alias).toBe(false);
    expect(reads).toBe(registered);
  });

  it('resolves a token shared by two provider strategies once per build', () => {
    let reads = 0;
    const reference = forwardRef(() => {
      reads += 1;
      return FirstService;
    });
    const builder = MockBuilder()
      .provide({ provide: reference, useClass: FirstService })
      .provide(MockProvider(reference));
    const first = builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(first);
    expect(ngMocks.get(FirstService).read()).toBeUndefined();
  });

  it('preserves Angular instance identity for a repeated multi provider', () => {
    const direct = Object.assign(MockProvider(FirstService), {
      multi: true,
    });
    TestBed.configureTestingModule({ providers: [direct, direct] });
    const native: object = ngMocks.get(FirstService);
    expect(Array.isArray(native) ? native.length : 0).toBe(2);
    const shared = Array.isArray(native) && native[0] === native[1];
    TestBed.resetTestingModule();

    const provider = Object.assign(
      MockProvider(forwardRef(() => FirstService)),
      { multi: true },
    );
    TestBed.configureTestingModule({
      providers: [provider, provider],
    });
    const values: object = ngMocks.get(FirstService);
    expect(Array.isArray(values) ? values.length : 0).toBe(2);
    expect(Array.isArray(values) && values[0] === values[1]).toBe(
      shared,
    );
  });
});
