import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('first');
const SECOND = new InjectionToken<string>('second');
const MULTI = new InjectionToken<string[]>('multi');

@NgModule({ providers: [{ provide: FIRST, useValue: 'base' }] })
class TargetModule {}

describe('ng-mocks-guts:forwarded providers', () => {
  it('retains the module providers of a nested wrapper with no providers', () => {
    @NgModule({ imports: [{ ngModule: TargetModule }] })
    class NestedModule {}

    const metadata = ngMocks.guts(FIRST, NestedModule);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('base');
  });

  it('resolves a shared keep choice and direct recipes once per call', () => {
    let reads = 0;
    let current = FIRST;
    const token = forwardRef(() => {
      reads += 1;
      return current;
    });
    const recipes = [
      { provide: token, useValue: 'first' },
      { provide: token, useValue: 'last' },
    ];

    ngMocks.guts(token, recipes);
    expect(reads).toBe(1);
    current = SECOND;
    const metadata = ngMocks.guts(token, recipes);
    expect(reads).toBe(2);
    expect(recipes[0].provide).toBe(token);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SECOND)).toBe('last');
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('shares a provider reference between a wrapper and an unpacked module', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return { provide: FIRST, useValue: 'shared' };
    });
    @NgModule({ providers: [provider] })
    class ProviderModule {}

    const metadata = ngMocks.guts(FIRST, [
      { ngModule: TargetModule, providers: [provider] },
      ProviderModule,
    ]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('shared');
  });

  it('resolves a bare module and its wrapper to the same module once', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return TargetModule;
    });
    const metadata = ngMocks.guts(FIRST, [
      dependency,
      {
        ngModule: dependency,
        providers: [{ provide: FIRST, useValue: 'wrapper' }],
      },
    ]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('wrapper');
  });

  it('resolves an excluded token once without reading its wrapper value', () => {
    let reads = 0;
    let values = 0;
    const token = forwardRef(() => {
      reads += 1;
      return SECOND;
    });
    const wrapper = {
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          get useValue() {
            values += 1;
            return 'excluded';
          },
        },
      ],
    };

    const metadata = ngMocks.guts(FIRST, wrapper, token);
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('base');
    expect(() => ngMocks.get(SECOND)).toThrow();
    expect(values).toBe(0);
  });

  it('keeps a provider that exposes its token through a proxy', () => {
    const recipe = new Proxy(
      { provide: FIRST, useValue: 'configured' },
      {
        getOwnPropertyDescriptor: (target, key) => {
          return key === 'provide'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key);
        },
      },
    );

    TestBed.configureTestingModule(ngMocks.guts(FIRST, recipe));
    expect(ngMocks.get(FIRST)).toBe('configured');
  });

  it('keeps an alias with a token getter and an unset factory', () => {
    let reads = 0;
    const recipe = {
      get provide() {
        reads += 1;
        return FIRST;
      },
      useFactory: undefined,
      useExisting: 'source',
    };
    const metadata = ngMocks.guts(
      [FIRST, 'source'],
      [recipe, { provide: 'source', useValue: 'retained' }],
    );

    // Resolving the token must leave Angular free to select the alias.
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('retained');
    expect(reads).toBe(1);
  });

  it('keeps a direct multi alias to a forwarded token', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return FIRST;
    });
    const metadata = ngMocks.guts(token, [
      { provide: FIRST, useValue: 'real' },
      { provide: MULTI, useExisting: token, multi: true },
    ]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['real']);
  });

  it('leaves a direct multi alias getter idle when its token is explicitly mocked', () => {
    let reads = 0;
    ngMocks.globalMock(MULTI);
    try {
      const metadata = ngMocks.guts(FIRST, [
        { provide: FIRST, useValue: 'real' },
        {
          provide: MULTI,
          get useExisting() {
            reads += 1;
            return FIRST;
          },
          multi: true,
        },
      ]);

      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(ngMocks.get(FIRST)).toBe('real');
      expect(() => ngMocks.get(MULTI)).toThrow();
    } finally {
      ngMocks.globalWipe(MULTI);
    }
  });

  it('reads a direct multi alias getter once when selecting a kept target', () => {
    let reads = 0;
    const metadata = ngMocks.guts(FIRST, [
      { provide: FIRST, useValue: 'real' },
      {
        provide: MULTI,
        get useExisting() {
          reads += 1;
          return FIRST;
        },
        multi: true,
      },
    ]);

    // Angular reads the retained recipe when it creates the injector.
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['real']);
  });

  it('keeps a wrapper multi alias to a forwarded token', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return FIRST;
    });
    const metadata = ngMocks.guts(token, {
      ngModule: TargetModule,
      providers: [
        { provide: MULTI, useExisting: token, multi: true },
      ],
    });

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps a wrapper alias when the target token has a provide field', () => {
    const target = new InjectionToken<string>('target');
    Object.defineProperty(target, 'provide', { value: SECOND });
    const metadata = ngMocks.guts(target, {
      ngModule: TargetModule,
      providers: [
        { provide: target, useValue: 'real' },
        { provide: MULTI, useExisting: target, multi: true },
      ],
    });

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['real']);
    expect(() => ngMocks.get(SECOND)).toThrow();
  });

  it('resolves a shared useClass reference once for both mocks', () => {
    @Injectable()
    class Service {}
    const first = new InjectionToken<Service>('first');
    const second = new InjectionToken<Service>('second');
    let reads = 0;
    const implementation = forwardRef(() => {
      reads += 1;
      return Service;
    });
    const metadata = ngMocks.guts(undefined, [
      { provide: first, useClass: implementation },
      { provide: second, useClass: implementation },
    ]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(first), Service)).toBe(true);
    expect(isMockOf(ngMocks.get(second), Service)).toBe(true);
  });

  it('shares a useClass reference between a declared pipe and a token', () => {
    @Pipe({
      name: 'forwardedProvider',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class TargetPipe implements PipeTransform {
      public transform(value: string): string {
        return value;
      }
    }
    @NgModule({ declarations: [TargetPipe] })
    class PipeModule {}

    const token = new InjectionToken<TargetPipe>('pipe');
    let reads = 0;
    const implementation = forwardRef(() => {
      reads += 1;
      return TargetPipe;
    });
    const metadata = ngMocks.guts(undefined, {
      ngModule: PipeModule,
      providers: [
        { provide: TargetPipe, useClass: implementation },
        { provide: token, useClass: implementation },
      ],
    });

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(TargetPipe), TargetPipe, 'p')).toBe(
      true,
    );
    expect(isMockOf(ngMocks.get(token), TargetPipe, 'p')).toBe(true);
  });

  it('preserves a re-exported class provider without adding a fallback', () => {
    class Service {}
    const value = new Service();
    const token = forwardRef(() => Service);
    @NgModule({ providers: [{ provide: token, useValue: value }] })
    class ExportedModule {}
    @NgModule({ exports: [ExportedModule] })
    class ReexportModule {}

    const metadata = ngMocks.guts([Service, ReexportModule]);

    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service)).toBe(value);
  });

  it('preserves a class provider added by TestBed without adding a fallback', () => {
    class Service {}
    const value = new Service();
    @NgModule({})
    class OverriddenModule {}

    TestBed.overrideModule(OverriddenModule, {
      add: { providers: [{ provide: Service, useValue: value }] },
    });
    const metadata = ngMocks.guts([Service, OverriddenModule]);

    // A fallback in the testing module would replace the supplied instance.
    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service)).toBe(value);
  });

  it('reuses the kept token when checking for a fallback class provider', () => {
    class Service {}
    const value = new Service();
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return Service;
    });
    @NgModule({ providers: [{ provide: token, useValue: value }] })
    class KeptModule {}

    const metadata = ngMocks.guts([token, KeptModule]);

    expect(reads).toBe(1);
    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service)).toBe(value);
  });
});
