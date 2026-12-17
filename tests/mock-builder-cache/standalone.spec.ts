import {
  Component,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'cache-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  imports: [ChildComponent],
  selector: 'cache-target',
  standalone: true,
  template: '<cache-child></cache-child>',
})
class TargetComponent {}

const MULTI = new InjectionToken<object[]>('multi');
const recipe = {
  provide: forwardRef(() => MULTI),
  multi: true,
  useFactory: () => ({}),
};

@NgModule({ providers: [recipe] })
class ProviderModule {}

@Component({
  standalone: true,
  imports: [ProviderModule],
  template: '',
})
class ProviderHost {}

describe('MockComponent:standalone module dependencies', () => {
  afterEach(() => ngMocks.globalWipe(MULTI));

  it('discards the providers of a removed standalone import', () => {
    // Mock modules omit multi providers unless the token is kept.
    ngMocks.globalKeep(MULTI);
    const imports = [ProviderModule];
    @Component({ standalone: true, imports, template: '' })
    class MutableImportsHost {}

    const original = MockComponent(MutableImportsHost);
    expect(MockComponent(MutableImportsHost)).toBe(original);
    imports.pop();
    const current = MockComponent(MutableImportsHost);
    expect(MockComponent(MutableImportsHost)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(() => ngMocks.get(MULTI)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(MULTI).length).toBe(1);
  });
});

describe('MockBuilder:standalone module dependencies', () => {
  @Injectable({ providedIn: 'root' })
  class RootService {
    public readonly value = 'real';
  }

  const service = new InjectionToken<RootService>('service');
  @NgModule({
    providers: [
      {
        provide: service,
        useFactory: (root: RootService) => root,
        deps: [RootService],
      },
    ],
  })
  class FactoryModule {}

  @Component({
    standalone: true,
    imports: [FactoryModule],
    template: '',
  })
  class FactoryHost {}

  @NgModule({ imports: [FactoryModule] })
  class ParentModule {}

  @Component({
    standalone: true,
    imports: [ParentModule],
    template: '',
  })
  class ParentHost {}

  const supplied = new RootService();
  @NgModule({ providers: [{ provide: service, useValue: supplied }] })
  class ValueModule {}

  it('skips a factory superseded by a standalone import', async () => {
    @Component({
      standalone: true,
      imports: [ValueModule],
      template: '',
    })
    class ValueHost {}

    await MockBuilder()
      .mock(FactoryModule)
      .keep(ValueHost)
      .keep(service);

    expect(ngMocks.get(service)).toBe(supplied);
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('resolves factory dependencies from a standalone import', async () => {
    await MockBuilder().keep(FactoryHost).provide(recipe);

    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('ignores dependencies of an excluded standalone import', async () => {
    await MockBuilder().keep(FactoryHost).exclude(FactoryModule);

    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  @NgModule({})
  class OriginalModule {}
  @NgModule({ imports: [FactoryHost] })
  class ReplacementModule {}

  it('resolves a standalone import retained by a replacement module', async () => {
    // The replacement still imports the original host and its factory.
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('updates a retained standalone import after a provider override and reset', async () => {
    const builder = MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    builder.build();

    // The replacement keeps FactoryModule. Only its factory needs RootService.
    TestBed.overrideModule(FactoryModule, { set: { providers: [] } });
    await builder;
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');

    TestBed.resetTestingModule();
    await builder;
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('keeps the original standalone import when a separate path mocks the host', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(FactoryHost)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('applies the exclusion when the host is registered as a provider', async () => {
    const host = new FactoryHost();
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .provide({ provide: FactoryHost, useValue: host })
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(host);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('applies the exclusion when the replacement provides the host', async () => {
    const host = new FactoryHost();
    @NgModule({
      imports: [FactoryHost],
      providers: [{ provide: FactoryHost, useValue: host }],
    })
    class RegistrationReplacement {}

    await MockBuilder()
      .replace(OriginalModule, RegistrationReplacement)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(host);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('applies the exclusion when an imported wrapper provides the host', async () => {
    const host = new FactoryHost();
    @NgModule({
      imports: [
        {
          ngModule: ReplacementModule,
          providers: [{ provide: FactoryHost, useValue: host }],
        },
      ],
    })
    class WrapperRegistrationReplacement {}

    await MockBuilder()
      .replace(OriginalModule, WrapperRegistrationReplacement)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(host);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('overrides the excluded host when a later provider registers it', async () => {
    const host = new FactoryHost();
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .exclude(FactoryHost)
      .provide({ provide: FactoryHost, useValue: host })
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(host);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('applies the exclusion to a kept host in the replacement module', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .keep(FactoryHost)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('ignores an excluded dependency inside a standalone module import', async () => {
    await MockBuilder().keep(ParentHost).exclude(FactoryModule);

    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('ignores a factory when its token is excluded from a standalone import', async () => {
    await MockBuilder().keep(FactoryHost).exclude(service);

    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('resolves an imported class independently of a local value for the same token', async () => {
    @Injectable()
    class LocalService {
      public constructor(public readonly root: RootService) {}
    }
    @NgModule({ providers: [LocalService] })
    class ClassModule {}
    const local = new LocalService(supplied);
    @Component({
      standalone: true,
      imports: [ClassModule],
      providers: [{ provide: LocalService, useValue: local }],
      template: '',
    })
    class ClassHost {}

    await MockBuilder().keep(ClassHost).mock(NG_MOCKS_ROOT_PROVIDERS);

    const fixture = MockRender(ClassHost);
    expect(
      isMockOf(ngMocks.get(LocalService).root, RootService),
    ).toBe(true);
    expect(ngMocks.get(fixture.point, LocalService)).toBe(local);
  });

  it('mocks root dependencies of a class from a standalone import', async () => {
    @Injectable()
    class LocalService {
      public constructor(public readonly root: RootService) {}
    }
    const token = new InjectionToken<LocalService>('local');
    @NgModule({
      providers: [{ provide: token, useClass: LocalService }],
    })
    class ClassModule {}
    @Component({
      standalone: true,
      imports: [ClassModule],
      template: '',
    })
    class ClassHost {}

    await MockBuilder().keep(ClassHost).mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(isMockOf(ngMocks.get(token).root, RootService)).toBe(true);
  });

  it('ignores the factory replaced in a standalone import', async () => {
    await MockBuilder()
      .keep(FactoryHost)
      .replace(FactoryModule, ValueModule);

    expect(ngMocks.get(service)).toBe(supplied);
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('ignores a replaced factory inside a standalone module import', async () => {
    await MockBuilder()
      .keep(ParentHost)
      .replace(FactoryModule, ValueModule);

    expect(ngMocks.get(service)).toBe(supplied);
    expect(ngMocks.get(RootService).value).toBe('real');
  });
});

describe('MockBuilder:standalone multi providers', () => {
  afterEach(ngMocks.reset);

  it('preserves a registration shared with a wrapper in an imported module', async () => {
    @NgModule({})
    class TargetModule {}
    @NgModule({
      imports: [{ ngModule: TargetModule, providers: [recipe] }],
    })
    class WrappedModule {}
    @Component({
      standalone: true,
      imports: [WrappedModule],
      template: '',
    })
    class WrappedHost {}

    TestBed.configureTestingModule({
      imports: [WrappedHost],
      providers: [recipe],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    await MockBuilder().keep(WrappedHost).provide(recipe);
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration forwarded by a wrapper in an imported module', async () => {
    let calls = 0;
    const countedRecipe = {
      ...recipe,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    @NgModule({})
    class ForwardedTargetModule {}
    @NgModule({
      imports: [
        {
          ngModule: ForwardedTargetModule,
          providers: [forwardRef(() => countedRecipe)],
        },
      ],
    })
    class ForwardedWrapperModule {}
    @Component({
      standalone: true,
      imports: [ForwardedWrapperModule],
      template: '',
    })
    class ForwardedHost {}

    TestBed.configureTestingModule({
      imports: [ForwardedHost],
      providers: [countedRecipe],
    });
    const native = ngMocks.get(MULTI);
    const nativeCalls = calls;
    TestBed.resetTestingModule();
    calls = 0;

    await MockBuilder().keep(ForwardedHost).provide(countedRecipe);
    expect(calls).toBe(0);
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(nativeCalls);
  });

  it('preserves a registration shared with an imported module', async () => {
    TestBed.configureTestingModule({
      imports: [ProviderHost],
      providers: [recipe],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    await MockBuilder().keep(ProviderHost).provide(recipe);
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration from a globally kept standalone import', async () => {
    @NgModule({ imports: [ProviderHost] })
    class ConsumerModule {}

    TestBed.configureTestingModule({
      imports: [ConsumerModule],
      providers: [recipe],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    ngMocks.globalKeep(ProviderHost);
    try {
      await MockBuilder().mock(ConsumerModule).provide(recipe);
      const values = ngMocks.get(MULTI);
      expect(values.length).toBe(2);
      expect(values[0] === values[1]).toBe(native[0] === native[1]);
    } finally {
      ngMocks.globalWipe(ProviderHost);
    }
  });

  it('preserves a registration imported through a second standalone host', async () => {
    @Component({
      standalone: true,
      imports: [ProviderHost],
      template: '',
    })
    class ParentHost {}

    TestBed.configureTestingModule({
      imports: [ParentHost],
      providers: [recipe],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    await MockBuilder().keep(ParentHost).provide(recipe);
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('preserves a registration from a forwarded module import', async () => {
    @Component({
      standalone: true,
      imports: [forwardRef(() => ProviderModule)],
      template: '',
    })
    class ForwardedImportHost {}

    TestBed.configureTestingModule({
      imports: [ForwardedImportHost],
      providers: [recipe],
    });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    await MockBuilder().keep(ForwardedImportHost).provide(recipe);
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });
});

describe('MockBuilder:excluded standalone multi providers', () => {
  const other = new InjectionToken<object[]>('other');
  let token = MULTI;
  const provider = {
    provide: forwardRef(() => token),
    multi: true,
    useFactory: () => ({}),
  };
  @NgModule({})
  class RegistrationModule {}
  @NgModule({
    imports: [
      {
        ngModule: RegistrationModule,
        providers: [forwardRef(() => provider)],
      },
    ],
  })
  class ImportedModule {}
  @Component({
    standalone: true,
    imports: [ImportedModule],
    template: '',
  })
  class HostComponent {}

  afterEach(ngMocks.reset);

  it('keeps the direct token when a mocked host excludes the imported recipe', () => {
    token = MULTI;
    const metadata = MockBuilder()
      .mock(HostComponent)
      .exclude(MULTI)
      .provide(provider)
      .build();
    token = other;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.findInstance(other, undefined)).toBeUndefined();
    expect(ngMocks.get(MULTI).length).toBe(1);
  });

  it('keeps the direct token when a kept host excludes the imported recipe', () => {
    token = MULTI;
    const metadata = MockBuilder()
      .keep(HostComponent)
      .exclude(MULTI)
      .provide(provider)
      .build();
    token = other;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.findInstance(other, undefined)).toBeUndefined();
    expect(ngMocks.get(MULTI).length).toBe(1);
  });
});

describe('MockBuilder:standalone provider tokens', () => {
  const value = new InjectionToken<string>('value');
  const supplied = new ChildComponent();

  @NgModule({
    providers: [{ provide: value, useValue: 'replacement' }],
  })
  class ReplacementProvidersModule {}

  @Component({
    standalone: true,
    imports: [ReplacementProvidersModule],
    template: '',
  })
  class ReplacementComponent {}

  @NgModule({
    providers: [{ provide: ChildComponent, useValue: supplied }],
  })
  class TokenRegistrationModule {}

  @NgModule({ providers: [{ provide: value, useValue: 'sibling' }] })
  class SiblingModule {}

  @Component({
    standalone: true,
    providers: [ChildComponent],
    template: '',
  })
  class ProviderOwnerComponent {}

  afterEach(() => ngMocks.globalWipe(ChildComponent));

  it('mocks a local class provider in a shallow standalone component', async () => {
    await MockBuilder(ProviderOwnerComponent);
    const fixture = MockRender(ProviderOwnerComponent);

    // The local provider is the only registration of ChildComponent.
    const child = fixture.point.injector.get(ChildComponent);
    expect(isMockOf(child, ChildComponent)).toBe(true);
  });

  it('keeps the local class provider when shallow rendering is disabled', async () => {
    await MockBuilder().keep(ProviderOwnerComponent, {
      shallow: false,
    });
    const fixture = MockRender(ProviderOwnerComponent);

    const child = fixture.point.injector.get(ChildComponent);
    expect(child instanceof ChildComponent).toBe(true);
    expect(isMockOf(child, ChildComponent)).toBe(false);
  });

  it('ignores a global replacement when the component is only a provider token', async () => {
    ngMocks.globalReplace(ChildComponent, ReplacementComponent);
    await MockBuilder()
      .keep(TokenRegistrationModule)
      .mock(SiblingModule);

    expect(ngMocks.get(ChildComponent)).toBe(supplied);
    expect(ngMocks.get(value)).toBe('');
  });

  it('ignores a TestBed import added to the original module in a shallow host', async () => {
    @NgModule({})
    class AddedModule {}
    @NgModule({})
    class ShallowModule {}
    @Component({
      standalone: true,
      imports: [ShallowModule],
      template: '',
    })
    class ShallowHost {}

    ngMocks.globalReplace(AddedModule, ReplacementProvidersModule);
    try {
      TestBed.overrideModule(ShallowModule, {
        add: { imports: [AddedModule] },
      });
      await MockBuilder(ShallowHost).mock(SiblingModule);

      // The shallow host imports the mock. The original module cannot keep the sibling's provider.
      expect(() => ngMocks.get(ReplacementProvidersModule)).toThrow();
      expect(ngMocks.get(value)).toBe('');
    } finally {
      ngMocks.globalWipe(AddedModule);
    }
  });

  it('ignores a TestBed import added to the original module in a mocked host', async () => {
    @NgModule({})
    class AddedToOriginalModule {}
    @NgModule({})
    class HostImportModule {}
    @Component({
      standalone: true,
      imports: [HostImportModule],
      template: '',
    })
    class MockedHost {}

    ngMocks.globalReplace(
      AddedToOriginalModule,
      ReplacementProvidersModule,
    );
    try {
      TestBed.overrideModule(HostImportModule, {
        add: { imports: [AddedToOriginalModule] },
      });
      await MockBuilder().mock(MockedHost).mock(SiblingModule);

      // The generated host uses its own mock of HostImportModule.
      expect(() => ngMocks.get(ReplacementProvidersModule)).toThrow();
      expect(ngMocks.get(value)).toBe('');
    } finally {
      ngMocks.globalWipe(AddedToOriginalModule);
    }
  });

  it('uses the child override through a shared standalone component', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return value;
          },
          useValue: 'removed',
        },
      ],
    })
    class SharedChildModule {}
    @Component({
      standalone: true,
      imports: [SharedChildModule],
      template: '',
    })
    class SharedHost {}
    @NgModule({ imports: [SharedHost] })
    class MockedBranchModule {}
    @NgModule({ imports: [SharedHost] })
    class KeptBranchModule {}
    @NgModule({ imports: [MockedBranchModule, KeptBranchModule] })
    class RootModule {}

    ngMocks.globalKeep(KeptBranchModule);
    try {
      TestBed.overrideModule(SharedChildModule, {
        set: {
          providers: [{ provide: value, useValue: 'replacement' }],
        },
      });

      // Discovery reaches the shared host first through the mocked branch.
      const metadata = MockBuilder(null, RootModule).build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.get(SharedChildModule) instanceof SharedChildModule,
      ).toBe(true);
      expect(ngMocks.get(value)).toBe('replacement');
    } finally {
      ngMocks.globalWipe(KeptBranchModule);
    }
  });

  it('uses the replacement imports when another module imports the same component', async () => {
    @NgModule({ imports: [ChildComponent] })
    class ChildImportModule {}

    // The replacement imports its own providers after the sibling.
    TestBed.configureTestingModule({
      imports: [
        SiblingModule,
        ReplacementComponent,
        TokenRegistrationModule,
      ],
    });
    const expected = ngMocks.get(value);
    expect(expected).toBe('replacement');
    TestBed.resetTestingModule();

    ngMocks.globalReplace(ChildComponent, ReplacementComponent);
    await MockBuilder()
      .keep(TokenRegistrationModule)
      .mock(SiblingModule)
      .mock(ChildImportModule);

    expect(ngMocks.get(ChildComponent)).toBe(supplied);
    expect(ngMocks.get(value)).toBe(expected);
  });
});

describe('MockBuilder:cache shallow imports', () => {
  afterEach(ngMocks.reset);

  afterEach(() => ngMocks.defaultConfig(TargetComponent));

  it('mocks imports after reusing changed shallow options', async () => {
    const options = { shallow: false };
    MockBuilder().keep(TargetComponent, options).build();
    options.shallow = true;
    await MockBuilder().keep(TargetComponent, options);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('uses the default shallow option on a fresh build', async () => {
    ngMocks.defaultConfig(
      forwardRef(() => TargetComponent),
      { shallow: true },
    );
    await MockBuilder().keep(TargetComponent);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('mocks imports when shallow changes to true', async () => {
    MockBuilder().keep(TargetComponent, { shallow: false }).build();
    await MockBuilder().keep(TargetComponent, { shallow: true });

    const fixture = MockRender(TargetComponent);

    expect(
      isMockOf(fixture.point.componentInstance, TargetComponent),
    ).toBe(false);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('keeps imports real when shallow changes to false', async () => {
    MockBuilder().keep(TargetComponent, { shallow: true }).build();
    await MockBuilder().keep(TargetComponent, { shallow: false });

    const fixture = MockRender(TargetComponent);

    expect(
      isMockOf(fixture.point.componentInstance, TargetComponent),
    ).toBe(false);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });
});
