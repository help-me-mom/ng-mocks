import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

@Injectable()
class TargetService {}

const SHARED = new InjectionToken<TargetService[]>('shared');
const sharedRecipe = {
  provide: forwardRef(() => SHARED),
  multi: true,
  useClass: TargetService,
};
const DIRECT = new InjectionToken<TargetService[]>('direct');
const directRecipe = {
  provide: DIRECT,
  multi: true,
  useClass: TargetService,
};

@NgModule({ providers: [sharedRecipe, directRecipe] })
class SharedModule {}

@NgModule({
  imports: [{ ngModule: TargetModule, providers: [sharedRecipe] }],
})
class WrappedModule {}

describe('MockBuilder:multi providers', () => {
  afterEach(ngMocks.reset);

  it('does not resolve providers of an excluded nested wrapper', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class WrapperParentModule {}

    MockBuilder(WrapperParentModule)
      .exclude(TargetModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(0);
  });

  it('resolves a direct recipe even when an excluded wrapper lists it', () => {
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return DIRECT;
      }),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [recipe] }],
    })
    class ExcludedWrapperModule {}

    const metadata = MockBuilder(ExcludedWrapperModule)
      .exclude(TargetModule)
      .provide(recipe)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(reads).toBe(1);
  });

  it('does not resolve a direct provider inside an excluded module', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({ providers: [provider] })
    class ExcludedProvidersModule {}
    @NgModule({ imports: [ExcludedProvidersModule] })
    class ProvidersRootModule {}

    MockBuilder(ProvidersRootModule)
      .exclude(ExcludedProvidersModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(0);
  });

  it('respects a global exclusion until the module is kept locally', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return directRecipe;
    });
    @NgModule({ providers: [provider] })
    class GlobalProvidersModule {}
    @NgModule({ imports: [GlobalProvidersModule] })
    class GlobalRootModule {}

    ngMocks.globalExclude(GlobalProvidersModule);
    try {
      MockBuilder(GlobalRootModule).build();
      expect(reads).toBe(0);

      const meta = MockBuilder(GlobalRootModule)
        .keep(GlobalProvidersModule)
        .build();
      TestBed.configureTestingModule(meta);
      expect(ngMocks.get(DIRECT)[0] instanceof TargetService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(GlobalProvidersModule);
    }
  });

  it('does not resolve a nested wrapper inside an excluded parent', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class ForwardRefParentModule {}
    @NgModule({ imports: [ForwardRefParentModule] })
    class ForwardRefRootModule {}

    MockBuilder(ForwardRefRootModule)
      .exclude(ForwardRefParentModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(0);
  });

  it('does not read a wrapper getter inside an excluded parent', () => {
    let reads = 0;
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return [sharedRecipe];
      },
    };
    @NgModule({ imports: [wrapper] })
    class GetterParentModule {}
    @NgModule({ imports: [GetterParentModule] })
    class GetterRootModule {}

    MockBuilder(GetterRootModule)
      .exclude(GetterParentModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(0);
  });

  it('skips an excluded wrapper in a retained module after a TestBed override', () => {
    let reads = 0;
    const wrapper = {
      ngModule: TargetModule,
      get providers(): Provider[] {
        reads += 1;
        return [];
      },
    };
    @NgModule({ imports: [wrapper], providers: [TargetService] })
    class ParentModule {}
    @NgModule({})
    class RealModule {}

    const retained = MockModule(ParentModule);
    reads = 0;
    ngMocks.globalExclude(TargetModule);
    try {
      TestBed.configureTestingModule({
        imports: [RealModule, retained],
      });
      expect(reads).toBe(0);
    } finally {
      ngMocks.globalWipe(TargetModule);
    }
  });

  it('reuses the mock when TestBed overrides only the original module', () => {
    const token = new InjectionToken<string[]>('multi');
    @NgModule({
      providers: [{ provide: token, useValue: 'leaf', multi: true }],
    })
    class MultiModule {}

    const builder = MockBuilder().mock(MultiModule).keep(token);
    const first = builder.build().imports![0];
    TestBed.overrideModule(MultiModule, {
      add: {
        providers: [
          { provide: token, useValue: 'added', multi: true },
        ],
      },
    });
    const second = builder.build().imports![0];

    // A second mock class would register the same multi provider twice.
    TestBed.configureTestingModule({ imports: [first, second] });
    expect(ngMocks.get(token)).toEqual(['leaf']);
    expect(second).toBe(first);
  });

  it('preserves a registration shared with a replacement module', async () => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(TargetModule, SharedModule)
      .provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration shared with an import of a replacement', async () => {
    @NgModule({})
    class OriginalModule {}
    TestBed.configureTestingModule({
      imports: [WrappedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(OriginalModule, WrappedModule)
      .provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration returned by a replacement wrapper getter', () => {
    TestBed.configureTestingModule({
      imports: [WrappedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    let reads = 0;
    let providers: Provider[] = [{ ...sharedRecipe }];
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return providers;
      },
      // TestBed writes the provider list when it applies and restores overrides.
      set providers(value: Provider[]) {
        providers = value;
      },
    };
    @NgModule({})
    class ReplacedGetterModule {}
    @NgModule({ imports: [wrapper] })
    class GetterReplacementModule {}

    const builder = MockBuilder()
      .replace(ReplacedGetterModule, GetterReplacementModule)
      .provide(sharedRecipe);
    // Count builder reads separately from Angular's own injector setup.
    builder.build();
    expect(reads).toBe(1);
    providers = [sharedRecipe];
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration forwarded by an import of a replacement', async () => {
    @NgModule({})
    class ReplacedForwardedModule {}
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          providers: [forwardRef(() => sharedRecipe)],
        },
      ],
    })
    class ForwardedReplacementModule {}

    TestBed.configureTestingModule({
      imports: [ForwardedReplacementModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(ReplacedForwardedModule, ForwardedReplacementModule)
      .provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('does not resolve a replacement token again when checking a different multi provider', () => {
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return DIRECT;
      }),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({})
    class ReplacedTokenModule {}
    @NgModule({ providers: [forwardRef(() => recipe)] })
    class TokenReplacementModule {}

    // The replacement already resolved the token before checking whether the recipes are shared.
    MockBuilder()
      .replace(ReplacedTokenModule, TokenReplacementModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(1);
  });

  it('resolves the token once when a replacement lists a forwarded recipe before the same recipe', () => {
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return DIRECT;
      }),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({ providers: [forwardRef(() => recipe), recipe] })
    class RepeatedRecipeModule {}

    const metadata = MockBuilder()
      .replace(TargetModule, RepeatedRecipeModule)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(2);
  });

  it('resolves the token once when a replacement wrapper repeats a forwarded recipe directly', () => {
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return DIRECT;
      }),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({})
    class ReplacedRecipeModule {}
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          providers: [forwardRef(() => recipe), recipe],
        },
      ],
    })
    class RepeatedWrapperRecipeModule {}

    const metadata = MockBuilder()
      .replace(ReplacedRecipeModule, RepeatedWrapperRecipeModule)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(2);
  });

  it('resolves a token shared with a replacement wrapper getter once', () => {
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return SHARED;
      }),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({})
    class OriginalTokenModule {}
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          get providers() {
            return [recipe];
          },
        },
      ],
    })
    class SharedTokenReplacement {}

    MockBuilder()
      .replace(OriginalTokenModule, SharedTokenReplacement)
      .provide(recipe)
      .build();
    expect(reads).toBe(1);
  });

  it('resolves one forward reference shared by a direct provider and a kept module', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({ providers: [provider] })
    class KeptProviderModule {}

    const metadata = MockBuilder(KeptProviderModule)
      .provide(provider)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SHARED).length).toBe(2);
  });

  it('resolves one forward reference shared by a direct provider and a kept wrapper', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class KeptWrapperModule {}

    const metadata = MockBuilder(KeptWrapperModule)
      .provide(provider)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SHARED).length).toBe(2);
  });

  it('resolves a provider of a mocked module once per build', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return directRecipe;
    });
    @NgModule({ providers: [provider] })
    class MockedProviderModule {}

    const builder = MockBuilder().mock(MockedProviderModule);
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('resolves one forward reference shared by a direct provider and a replacement wrapper', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({})
    class DirectWrapperModule {}
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class DirectWrapperReplacement {}

    const metadata = MockBuilder()
      .replace(DirectWrapperModule, DirectWrapperReplacement)
      .provide(provider)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SHARED).length).toBe(2);
  });

  it('resolves a repeated direct forward reference once and registers both multi entries', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    const metadata = MockBuilder()
      .provide(provider)
      .provide(provider)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SHARED).length).toBe(2);
  });

  it('resolves a shared wrapper provider in a replacement once per build', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return sharedRecipe;
    });
    @NgModule({})
    class ReplacedWrapperModule {}
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class WrapperReplacementModule {}

    MockBuilder()
      .replace(ReplacedWrapperModule, WrapperReplacementModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(1);
  });

  it('updates a replacement when its wrapper starts forwarding the shared recipe', async () => {
    let current = sharedRecipe;
    const provider = forwardRef(() => current);
    @NgModule({})
    class ReplacedDynamicModule {}
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class DynamicReplacementModule {}

    TestBed.configureTestingModule({
      imports: [DynamicReplacementModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    current = { ...sharedRecipe };
    const builder = MockBuilder()
      .replace(ReplacedDynamicModule, DynamicReplacementModule)
      .provide(sharedRecipe);
    builder.build();

    current = sharedRecipe;
    await builder;
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration inherited by an import of a replacement', async () => {
    // Keep TestBed from writing its overrides onto the inherited wrapper before the build.
    TestBed.configureTestingModule({
      imports: [WrappedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    const defaults: { providers?: Provider[] } = {};
    const wrapper: {
      ngModule: typeof TargetModule;
      providers?: Provider[];
    } = Object.create(defaults);
    wrapper.ngModule = TargetModule;

    @NgModule({})
    class ReplacedInheritedModule {}
    @NgModule({ imports: [wrapper] })
    class InheritedReplacementModule {}

    const builder = MockBuilder()
      .replace(ReplacedInheritedModule, InheritedReplacementModule)
      .provide(sharedRecipe);
    builder.build();
    defaults.providers = [forwardRef(() => sharedRecipe)];
    await builder;
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves the native imports of a replacement with an excluded dependency', async () => {
    @NgModule({})
    class ReplacedModule {}
    TestBed.configureTestingModule({
      imports: [WrappedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(ReplacedModule, WrappedModule)
      .exclude(TargetModule)
      .provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves direct providers alongside a wrapper without providers', async () => {
    @NgModule({ imports: [{ ngModule: TargetModule }] })
    class BareWrapperModule {}

    await MockBuilder(BareWrapperModule).provide(sharedRecipe);
    expect(ngMocks.get(SHARED).length).toBe(1);
  });

  it('keeps the resolved token when the imported recipe was excluded', () => {
    let token = DIRECT;
    const recipe = {
      provide: forwardRef(() => token),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [recipe] }],
    })
    class ExcludedRecipeModule {}

    const metadata = MockBuilder(ExcludedRecipeModule)
      .exclude(DIRECT)
      .provide(recipe)
      .build();
    token = SHARED;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
  });

  it('keeps the resolved token when the imported forward reference was excluded', () => {
    let token = DIRECT;
    const recipe = {
      provide: forwardRef(() => token),
      multi: true,
      useClass: TargetService,
    };
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          providers: [forwardRef(() => recipe)],
        },
      ],
    })
    class ExcludedTokenModule {}

    const metadata = MockBuilder(ExcludedTokenModule)
      .exclude(DIRECT)
      .provide(recipe)
      .build();
    token = SHARED;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
  });

  it('resolves a nested wrapper provider only once during a build', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return directRecipe;
    });
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [provider] }],
    })
    class ForwardedProviderModule {}

    MockBuilder(ForwardedProviderModule)
      .provide(sharedRecipe)
      .build();
    expect(reads).toBe(1);
  });

  it('reads a nested wrapper provider list only once during a build', () => {
    let reads = 0;
    let resolutions = 0;
    const provider = forwardRef(() => {
      resolutions += 1;
      return directRecipe;
    });
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          get providers() {
            reads += 1;
            return [provider];
          },
        },
      ],
    })
    class WrapperGetterModule {}

    MockBuilder(WrapperGetterModule).provide(sharedRecipe).build();
    expect(reads).toBe(1);
    expect(resolutions).toBe(1);
  });

  it('preserves a registration forwarded by a nested wrapper', async () => {
    @NgModule({
      imports: [
        {
          ngModule: TargetModule,
          providers: [forwardRef(() => sharedRecipe)],
        },
      ],
    })
    class ForwardedModule {}

    TestBed.configureTestingModule({
      imports: [ForwardedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder(ForwardedModule).provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration shared with a nested wrapper', async () => {
    TestBed.configureTestingModule({
      imports: [WrappedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder(WrappedModule).provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('distinguishes a new multi factory from a registration shared with an import', async () => {
    const token = new InjectionToken<object[]>('multi');
    const recipe = {
      provide: token,
      multi: true,
      useFactory: () => ({}),
    };
    const wrapper = { ngModule: TargetModule, providers: [recipe] };

    MockBuilder(wrapper).provide(recipe).build();
    await MockBuilder(wrapper).provide({ ...recipe });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });

  it('distinguishes separate class recipes from one shared with an import', async () => {
    const token = new InjectionToken<TargetService[]>('multi');
    const recipe = {
      provide: token,
      multi: true,
      useClass: TargetService,
    };
    const wrapper = { ngModule: TargetModule, providers: [recipe] };

    MockBuilder(wrapper).provide(recipe).build();
    await MockBuilder(wrapper).provide({ ...recipe });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });

  it('keeps additions to a returned multi provider list local to that build', async () => {
    const builder = MockBuilder().provide(directRecipe);
    const first = builder.build();
    const groups = first.providers!.filter(Array.isArray);
    expect(groups.length).toBe(1);
    groups[0].push({ ...directRecipe });

    await builder;
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(groups[0].length).toBe(2);
  });

  it('keeps additions to a returned module provider list local to that build', async () => {
    const builder = MockBuilder().keep({
      ngModule: TargetModule,
      providers: [directRecipe],
    });
    const first = builder.build();
    const providers = first.imports![0].providers;
    providers.push({ ...directRecipe });

    await builder;
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(providers.length).toBe(2);
  });

  it('reuses equivalent class recipes shared with an import', () => {
    const token = new InjectionToken<TargetService[]>('multi');
    const recipe = {
      provide: token,
      multi: true,
      useClass: TargetService,
    };
    const current = { ...recipe };
    const first = MockBuilder({
      ngModule: TargetModule,
      providers: [recipe],
    })
      .provide(recipe)
      .build();
    const second = MockBuilder({
      ngModule: TargetModule,
      providers: [current],
    })
      .provide(current)
      .build();

    expect(second.imports![0]).toBe(first.imports![0]);
    expect(second.providers![0]).toBe(first.providers![0]);
  });

  // Ivy can share an instance for a repeated recipe. Compare with the
  // installed Angular version because View Engine can create two instances.
  it('preserves a forwarded multi factory shared with a kept import', async () => {
    const token = new InjectionToken<object[]>('multi');
    const recipe = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => ({}),
    };
    const wrapper = { ngModule: TargetModule, providers: [recipe] };
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [recipe],
    });
    const native = ngMocks.get(token);
    TestBed.resetTestingModule();

    await MockBuilder(wrapper).provide(recipe);
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a forwarded multi class shared with a kept module', async () => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: [sharedRecipe],
    });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder(SharedModule).provide(sharedRecipe);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('separates a multi registration previously shared with a module', async () => {
    @NgModule({ providers: [directRecipe] })
    class DirectModule {}

    // The provider list stays fixed. Only the direct registration changes identity.
    const builder = MockBuilder(DirectModule).provide(directRecipe);
    const first = builder.build();
    expect(builder.build().providers![0]).toBe(first.providers![0]);

    await MockBuilder(DirectModule).provide({ ...directRecipe });
    const values = ngMocks.get(DIRECT);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });

  it('updates separate multi registrations when the next build shares a module recipe', async () => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: [directRecipe],
    });
    const native = ngMocks.get(DIRECT);
    TestBed.resetTestingModule();

    MockBuilder(SharedModule)
      .provide({ ...directRecipe })
      .build();
    await MockBuilder(SharedModule).provide(directRecipe);
    const values = ngMocks.get(DIRECT);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a forwarded multi class shared by a module and its wrapper', async () => {
    const wrapper = {
      ngModule: SharedModule,
      providers: [sharedRecipe],
    };
    TestBed.configureTestingModule({ imports: [wrapper] });
    const native = ngMocks.get(SHARED);
    TestBed.resetTestingModule();

    await MockBuilder(wrapper);
    const values = ngMocks.get(SHARED);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });
});
