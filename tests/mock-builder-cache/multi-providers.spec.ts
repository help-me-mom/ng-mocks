import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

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
