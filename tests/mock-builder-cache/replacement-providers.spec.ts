import {
  forwardRef,
  InjectionToken,
  NgModule,
  Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');
const REPLACEMENT = new InjectionToken<string>('replacement');

@NgModule({ providers: [{ provide: VALUE, useValue: 'original' }] })
class OriginalModule {}

@NgModule({
  providers: [{ provide: REPLACEMENT, useValue: 'replacement' }],
})
class ReplacementModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'sibling' }] })
class SiblingModule {}

@NgModule({ imports: [OriginalModule, SiblingModule] })
class ParentModule {}

@NgModule({
  providers: [{ provide: VALUE, useValue: 'unreachable' }],
})
class TokenModule {}

@NgModule({
  providers: [{ provide: VALUE, useValue: 'replacement-only' }],
})
class TokenReplacementModule {}

const supplied = new TokenModule();

@NgModule({
  providers: [{ provide: TokenModule, useValue: supplied }],
})
class TokenRegistrationModule {}

@NgModule({ imports: [TokenRegistrationModule, TokenModule] })
class TokenImportModule {}

describe('MockBuilder:replacement providers', () => {
  afterEach(() => {
    ngMocks.globalWipe(OriginalModule);
    ngMocks.globalWipe(TokenModule);
  });

  it('keeps only the providers of the active replacement', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(SiblingModule);

    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('keeps a shared multi provider when a replacement registers it through a wrapper', async () => {
    const token = new InjectionToken<string[]>('multi');
    const recipe = {
      provide: token,
      useValue: 'replacement',
      multi: true,
    };
    @NgModule({})
    class MultiModule {}
    @NgModule({ providers: [recipe] })
    class DirectReplacementModule {}
    @NgModule({
      imports: [{ ngModule: MultiModule, providers: [recipe] }],
    })
    class WrappedReplacementModule {}
    @NgModule({
      providers: [
        { provide: token, useValue: 'sibling', multi: true },
      ],
    })
    class MultiSiblingModule {}

    await MockBuilder()
      .replace(OriginalModule, DirectReplacementModule)
      .mock(MultiSiblingModule);
    const expected = ngMocks.get(token);
    expect(expected).toEqual(['sibling', 'replacement']);
    TestBed.resetTestingModule();

    // Moving the same recipe into a wrapper must keep both registrations.
    await MockBuilder()
      .replace(OriginalModule, WrappedReplacementModule)
      .mock(MultiSiblingModule);
    expect(ngMocks.get(token)).toEqual(expected);
  });

  it('mocks the sibling provider when TestBed clears the replacement imports', async () => {
    @NgModule({})
    class DisplacedWrapperModule {}
    @NgModule({
      imports: [
        {
          ngModule: DisplacedWrapperModule,
          providers: [{ provide: VALUE, useValue: 'configured' }],
        },
      ],
    })
    class DisplacedWrapperReplacementModule {}

    TestBed.overrideModule(DisplacedWrapperReplacementModule, {
      set: { imports: [] },
    });
    await MockBuilder()
      .replace(OriginalModule, DisplacedWrapperReplacementModule)
      .mock(SiblingModule);

    // The displaced wrapper was the only real registration of VALUE.
    expect(() => ngMocks.get(DisplacedWrapperModule)).toThrow();
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('keeps the sibling provider when TestBed adds a wrapper to the replacement', async () => {
    const token = new InjectionToken<string[]>('multi');
    @NgModule({})
    class AddedWrapperModule {}
    @NgModule({})
    class AddedWrapperReplacementModule {}
    @NgModule({
      providers: [
        { provide: token, useValue: 'sibling', multi: true },
      ],
    })
    class AddedWrapperSiblingModule {}

    TestBed.overrideModule(AddedWrapperReplacementModule, {
      add: {
        imports: [
          {
            ngModule: AddedWrapperModule,
            providers: [
              { provide: token, useValue: 'added', multi: true },
            ],
          },
        ],
      },
    });
    await MockBuilder()
      .replace(OriginalModule, AddedWrapperReplacementModule)
      .mock(AddedWrapperSiblingModule);

    // A multi token exposes both registrations in import order.
    expect(ngMocks.get(token)).toEqual(['sibling', 'added']);
  });

  it('updates the replacement providers after an override and reset', async () => {
    const builder = MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(SiblingModule);
    builder.build();

    TestBed.overrideModule(ReplacementModule, {
      add: { providers: [{ provide: VALUE, useValue: 'added' }] },
    });
    await builder;
    expect(ngMocks.get(VALUE)).toBe('added');

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('updates the shared token policy on a cached replacement', async () => {
    const token = new InjectionToken<string[]>('multi');
    @NgModule({
      providers: [
        { provide: token, useValue: 'sibling', multi: true },
      ],
    })
    class CachedSiblingModule {}
    const builder = MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(CachedSiblingModule);
    builder.build();

    TestBed.overrideModule(ReplacementModule, {
      add: {
        providers: [
          { provide: token, useValue: 'added', multi: true },
        ],
      },
    });
    await builder;
    expect(ngMocks.get(token)).toEqual(['sibling', 'added']);

    TestBed.resetTestingModule();
    await builder;
    expect(() => ngMocks.get(token)).toThrow();
  });

  it('resolves a forwarded replacement import once per build', async () => {
    let reads = 0;
    let current = SiblingModule;
    const dependency = forwardRef(() => {
      reads += 1;
      return current;
    });
    @NgModule({ imports: [dependency] })
    class ParentReplacement {}

    const builder = MockBuilder().replace(
      OriginalModule,
      ParentReplacement,
    );
    builder.build();
    expect(reads).toBe(1);

    // Change the reference before Angular compiles the replacement module.
    current = ReplacementModule;
    await builder;
    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(() => ngMocks.get(VALUE)).toThrow();
  });

  it('resolves a forwarded replacement export once per build', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return SiblingModule;
    });
    @NgModule({ exports: [dependency] })
    class ExportReplacement {}

    MockBuilder().replace(OriginalModule, ExportReplacement).build();
    expect(reads).toBe(1);
  });

  it('resolves a shared replacement import and re-export once per build', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return SiblingModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class ReexportReplacement {}

    const builder = MockBuilder().replace(
      OriginalModule,
      ReexportReplacement,
    );
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('resolves a module reference shared by a wrapper and a bare import once', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return SiblingModule;
    });
    @NgModule({
      imports: [dependency, { ngModule: dependency, providers: [] }],
    })
    class WrappedDependencyModule {}

    MockBuilder()
      .replace(OriginalModule, WrappedDependencyModule)
      .build();
    expect(reads).toBe(1);
  });

  it('reads the module getter of an active wrapper once before injection', () => {
    let reads = 0;
    @NgModule({
      imports: [
        {
          get ngModule() {
            reads += 1;
            return SiblingModule;
          },
          providers: [{ provide: REPLACEMENT, useValue: 'wrapper' }],
        },
      ],
    })
    class GetterModule {}

    const metadata = MockBuilder()
      .replace(OriginalModule, GetterModule)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(VALUE)).toBe('sibling');
    expect(ngMocks.get(REPLACEMENT)).toBe('wrapper');
  });

  it('reads a wrapper shared by a mocked module and a replacement once', () => {
    let reads = 0;
    let providers: Provider[] = [
      { provide: REPLACEMENT, useValue: 'shared' },
    ];
    const wrapper = {
      ngModule: SiblingModule,
      get providers() {
        reads += 1;
        return providers;
      },
      // TestBed writes the list when it applies and restores overrides.
      set providers(value: Provider[]) {
        providers = value;
      },
    };
    @NgModule({ imports: [wrapper] })
    class MockedParentModule {}
    @NgModule({ imports: [wrapper] })
    class WrapperReplacementModule {}

    const metadata = MockBuilder()
      .mock(MockedParentModule)
      .replace(OriginalModule, WrapperReplacementModule)
      .build();

    // Angular reads the original wrapper again when it creates the injector.
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(REPLACEMENT)).toBe('shared');
  });

  it('resolves a replacement provider token once during a build', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return VALUE;
    });
    @NgModule({
      providers: [{ provide: token, useValue: 'supplied' }],
    })
    class ForwardedReplacementModule {}

    MockBuilder()
      .replace(OriginalModule, ForwardedReplacementModule)
      .build();
    expect(reads).toBe(1);
  });

  it('resolves a forwarded provider shared by replacement modules once per build', () => {
    let reads = 0;
    const provider = forwardRef(() => {
      reads += 1;
      return { provide: VALUE, useValue: 'shared' };
    });
    @NgModule({ providers: [provider] })
    class LeftModule {}
    @NgModule({ providers: [provider] })
    class RightModule {}
    @NgModule({ imports: [LeftModule, RightModule] })
    class SharedReplacement {}

    const builder = MockBuilder().replace(
      OriginalModule,
      SharedReplacement,
    );
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('does not import a module used only as a provider token in the replacement', async () => {
    // Registering the class as a token does not install its module providers.
    TestBed.configureTestingModule({
      imports: [TokenRegistrationModule],
    });
    expect(ngMocks.get(TokenModule)).toBe(supplied);
    expect(() => ngMocks.get(VALUE)).toThrow();
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(OriginalModule, TokenRegistrationModule)
      .mock(SiblingModule);
    expect(ngMocks.get(TokenModule)).toBe(supplied);
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('ignores a global replacement for a module used only as a provider token', async () => {
    ngMocks.globalReplace(TokenModule, TokenReplacementModule);
    await MockBuilder()
      .replace(OriginalModule, TokenRegistrationModule)
      .mock(SiblingModule);

    expect(ngMocks.get(TokenModule)).toBe(supplied);
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('does not keep a sibling import when a real wrapper uses the module as a token', () => {
    @NgModule({})
    class EmptyModule {}
    @NgModule({
      imports: [
        {
          ngModule: EmptyModule,
          providers: [{ provide: TokenModule, useValue: supplied }],
        },
      ],
    })
    class RealModule {}
    @NgModule({ imports: [TokenModule] })
    class SiblingImportModule {}

    TestBed.configureTestingModule({
      imports: [RealModule, MockModule(SiblingImportModule)],
    });

    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('keeps sibling providers mocked when a real module uses another module as a token', () => {
    TestBed.configureTestingModule({
      imports: [TokenRegistrationModule, MockModule(SiblingModule)],
    });

    expect(ngMocks.get(TokenModule)).toBe(supplied);
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('keeps a module token distinct from a globally replaced import in a kept module', async () => {
    ngMocks.globalReplace(TokenModule, TokenReplacementModule);
    await MockBuilder()
      .keep(TokenRegistrationModule)
      .mock(SiblingModule);
    expect(ngMocks.get(TokenModule)).toBe(supplied);
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('excludes a module token without importing the module', async () => {
    ngMocks.globalExclude(TokenModule);
    await MockBuilder().keep(TokenRegistrationModule);
    expect(() => ngMocks.get(TokenModule)).toThrow();
    expect(() => ngMocks.get(VALUE)).toThrow();
  });

  it('honors a global exclusion of a module token after a cached build', async () => {
    const builder = MockBuilder().keep(TokenRegistrationModule);
    builder.build();
    ngMocks.globalExclude(TokenModule);
    await builder;
    expect(() => ngMocks.get(TokenModule)).toThrow();
  });

  it('follows a real import after seeing the same module as a provider token', async () => {
    // MockBuilder registers the explicit mock before the replacement.
    TestBed.configureTestingModule({
      imports: [SiblingModule, TokenImportModule],
    });
    const expected = ngMocks.get(VALUE);
    expect(expected).toBe('unreachable');
    TestBed.resetTestingModule();

    await MockBuilder()
      .replace(OriginalModule, TokenImportModule)
      .mock(SiblingModule);
    expect(ngMocks.get(VALUE)).toBe(expected);
  });

  it('still mocks a sibling provider after a global replacement', async () => {
    const builder = MockBuilder(null, ParentModule);
    builder.build();
    ngMocks.globalReplace(OriginalModule, ReplacementModule);
    await builder;

    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('keeps the sibling provider mocked when TestBed adds an import to the original module', async () => {
    ngMocks.globalReplace(TokenModule, TokenReplacementModule);
    TestBed.overrideModule(ReplacementModule, {
      add: { imports: [TokenModule] },
    });
    await MockBuilder(null, [ReplacementModule, SiblingModule]);

    // The generated mock does not import the replacement that provides VALUE.
    expect(() => ngMocks.get(TokenReplacementModule)).toThrow();
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('updates a cached global replacement after a TestBed override and reset', async () => {
    ngMocks.globalReplace(OriginalModule, ReplacementModule);
    const builder = MockBuilder(null, ParentModule);
    builder.build();

    TestBed.overrideModule(ReplacementModule, {
      add: { providers: [{ provide: VALUE, useValue: 'added' }] },
    });
    await builder;

    // The replacement now shares VALUE with the sibling that registers it last.
    expect(ngMocks.get(VALUE)).toBe('sibling');

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('ignores a multi registration inside a replaced module', () => {
    const token = new InjectionToken<object[]>('multi');
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return token;
      }),
      multi: true,
      useFactory: () => ({}),
    };
    @NgModule({
      imports: [{ ngModule: OriginalModule, providers: [recipe] }],
    })
    class WrappedModule {}

    // Only the direct registration reaches TestBed.
    const metadata = MockBuilder()
      .replace(WrappedModule, ReplacementModule)
      .provide(recipe)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token).length).toBe(1);
    expect(reads).toBe(1);
  });
});
