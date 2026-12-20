import { Directive, EventEmitter, Output } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'ng-template[opened], ng-container[expanded], [closed]',
  ['standalone' as never]: false,
})
class PanelDirective {
  @Output() public opened = new EventEmitter<void>();
  @Output() public expanded = new EventEmitter<void>();
}

@Directive({
  selector: 'ng-template[header], ng-container[body]',
  ['standalone' as never]: false,
})
class SlotDirective {}

@Directive({
  selector: '[editor]:not(ng-container), [toolbar]:not(ng-template)',
  ['standalone' as never]: false,
})
class LayoutDirective {}

/**
 * A static marker can select different directives on templates and containers.
 * Check the anchor tag, marker and output so reveal returns only the
 * matching alternative.
 */
describe('ng-mocks-reveal:anchor selectors', () => {
  beforeEach(() =>
    MockBuilder(PanelDirective)
      .keep(SlotDirective)
      .keep(LayoutDirective),
  );

  it('distinguishes static markers without directive inputs by their anchor tags', () => {
    const fixture = MockRender(
      '<ng-template header></ng-template><ng-container body></ng-container>',
    );
    expect(ngMocks.revealAll(fixture, SlotDirective).length).toBe(2);
    expect(ngMocks.revealAll(fixture, ['header']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['body']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, 'ng-template').length).toBe(1);
    expect(ngMocks.revealAll(fixture, 'ng-container').length).toBe(1);
  });

  it('excludes the opposite anchor tag for a static marker', () => {
    const fixture = MockRender(
      '<ng-template editor></ng-template><ng-container toolbar></ng-container>',
    );
    expect(ngMocks.revealAll(fixture, LayoutDirective).length).toBe(
      2,
    );
    expect(ngMocks.revealAll(fixture, ['editor']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['toolbar']).length).toBe(1);
  });

  it('uses the template tag and output when matching the directive', () => {
    const fixture = MockRender(
      '<ng-template (opened)="open()"></ng-template>',
      { open: () => undefined },
    );
    expect(ngMocks.revealAll(fixture, PanelDirective).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['opened']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['expanded']).length).toBe(0);
    expect(ngMocks.revealAll(fixture, ['closed']).length).toBe(0);
  });

  it('distinguishes a container from a template', () => {
    const fixture = MockRender(
      '<ng-container (expanded)="expand()"></ng-container>',
      { expand: () => undefined },
    );
    expect(ngMocks.revealAll(fixture, PanelDirective).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['expanded']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['opened']).length).toBe(0);
    expect(ngMocks.revealAll(fixture, ['closed']).length).toBe(0);
  });
});
