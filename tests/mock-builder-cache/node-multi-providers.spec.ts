import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

const DIRECT = new InjectionToken<TargetService[]>('direct');
const OTHER = new InjectionToken<TargetService[]>('other');
let token = DIRECT;
const recipe = {
  provide: forwardRef(() => token),
  multi: true,
  useClass: TargetService,
};

@Component({
  selector: 'local-multi',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [recipe],
  template: '',
})
class TargetComponent {}

@Directive({
  selector: '[localMulti]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [recipe],
})
class TargetDirective {}

@Component({
  selector: 'view-multi',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  viewProviders: [recipe],
  template: '',
})
class ViewComponent {}

@NgModule({ providers: [recipe] })
class TargetModule {}

describe('MockBuilder:node multi providers', () => {
  beforeEach(() => {
    token = DIRECT;
  });
  afterEach(ngMocks.reset);

  it('resolves a token shared by direct and kept component providers once', () => {
    let reads = 0;
    const shared = forwardRef(() => {
      reads += 1;
      return DIRECT;
    });
    @Component({
      selector: 'kept-local-multi',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ ...recipe, provide: shared }],
    })
    class KeptComponent {}

    const metadata = MockBuilder()
      .keep(KeptComponent)
      .provide({ ...recipe, provide: shared })
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const direct = ngMocks.get(DIRECT);
    const local = ngMocks.get(
      MockRender(KeptComponent).point,
      DIRECT,
    );
    expect(direct.length).toBe(1);
    expect(local.length).toBe(1);
    expect(local[0]).not.toBe(direct[0]);
  });

  it('resolves a token shared by direct and mocked view providers once', () => {
    let reads = 0;
    const shared = forwardRef(() => {
      reads += 1;
      return DIRECT;
    });
    @Component({
      selector: 'mocked-view-multi',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [{ ...recipe, provide: shared }],
    })
    class MockedViewComponent {}

    const metadata = MockBuilder()
      .mock(MockedViewComponent)
      .keep(DIRECT)
      .provide({ ...recipe, provide: shared })
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const direct = ngMocks.get(DIRECT);
    const local = ngMocks.get(
      MockRender(MockedViewComponent).point,
      DIRECT,
    );
    expect(direct.length).toBe(1);
    expect(local.length).toBe(1);
    expect(local[0]).not.toBe(direct[0]);
  });

  it('keeps the resolved TestBed token when a component uses the same recipe', () => {
    const metadata = MockBuilder()
      .keep(TargetComponent)
      .provide(recipe)
      .build();

    // The local provider belongs to another injector. Only the direct recipe reaches TestBed.
    token = OTHER;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(ngMocks.findInstance(OTHER, undefined)).toBeUndefined();
  });

  it('keeps the direct token after a directive provider changes between builds', () => {
    const builder = MockBuilder()
      .keep(TargetDirective)
      .provide(recipe);
    builder.build();
    token = OTHER;
    const metadata = builder.build();

    token = DIRECT;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(OTHER).length).toBe(1);
    expect(ngMocks.findInstance(DIRECT, undefined)).toBeUndefined();
  });

  it('keeps the direct token when a mock retains the same view provider', () => {
    const metadata = MockBuilder()
      .mock(ViewComponent)
      .keep(DIRECT)
      .provide(recipe)
      .build();

    token = OTHER;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(ngMocks.findInstance(OTHER, undefined)).toBeUndefined();
  });

  it('keeps a module wrapper token separate from a component provider', () => {
    @NgModule({})
    class WrappedModule {}

    const metadata = MockBuilder()
      .keep(TargetComponent)
      .keep({ ngModule: WrappedModule, providers: [recipe] })
      .build();

    token = OTHER;
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(DIRECT).length).toBe(1);
    expect(ngMocks.findInstance(OTHER, undefined)).toBeUndefined();
  });

  it('preserves module sharing without sharing the local instance', async () => {
    TestBed.configureTestingModule({
      imports: [TargetModule],
      providers: [recipe],
    });
    const native = ngMocks.get(DIRECT);
    TestBed.resetTestingModule();

    await MockBuilder()
      .keep(TargetModule)
      .keep(TargetComponent)
      .provide(recipe);
    const values = ngMocks.get(DIRECT);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);

    const fixture = MockRender(TargetComponent);
    const local = ngMocks.get(fixture.point, DIRECT);
    expect(local.length).toBe(1);
    expect(local[0]).not.toBe(values[0]);
  });
});
