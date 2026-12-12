import {
  Component,
  inject,
  Injectable,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let rootCalls = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public readonly label = 'real';

  public constructor() {
    rootCalls += 1;
  }
}

@Component({
  selector: 'root-policy-child',
  standalone: true,
  template: '',
})
class ChildComponent {
  public readonly service = inject(RootService);
}

@Component({
  selector: 'root-policy-parent',
  standalone: true,
  imports: [ChildComponent],
  template: '<root-policy-child></root-policy-child>',
})
class ParentComponent {}

@NgModule({ imports: [ChildComponent], exports: [ChildComponent] })
class ChildModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:declaration-imports', () => {
  beforeEach(() => {
    rootCalls = 0;
  });

  it('keeps the root of a standalone child inside a kept module', async () => {
    await MockBuilder(ChildModule);
    const child = MockRender(ChildComponent).point.componentInstance;
    expect(child.service.label).toBe('real');
  });

  it('keeps the same root after a redundant global keep', async () => {
    ngMocks.globalKeep(ChildComponent);
    await MockBuilder(ChildModule);
    const child = MockRender(ChildComponent).point.componentInstance;
    expect(child.service.label).toBe('real');
  });

  afterEach(() => ngMocks.globalWipe(ChildComponent));

  it('mocks the root of a globally kept child inside a mocked module', async () => {
    ngMocks.globalKeep(ChildComponent);
    await MockBuilder(null, ChildModule);

    const child = ngMocks.findInstance(
      MockRender('<root-policy-child></root-policy-child>'),
      ChildComponent,
    );
    expect(isMockOf(child, ChildComponent)).toBe(false);
    expect(isMockOf(child.service, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('mocks the same root when the child is kept locally', async () => {
    await MockBuilder(null, ChildModule).keep(ChildComponent);

    const child = ngMocks.findInstance(
      MockRender('<root-policy-child></root-policy-child>'),
      ChildComponent,
    );
    expect(isMockOf(child, ChildComponent)).toBe(false);
    expect(isMockOf(child.service, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('applies defaultConfig to a real child imported by a non-shallow standalone parent', async () => {
    ngMocks.defaultConfig(ChildComponent, {
      rootDependencies: 'mock',
    });
    await MockBuilder()
      .keep(ParentComponent, { shallow: false })
      .keep(NG_MOCKS_ROOT_PROVIDERS);

    const child = ngMocks.findInstance(
      MockRender(ParentComponent),
      ChildComponent,
    );
    expect(isMockOf(child, ChildComponent)).toBe(false);
    expect(isMockOf(child.service, RootService)).toBe(true);
  });

  it('applies defaultConfig to a real child imported by a kept module', async () => {
    ngMocks.defaultConfig(ChildComponent, {
      rootDependencies: 'mock',
    });
    await MockBuilder(ChildModule).keep(NG_MOCKS_ROOT_PROVIDERS);

    const child = MockRender(ChildComponent).point.componentInstance;
    expect(isMockOf(child, ChildComponent)).toBe(false);
    expect(isMockOf(child.service, RootService)).toBe(true);
  });

  it('uses the active TestBed policy when the parent view was rendered in a previous TestBed', async () => {
    TestBed.configureTestingModule({ imports: [ParentComponent] });
    const first = TestBed.createComponent(ParentComponent);
    first.detectChanges();
    expect(ngMocks.findInstance(first, ChildComponent).service).toBe(
      TestBed.inject(RootService),
    );

    TestBed.resetTestingModule();
    await MockBuilder()
      .keep(ParentComponent, { shallow: false })
      .keep(ChildComponent, { rootDependencies: 'mock' })
      .keep(NG_MOCKS_ROOT_PROVIDERS);

    const scoped = TestBed.createComponent(ParentComponent);
    scoped.detectChanges();
    expect(
      isMockOf(
        ngMocks.findInstance(scoped, ChildComponent).service,
        RootService,
      ),
    ).toBe(true);

    // A native TestBed can use the original cached view again after teardown.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [ParentComponent] });
    const last = TestBed.createComponent(ParentComponent);
    last.detectChanges();
    expect(ngMocks.findInstance(last, ChildComponent).service).toBe(
      TestBed.inject(RootService),
    );
  });

  it('applies defaultConfig when a global keep preserves a shallow standalone dependency', async () => {
    ngMocks.globalKeep(ChildComponent);
    ngMocks.defaultConfig(ChildComponent, {
      rootDependencies: 'mock',
    });
    await MockBuilder(ParentComponent).keep(NG_MOCKS_ROOT_PROVIDERS);

    const child = ngMocks.findInstance(
      MockRender(ParentComponent),
      ChildComponent,
    );
    expect(isMockOf(child, ChildComponent)).toBe(false);
    expect(isMockOf(child.service, RootService)).toBe(true);
  });
});
