import {
  Component,
  ContentChild,
  Directive,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[marker]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MarkerDirective {
  public constructor(public readonly container: ViewContainerRef) {}
}

@Component({
  selector: 'query-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class HostComponent {
  @ContentChild(MarkerDirective, { read: TemplateRef } as never)
  public readonly body?: TemplateRef<object>;
}

describe('ng-mocks-render:shared container', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(HostComponent), MarkerDirective],
    });
  });

  it('hides only the view rendered by ngMocks.render', () => {
    const fixture = MockRender(
      '<query-host><ng-template marker #body>BODY</ng-template></query-host><ng-template #other>KEEP</ng-template>',
    );
    const host = ngMocks.findInstance(fixture, HostComponent);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    const other = ngMocks.findTemplateRef(fixture, 'other');
    const { container } = ngMocks.findInstance(
      fixture,
      MarkerDirective,
    );
    ngMocks.render(host, body);
    const sibling = container.createEmbeddedView(other, {});
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('BODYKEEP');

    ngMocks.hide(host, body);
    ngMocks.hide(host, body);
    expect(sibling.destroyed).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('KEEP');
  });

  it('preserves an existing view when rendering and replacing a template', () => {
    const fixture = MockRender(
      '<query-host><ng-template marker #body let-value>{{value}}</ng-template></query-host><ng-template #other>KEEP</ng-template>',
    );
    const host = ngMocks.findInstance(fixture, HostComponent);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    const other = ngMocks.findTemplateRef(fixture, 'other');
    const { container } = ngMocks.findInstance(
      fixture,
      MarkerDirective,
    );
    const sibling = container.createEmbeddedView(other, {});
    fixture.detectChanges();

    ngMocks.render(host, body, 'FIRST');
    expect(ngMocks.formatText(fixture)).toBe('KEEPFIRST');
    ngMocks.render(host, body, 'NEXT');
    expect(sibling.destroyed).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('KEEPNEXT');
  });
});
