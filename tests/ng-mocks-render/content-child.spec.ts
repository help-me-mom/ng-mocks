import {
  Component,
  ContentChild,
  Directive,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[marker]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MarkerDirective {}

@Component({
  selector: 'query-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class HostComponent {
  @ContentChild(MarkerDirective, { read: TemplateRef } as never)
  public readonly body?: TemplateRef<object>;
}

describe('ng-mocks-render:content-child', () => {
  // View Engine takes the first marker even when it cannot supply a
  // TemplateRef. Ivy skips that marker and selects the template.
  if (!('ɵcmp' in HostComponent)) {
    it('leaves the native query empty when the first marker is a span', () => {
      TestBed.configureTestingModule({
        declarations: [HostComponent, MarkerDirective],
      });
      const fixture = MockRender(
        '<query-host><span marker></span><ng-template marker>BODY</ng-template></query-host>',
      );
      expect(
        ngMocks.findInstance(fixture, HostComponent).body,
      ).toBeUndefined();
    });

    it('preserves the empty query on a mock', () => {
      TestBed.configureTestingModule({
        declarations: [MockComponent(HostComponent), MarkerDirective],
      });
      const fixture = MockRender(
        '<query-host><span marker></span><ng-template marker #body>BODY</ng-template></query-host>',
      );
      const host = ngMocks.findInstance(fixture, HostComponent);
      const body = ngMocks.findTemplateRef(fixture, 'body');
      expect(host.body).toBeUndefined();
      expect(() => ngMocks.render(host, body)).toThrow(
        new Error('Cannot find path to the TemplateRef'),
      );
    });

    return;
  }

  it('uses the first marker that can supply a template', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(HostComponent), MarkerDirective],
    });
    const fixture = MockRender(
      '<query-host><span marker></span>BEFORE<ng-template marker #body>BODY</ng-template>AFTER</query-host>',
    );
    const host = ngMocks.findInstance(fixture, HostComponent);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');

    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
  });
});
