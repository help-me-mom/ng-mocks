import {
  Component,
  Directive,
  OnInit,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'scope-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'child',
})
class ChildComponent {}

@Directive({
  selector: 'ng-template[slot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SlotDirective implements OnInit {
  public constructor(private readonly container: ViewContainerRef) {}

  public ngOnInit(): void {
    this.container.createComponent(ChildComponent);
  }
}

describe('mock-render-metadata:template-child-scope', () => {
  it('reveals the dynamic component from the rendered template anchor', () => {
    TestBed.configureTestingModule({
      declarations: [ChildComponent, SlotDirective],
    });
    const fixture = MockRender(SlotDirective);
    const child = ngMocks.find(fixture.point, ChildComponent);

    expect(
      ngMocks.reveal(fixture.point, ChildComponent, undefined),
    ).toBe(child);
    expect(ngMocks.formatText(fixture.point)).toBe('child');
    expect(ngMocks.formatText(fixture)).toBe('child');
  });
});
