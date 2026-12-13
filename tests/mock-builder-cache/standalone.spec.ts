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
