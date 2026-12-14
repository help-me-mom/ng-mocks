import { Component, ContentChild, TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'query-selectors',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<ng-content></ng-content>',
})
class TargetComponent {
  @ContentChild('header$', {} as never)
  public résumé$?: TemplateRef<object>;

  @ContentChild('header_', {} as never)
  public underscore?: TemplateRef<object>;

  @ContentChild('headeré', {} as never)
  public accented?: TemplateRef<object>;
}

const template = `
  <query-selectors>
    <ng-template #header$ let-value>dollar:{{ value }}</ng-template>
    <ng-template #header_ let-value>underscore:{{ value }}</ng-template>
    <ng-template #headeré let-value>accent:{{ value }}</ng-template>
  </query-selectors>
`;

describe('Rerender of a rendered @ContentChild:selectors', () => {
  it('resolves each template name on the real component', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const fixture = MockRender(template);
    const target = ngMocks.findInstance(fixture, TargetComponent);

    expect(target.résumé$).toBeDefined();
    expect(target.underscore).toBeDefined();
    expect(target.accented).toBeDefined();
    expect(target.résumé$!.elementRef.nativeElement).not.toBe(
      target.underscore!.elementRef.nativeElement,
    );
  });

  it('renders each template with its own configured context', async () => {
    await MockBuilder().mock(TargetComponent, {
      render: {
        header$: { $implicit: 'first' },
        header_: { $implicit: 'second' },
        headeré: { $implicit: 'third' },
      },
    });
    const fixture = MockRender(template);

    const header = ngMocks.find(fixture, '[data-key="header$"]');
    expect(ngMocks.formatText(header)).toBe('dollar:first');
    const underscore = ngMocks.find(fixture, '[data-key="header_"]');
    expect(ngMocks.formatText(underscore)).toBe('underscore:second');
    const accented = ngMocks.find(fixture, '[data-key="headeré"]');
    expect(ngMocks.formatText(accented)).toBe('accent:third');
  });

  it('renders the original property name when selecting by field', async () => {
    await MockBuilder().mock(TargetComponent);
    const fixture = MockRender(template);
    const target = ngMocks.find(
      fixture.debugElement,
      MockComponent(TargetComponent),
    ).componentInstance;

    target.__render(['résumé$'], 'value');
    const block = ngMocks.find(fixture, '[data-prop="résumé$"]');
    expect(ngMocks.formatText(block)).toBe('dollar:value');
    target.__hide(['résumé$']);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('hides and rerenders one template without changing its sibling', async () => {
    await MockBuilder().mock(TargetComponent);
    const fixture = MockRender(template);
    const target = ngMocks.find(
      fixture.debugElement,
      MockComponent(TargetComponent),
    ).componentInstance;

    target.__render('header_', 'kept');
    target.__render('header$', 'before');
    expect(ngMocks.formatText(fixture)).toContain('dollar:before');

    target.__hide('header$');
    expect(ngMocks.formatText(fixture)).toBe('underscore:kept');

    target.__render('header$', 'after');
    expect(ngMocks.formatText(fixture)).toContain('dollar:after');
    expect(ngMocks.formatText(fixture)).toContain('underscore:kept');
  });
});
