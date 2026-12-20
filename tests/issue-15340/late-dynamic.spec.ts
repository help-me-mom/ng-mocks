import { Component, NgModule, ViewContainerRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockBuilder,
  MockComponent,
  ngMocks,
} from 'ng-mocks';

let realConstructorCalls = 0;

@Component({
  selector: 'late-child',
  ['standalone' as never]: false,
  template: 'real',
})
class ChildComponent {
  public name = 'real';

  public constructor() {
    realConstructorCalls += 1;
  }
}

@NgModule({
  declarations: [ChildComponent],
  exports: [ChildComponent],
})
class ChildModule {}

@Component({
  selector: 'late-host',
  ['standalone' as never]: false,
  template: '',
})
class HostComponent {
  public constructor(public readonly container: ViewContainerRef) {}
}

/**
 * A dynamic component can change after TestBed receives the builder metadata.
 * Check that the container creates the active class and preserves an already
 * injected mock when an export changes.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15340
 */
describe('issue-15340:late dynamic component', () => {
  beforeEach(() => {
    ngMocks.reset();
    realConstructorCalls = 0;
  });
  afterEach(() => ngMocks.reset());

  it('creates the mock declared after the builder configuration', () => {
    TestBed.configureTestingModule(
      MockBuilder(HostComponent).build(),
    );
    const active = MockComponent(ChildComponent);
    TestBed.configureTestingModule({ declarations: [active] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(getMockedNgDefOf(ChildComponent, 'c')).toBe(active);

    const child =
      fixture.componentInstance.container.createComponent(
        ChildComponent,
      );
    child.changeDetectorRef.detectChanges();

    // Mock instances inherit the original prototype. ComponentRef identifies Angular's selected class.
    expect(child.componentType).toBe(active);
    expect(isMockOf(child.instance, ChildComponent)).toBe(true);
    expect(realConstructorCalls).toBe(0);
    expect(child.location.nativeElement.textContent).toBe('');
  });

  it('replays the injected instance of a mock exported after the builder configuration', () => {
    TestBed.configureTestingModule(
      MockBuilder(HostComponent).build(),
    );
    const active = MockComponent(ChildComponent);
    @NgModule({ declarations: [active], exports: [active] })
    class LateModule {}

    TestBed.configureTestingModule({
      imports: [LateModule],
      providers: [{ provide: ChildComponent, useClass: active }],
    });
    const seed = ngMocks.get(ChildComponent);
    seed.name = 'supplied';
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const child =
      fixture.componentInstance.container.createComponent(
        ChildComponent,
      );
    child.changeDetectorRef.detectChanges();

    expect(child.componentType).toBe(active);
    expect(child.instance).not.toBe(seed);
    expect(child.instance.name).toBe('supplied');
    expect(ngMocks.get(ChildComponent)).toBe(child.instance);
    expect(realConstructorCalls).toBe(0);
  });

  it('uses the active mock for creation and later cache lookups', () => {
    const setup = MockBuilder(HostComponent)
      .mock(ChildModule)
      .build();
    TestBed.configureTestingModule(setup);
    const active = MockComponent(ChildComponent);
    TestBed.overrideModule(setup.imports![0], {
      set: { declarations: [active], exports: [active] },
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const child =
      fixture.componentInstance.container.createComponent(
        ChildComponent,
      );
    child.changeDetectorRef.detectChanges();

    expect(child.componentType).toBe(active);
    expect(getMockedNgDefOf(ChildComponent, 'c')).toBe(active);
    expect(MockComponent(ChildComponent)).toBe(active);
    expect(realConstructorCalls).toBe(0);
  });

  it('creates the restored component after TestBed replaces a generated export', () => {
    const cached = MockComponent(ChildComponent);
    const setup = MockBuilder(HostComponent)
      .mock(ChildModule)
      .build();
    TestBed.configureTestingModule(setup);
    TestBed.overrideModule(setup.imports![0], {
      set: {
        declarations: [ChildComponent],
        exports: [ChildComponent],
      },
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(() => getMockedNgDefOf(ChildComponent, 'c')).toThrow(
      new Error(`There is no mock for ${ChildComponent.name}`),
    );

    const child =
      fixture.componentInstance.container.createComponent(
        ChildComponent,
      );
    child.changeDetectorRef.detectChanges();

    expect(child.instance.constructor).toBe(ChildComponent);
    expect(child.componentType).toBe(ChildComponent);
    expect(isMockOf(child.instance, ChildComponent)).toBe(false);
    expect(realConstructorCalls).toBe(1);
    expect(child.location.nativeElement.textContent).toBe('real');
    expect(MockComponent(ChildComponent)).toBe(cached);
  });

  it('creates the restored private component when the module only declares it', () => {
    const setup = MockBuilder(HostComponent)
      .mock(ChildModule)
      .build();
    TestBed.configureTestingModule(setup);
    TestBed.overrideModule(setup.imports![0], {
      set: { declarations: [ChildComponent], exports: [] },
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const child =
      fixture.componentInstance.container.createComponent(
        ChildComponent,
      );
    child.changeDetectorRef.detectChanges();

    expect(child.componentType).toBe(ChildComponent);
    expect(realConstructorCalls).toBe(1);
    expect(child.location.nativeElement.textContent).toBe('real');
    expect(() => getMockedNgDefOf(ChildComponent, 'c')).toThrow(
      new Error(`There is no mock for ${ChildComponent.name}`),
    );
  });
});
