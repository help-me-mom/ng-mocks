import {
  Component,
  Directive,
  Input,
  OnInit,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'template-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'child',
})
class ChildComponent {}

@Directive({
  selector: 'ng-template[slot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SlotDirective implements OnInit {
  @Input() public slot = '';

  public constructor(private readonly container: ViewContainerRef) {}

  public ngOnInit(): void {
    this.container.createComponent(ChildComponent);
  }
}

describe('mock-render-metadata:template-child', () => {
  it('keeps the anchor as the fixture point when the directive creates a component', () => {
    TestBed.configureTestingModule({
      declarations: [ChildComponent, SlotDirective],
    });
    const fixture = MockRender(SlotDirective, { slot: 'header' });
    // The dynamic component is the first child element of the wrapper.
    expect(ngMocks.formatText(fixture)).toBe('child');
    const anchor = ngMocks.reveal(fixture, SlotDirective);
    const target = anchor.injector.get(SlotDirective);
    expect(target.slot).toBe('header');
    expect(fixture.point.nativeNode).toBe(anchor.nativeNode);
    expect(fixture.point.componentInstance).toBe(target);
    const child = ngMocks.find(fixture.point, ChildComponent);
    expect(fixture.point.children).toEqual([child]);
    expect(fixture.point.childNodes).toEqual([child]);
    expect(fixture.point.query(By.directive(ChildComponent))).toBe(
      child,
    );
    expect(
      fixture.point.queryAll(By.directive(ChildComponent)),
    ).toEqual([child]);
    expect(
      fixture.point.queryAllNodes(node => node === child),
    ).toEqual([child]);
  });
});
