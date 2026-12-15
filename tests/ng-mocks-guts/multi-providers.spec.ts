import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

const MULTI = new InjectionToken<TargetService[]>('multi');
const shared = {
  provide: forwardRef(() => MULTI),
  multi: true,
  useClass: TargetService,
};

@NgModule({ providers: [shared] })
class TargetModule {}

describe('ng-mocks-guts:multi providers', () => {
  it('leaves unrelated imported provider lists lazy when no recipe needs sharing', () => {
    let reads = 0;
    let providers: Provider[] = [];
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return providers;
      },
      // TestBed applies and restores overrides when configuring the injector.
      set providers(value: Provider[]) {
        providers = value;
      },
    };
    @NgModule({ imports: [wrapper] })
    class KeptModule {}
    const value = new TargetService();
    const token = new InjectionToken<TargetService[]>('values');
    const forwarded = forwardRef(() => token);
    const single = new InjectionToken<TargetService>('single');
    const metadata = ngMocks.guts(
      [KeptModule, token, TargetService, single],
      [
        { provide: forwarded, multi: true, useValue: value },
        {
          provide: forwarded,
          multi: true,
          useExisting: TargetService,
        },
        {
          provide: forwardRef(() => single),
          multi: false,
          useClass: TargetService,
        },
        TargetService,
      ],
    );

    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    const values = ngMocks.get(token);
    expect(values[0]).toBe(value);
    expect(values[1]).toBe(ngMocks.get(TargetService));
    expect(ngMocks.get(single) instanceof TargetService).toBe(true);
    expect(ngMocks.get(single)).not.toBe(ngMocks.get(TargetService));
  });

  it('keeps a forwarded multi provider when a proxy hides its flag descriptor', () => {
    const recipe = new Proxy(shared, {
      getOwnPropertyDescriptor: (target, key) =>
        key === 'multi'
          ? undefined
          : Object.getOwnPropertyDescriptor(target, key),
    });

    TestBed.configureTestingModule(ngMocks.guts(MULTI, recipe));
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(1);
    expect(values[0] instanceof TargetService).toBe(true);
  });

  it('preserves a forwarded multi class shared with a kept import', () => {
    // View Engine and Ivy can differ when a provider object is registered twice.
    TestBed.configureTestingModule({
      imports: [TargetModule],
      providers: [shared],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts([TargetModule, MULTI], shared),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('shares a forwarded multi class registered through a re-export', () => {
    @NgModule({ exports: [TargetModule] })
    class ReexportModule {}

    TestBed.configureTestingModule({
      imports: [ReexportModule],
      providers: [shared],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts([ReexportModule, MULTI], shared),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a forwarded multi factory shared by a mocked module and its wrapper', () => {
    const recipe = {
      provide: forwardRef(() => MULTI),
      multi: true,
      useFactory: () => new TargetService(),
    };
    @NgModule({ providers: [recipe] })
    class FactoryModule {}
    const wrapper = { ngModule: FactoryModule, providers: [recipe] };
    TestBed.configureTestingModule({ imports: [wrapper] });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(MULTI, wrapper));
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] instanceof TargetService).toBe(true);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('keeps distinct class recipes separate even when their forwarded token is shared', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([TargetModule, MULTI], { ...shared }),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });

  it('shares an unpacked registration with a later import while keeping a separate direct recipe', () => {
    @NgModule({ providers: [shared] })
    class UnpackedModule {}
    const separate = { ...shared };
    TestBed.configureTestingModule({
      imports: [UnpackedModule, TargetModule],
      providers: [separate],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    // The later import moves the unpacked provider into a temporary module.
    TestBed.configureTestingModule(
      ngMocks.guts(
        [TargetModule, MULTI],
        [UnpackedModule, TargetModule, separate],
      ),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(3);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(values[1]).not.toBe(values[2]);
  });

  it('keeps the resolved token when the module sharing a recipe was excluded', () => {
    const other = new InjectionToken<TargetService[]>('other');
    let token = MULTI;
    const recipe = {
      provide: forwardRef(() => token),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({ providers: [recipe] })
    class ExcludedModule {}

    const metadata = ngMocks.guts(
      MULTI,
      [ExcludedModule, recipe],
      ExcludedModule,
    );
    token = other;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI).length).toBe(1);
    expect(() => ngMocks.get(other)).toThrow();
  });
});
