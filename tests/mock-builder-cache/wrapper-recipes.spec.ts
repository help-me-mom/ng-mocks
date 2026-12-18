import {
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@NgModule({})
class TargetModule {}

@Injectable()
class TargetService {}

@Injectable()
abstract class BaseService {
  public abstract read(): string;
}

@Injectable()
class ChildService extends BaseService {
  public read(): string {
    return 'real';
  }
}

const MULTI = new InjectionToken<string[]>('multi');

describe('MockBuilder:wrapper recipes', () => {
  afterEach(ngMocks.reset);

  it('leaves dependencies of a superseded wrapper factory unresolved', () => {
    const token = new InjectionToken<string>('replaced');
    let reads = 0;
    const wrapped = {
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          useFactory: () => 'original',
          deps: [
            forwardRef(() => {
              reads += 1;
              return TargetService;
            }),
          ],
        },
      ],
    };
    const builder = MockBuilder(wrapped).provide({
      provide: token,
      useValue: 'winner',
    });
    const first = builder.build().imports![0];
    expect(reads).toBe(0);
    const metadata = builder.build();
    expect(metadata.imports![0] === first).toBe(true);
    expect(first.providers[0] === wrapped.providers[0]).toBe(true);
    expect(reads).toBe(0);

    // View Engine can resolve the earlier registration when it compiles the module.
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token)).toBe('winner');

    TestBed.resetTestingModule();
    reads = 0;
    const restored = builder
      .keep(token)
      .provide(TargetService)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(restored);
    expect(ngMocks.get(token)).toBe('original');
  });

  it('selects the later wrapper when the same module is imported a second time', () => {
    let reads = 0;
    const wrapped = {
      ngModule: TargetModule,
      providers: [
        {
          provide: TargetService,
          useFactory: () => 'original',
          deps: [
            forwardRef(() => {
              reads += 1;
              return ChildService;
            }),
          ],
        },
      ],
    };
    MockBuilder(wrapped).build();
    expect(reads).toBe(1);

    reads = 0;
    const metadata = MockBuilder(wrapped)
      .keep({
        ngModule: TargetModule,
        providers: [TargetService],
      })
      .build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TargetService) instanceof TargetService).toBe(
      true,
    );
  });

  it('skips an earlier factory dependency when a later wrapper token changes', () => {
    const token = new InjectionToken<string>('target');
    const other = new InjectionToken<string>('other');
    let reads = 0;
    const early = {
      provide: token,
      useFactory: () => 'original',
      deps: [
        forwardRef(() => {
          reads += 1;
          return TargetService;
        }),
      ],
    };
    MockBuilder({
      ngModule: TargetModule,
      providers: [early, { provide: other, useValue: 'other' }],
    }).build();
    expect(reads).toBe(1);

    reads = 0;
    const metadata = MockBuilder({
      ngModule: TargetModule,
      providers: [early, { provide: token, useValue: 'winner' }],
    }).build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token)).toBe('winner');
  });

  it('skips a class dependency when a later import selects the same token', () => {
    const token = new InjectionToken<object>('target');
    const other = new InjectionToken<object>('other');
    let reads = 0;
    let current = other;
    // View Engine compiles plain object literals into new objects.
    const winner = new TargetService();
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          useClass: ChildService,
          deps: [
            forwardRef(() => {
              reads += 1;
              return TargetService;
            }),
          ],
        },
      ],
    }).keep({
      ngModule: TargetModule,
      providers: [
        { provide: forwardRef(() => current), useValue: winner },
      ],
    });
    builder.build();
    expect(reads).toBe(1);

    reads = 0;
    current = token;
    const metadata = builder.build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token)).toBe(winner);
  });

  it('leaves a discarded multi factory unread when reusing the wrapper', async () => {
    let reads = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: MULTI,
          multi: true,
          get useFactory() {
            reads += 1;
            return () => 'real';
          },
        },
      ],
    });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    await builder;

    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(reads).toBe(0);
  });

  it('skips the real factory and its dependencies when mocking a wrapper token', async () => {
    const token = new InjectionToken<object>('factory');
    let factories = 0;
    let dependencies = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          get useFactory() {
            factories += 1;
            return () => ({ value: 'real' });
          },
          deps: [
            forwardRef(() => {
              dependencies += 1;
              return TargetService;
            }),
          ],
        },
      ],
    });

    builder.build();
    await builder;

    expect(ngMocks.get(token)).toEqual({});
    expect(factories).toBe(0);
    expect(dependencies).toBe(0);
  });

  it('resolves a forwarded class only after a multi provider becomes a single provider', async () => {
    const token = new InjectionToken<TargetService>('service');
    let reads = 0;
    const recipe = {
      provide: token,
      multi: true,
      useClass: forwardRef(() => {
        reads += 1;
        return TargetService;
      }),
    };
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [recipe],
    });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    expect(reads).toBe(0);

    // The single provider needs the implementation to create its mock.
    recipe.multi = false;
    await builder;
    expect(isMockOf(ngMocks.get(token), TargetService)).toBe(true);
    expect(reads).toBe(1);
  });

  it('uses the real multi factory when the token is kept after a cached mock', async () => {
    let calls = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: MULTI,
          multi: true,
          get useFactory() {
            return () => {
              calls += 1;
              return 'real';
            };
          },
        },
      ],
    });

    builder.build();
    await builder.keep(MULTI);
    expect(ngMocks.get(MULTI)).toEqual(['real']);
    expect(calls).toBe(1);
  });

  it('updates the mocked class without resolving its real dependencies', async () => {
    @Injectable()
    class CurrentService {}
    const token = new InjectionToken<TargetService>('service');
    let current = TargetService;
    let dependencies = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          useClass: forwardRef(() => current),
          deps: [
            forwardRef(() => {
              dependencies += 1;
              return MULTI;
            }),
          ],
        },
      ],
    });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    current = CurrentService;
    await builder;
    expect(isMockOf(ngMocks.get(token), CurrentService)).toBe(true);
    expect(dependencies).toBe(0);
  });

  it('uses the implementation methods without resolving real dependencies for a class token', async () => {
    let dependencies = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: BaseService,
          useClass: ChildService,
          deps: [
            forwardRef(() => {
              dependencies += 1;
              return MULTI;
            }),
          ],
        },
      ],
    });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    await builder;
    const instance = ngMocks.get(BaseService);
    expect(typeof instance.read).toBe('function');
    expect(instance.read()).toBeUndefined();
    expect(dependencies).toBe(0);
  });

  it('reads a changing multi flag once for each build', async () => {
    let reads = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: MULTI,
          get multi() {
            reads += 1;
            return reads === 2;
          },
          useValue: 'real',
        },
      ],
    });
    builder.build();
    await builder;
    expect(reads).toBe(2);
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('reads the multi flag of a kept wrapper factory once per build', () => {
    let reads = 0;
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [
        {
          provide: MULTI,
          get multi() {
            reads += 1;
            return true;
          },
          useFactory: () => 'real',
        },
      ],
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);

    // Angular reads the flag again when it registers the factory.
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['real']);
  });

  it('reuses a kept MockProvider factory when the multi flag is omitted', () => {
    const token = new InjectionToken<string>('single');
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [MockProvider(token, () => 'real', 'useFactory')],
    });

    const first = builder.build().imports![0];
    const metadata = builder.build();
    expect(metadata.imports![0]).toBe(first);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token)).toBe('real');
  });

  it('reuses a directive value recipe without a class field', () => {
    @Directive({
      selector: '[wrapperValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ValueDirective {}
    @NgModule({ declarations: [ValueDirective] })
    class WrapperValueModule {}
    const builder = MockBuilder().mock({
      ngModule: WrapperValueModule,
      providers: [{ provide: ValueDirective, useValue: {} }],
    });
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
  });

  it('stops sharing a directive mock when its wrapper adds explicit dependencies', () => {
    @Directive({
      selector: '[wrapperProvider]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class WrapperDirective {}
    @NgModule({ declarations: [WrapperDirective] })
    class WrapperModule {}
    const recipe = {
      provide: WrapperDirective,
      useClass: WrapperDirective,
    };
    const builder = MockBuilder().mock({
      ngModule: WrapperModule,
      providers: [recipe],
    });

    const first = builder.build();
    expect(builder.build().imports![0]).toBe(first.imports![0]);
    Object.assign(recipe, { deps: [] });
    const current = builder.build();
    expect(current.imports![0]).not.toBe(first.imports![0]);
    TestBed.configureTestingModule(current);
    // The independent provider no longer has the directive rendering API.
    expect('__render' in ngMocks.get(WrapperDirective)).toBe(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(first);
    expect('__render' in ngMocks.get(WrapperDirective)).toBe(true);
  });

  it('does not reuse a separate wrapper with a different class implementation', async () => {
    const token = new InjectionToken<TargetService>('service');
    const first = MockBuilder()
      .mock({
        ngModule: TargetModule,
        providers: [{ provide: token, useClass: TargetService }],
      })
      .build();
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [{ provide: token, useClass: ChildService }],
    });

    expect(builder.build().imports![0]).not.toBe(first.imports![0]);
    await builder;
    expect(isMockOf(ngMocks.get(token), ChildService)).toBe(true);
  });

  it('resolves a forwarded implementation for a class token only at injection', async () => {
    let implementations = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: BaseService,
          useClass: forwardRef(() => {
            implementations += 1;
            return ChildService;
          }),
        },
      ],
    });
    builder.build();
    await builder;
    expect(implementations).toBe(0);
    expect(ngMocks.get(BaseService).read()).toBeUndefined();
    expect(implementations).toBe(1);
  });

  it('reads each mock factory input only when Angular injects its token', async () => {
    const token = new InjectionToken<string>('value');
    let values = 0;
    let implementations = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          get useValue() {
            values += 1;
            return 'real';
          },
        },
        {
          provide: BaseService,
          get useClass() {
            implementations += 1;
            return ChildService;
          },
        },
      ],
    });

    builder.build();
    await builder;
    expect(values).toBe(0);
    expect(implementations).toBe(0);

    expect(ngMocks.get(token)).toBe('');
    expect(values).toBe(1);
    expect(implementations).toBe(0);
    expect(ngMocks.get(BaseService).read()).toBeUndefined();
    expect(implementations).toBe(1);
  });

  it('updates a mocked value when false changes to zero', async () => {
    const token = new InjectionToken<boolean | number>('value');
    const recipe: {
      provide: typeof token;
      useValue: boolean | number;
    } = {
      provide: token,
      useValue: false,
    };
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [recipe],
    });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    recipe.useValue = 0;
    expect(builder.build().imports![0]).not.toBe(first);
    await builder;
    expect(ngMocks.get(token)).toBe(0);
  });

  it('leaves the wrapper class unresolved when the token has an explicit mock', async () => {
    const token = new InjectionToken<TargetService>('service');
    const supplied = new TargetService();
    let implementations = 0;
    const builder = MockBuilder()
      .mock({
        ngModule: TargetModule,
        providers: [
          {
            provide: token,
            useClass: forwardRef(() => {
              implementations += 1;
              return TargetService;
            }),
          },
        ],
      })
      .mock(token, supplied);

    builder.build();
    await builder;
    expect(ngMocks.get(token)).toBe(supplied);
    expect(implementations).toBe(0);
  });

  it('reuses equivalent class recipes in separate wrappers', async () => {
    const token = new InjectionToken<TargetService>('service');
    const first = MockBuilder()
      .mock({
        ngModule: TargetModule,
        providers: [
          { provide: token, useClass: TargetService, deps: [] },
        ],
      })
      .build();
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        { provide: token, useClass: TargetService, deps: [] },
      ],
    });

    expect(builder.build().imports![0]).toBe(first.imports![0]);
    await builder;
    expect(isMockOf(ngMocks.get(token), TargetService)).toBe(true);
  });

  it('leaves the cached factory unread after its global keep expires', async () => {
    let reads = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: MULTI,
          multi: true,
          get useFactory() {
            reads += 1;
            return () => 'real';
          },
        },
      ],
    });

    ngMocks.globalKeep(MULTI);
    try {
      builder.build();
    } finally {
      ngMocks.globalWipe(MULTI);
    }

    // The next build drops this registration before it needs the factory.
    const previous = reads;
    await builder;
    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(reads).toBe(previous);
  });

  it('updates a nested wrapper when a factory changes to a value', async () => {
    const token = new InjectionToken<string>('value');
    const recipe = { provide: token };
    Object.setPrototypeOf(recipe, { useFactory: () => 'real' });
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [[recipe]],
    });

    builder.build();
    Object.setPrototypeOf(recipe, { useValue: 'real' });
    await builder;
    expect(ngMocks.get(token)).toBe('');
  });

  it('selects a changed class getter once when rebuilding the wrapper', async () => {
    const token = new InjectionToken<TargetService>('service');
    let target = TargetService;
    let reads = 0;
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        {
          provide: token,
          get useClass() {
            reads += 1;
            return target;
          },
        },
      ],
    });

    builder.build();
    target = ChildService;
    reads = 0;
    await builder;
    expect(reads).toBe(1);
    expect(isMockOf(ngMocks.get(token), ChildService)).toBe(true);
  });

  it('stops keeping a wrapper class when its getter selects a different service', async () => {
    const token = new InjectionToken<TargetService>('service');
    let reads = 0;
    const recipe = {
      provide: token,
      get useClass() {
        reads += 1;
        return reads === 1 ? TargetService : ChildService;
      },
    };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [recipe] })
      .keep(TargetService);

    builder.build();
    expect(reads).toBe(1);
    await builder;
    expect(reads).toBe(2);
    expect(isMockOf(ngMocks.get(token), ChildService)).toBe(true);
  });

  it('drops a multi alias when its getter stops selecting the kept service', async () => {
    const other = new InjectionToken<string>('other');
    let reads = 0;
    const recipe = {
      provide: MULTI,
      multi: true,
      get useExisting() {
        reads += 1;
        return reads === 1 ? TargetService : other;
      },
    };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [recipe] })
      .keep(TargetService)
      .provide({ provide: other, useValue: 'unexpected' });

    builder.build();
    expect(reads).toBe(1);
    await builder;
    expect(reads).toBe(2);
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('distinguishes a forwarded empty token from a discarded empty alias', async () => {
    const recipe = { provide: MULTI, multi: true, useExisting: '' };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [recipe] })
      .keep('')
      .provide({ provide: '', useValue: 'kept' });

    builder.build();
    Object.assign(recipe, { useExisting: forwardRef(() => '') });
    await builder;
    expect(ngMocks.get(MULTI)).toEqual(['kept']);
  });

  it('discards a literal empty alias after keeping the forwarded empty token', async () => {
    const recipe = {
      provide: MULTI,
      multi: true,
      useExisting: forwardRef(() => ''),
    };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [recipe] })
      .keep('')
      .provide({ provide: '', useValue: 'kept' });

    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    Object.assign(recipe, { useExisting: '' });
    // Ivy also throws for a stale registration with an empty alias.
    expect(builder.build().imports![0]).not.toBe(first);
    await builder;
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps an alias that replaces an empty token after a cached multi mock', async () => {
    const multi = new InjectionToken<TargetService[]>('multi');
    const recipe = {
      provide: multi,
      multi: true,
      useExisting: '' as string | typeof TargetService,
    };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [recipe] })
      .keep(TargetService);

    const cached = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(cached);
    recipe.useExisting = TargetService;
    await builder;
    expect(ngMocks.get(multi)).toEqual([ngMocks.get(TargetService)]);
  });

  it('follows a kept alias when a nested wrapper selects another token', async () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const alias = new InjectionToken<string>('alias');
    let target = first;
    const recipe = {
      provide: alias,
      useExisting: forwardRef(() => target),
    };
    const builder = MockBuilder()
      .mock({ ngModule: TargetModule, providers: [[recipe]] })
      .keep(alias)
      .provide({ provide: first, useValue: 'first' })
      .provide({ provide: second, useValue: 'second' });

    const initial = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(initial);
    target = second;
    expect(builder.build().imports![0]).not.toBe(initial);
    await builder;
    expect(ngMocks.get(alias)).toBe('second');
  });
});
