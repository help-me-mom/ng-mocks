import {
  Component,
  ComponentFactoryResolver,
  NgModule,
  ViewContainerRef,
} from '@angular/core';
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
  public constructor() {
    realConstructorCalls += 1;
  }
}

@Component({
  selector: 'late-host',
  ['standalone' as never]: false,
  template: '',
})
class HostComponent {
  public constructor(
    public readonly container: ViewContainerRef,
    public readonly resolver: ComponentFactoryResolver,
  ) {}
}

/**
 * The legacy factory resolver could use the class selected before a late export.
 * Check that resolving the factory creates the mock now visible to TestBed.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15340
 */
describe('issue-15340:late component factory', () => {
  beforeEach(() => {
    ngMocks.reset();
    realConstructorCalls = 0;
  });
  afterEach(() => ngMocks.reset());

  it('resolves a mock exported after the builder configuration', () => {
    TestBed.configureTestingModule(
      MockBuilder(HostComponent).build(),
    );
    const active = MockComponent(ChildComponent);
    @NgModule({
      declarations: [active],
      exports: [active],
      ['entryComponents' as never]: [active],
    })
    class ChildModule {}

    TestBed.configureTestingModule({ imports: [ChildModule] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(getMockedNgDefOf(ChildComponent, 'c')).toBe(active);

    const factory =
      fixture.componentInstance.resolver.resolveComponentFactory(
        ChildComponent,
      );
    expect(factory.componentType).toBe(active);
    const child =
      fixture.componentInstance.container.createComponent(factory);
    child.changeDetectorRef.detectChanges();

    expect(isMockOf(child.instance, ChildComponent)).toBe(true);
    expect(realConstructorCalls).toBe(0);
    expect(child.location.nativeElement.textContent).toBe('');
  });
});
