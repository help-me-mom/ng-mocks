import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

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
