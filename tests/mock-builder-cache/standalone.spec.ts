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
