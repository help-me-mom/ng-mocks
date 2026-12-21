import { Component, Directive, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Directive({ selector: '[badge]', standalone: false })
class BadgeDirective {}

@Component({
  selector: 'test-child',
  standalone: true,
  template: 'source',
})
class ChildComponent {}

@Component({
  selector: 'test-child',
  standalone: false,
  host: { 'data-replacement': 'standalone-sibling' },
  template: 'replacement',
})
class ReplacementComponent {}

@Component({
  selector: 'test-page',
  standalone: true,
  imports: [ChildComponent],
  template: '<test-child></test-child><span badge></span>',
})
class PageComponent {}

@NgModule({
  declarations: [ReplacementComponent, BadgeDirective],
  exports: [ReplacementComponent, BadgeDirective],
})
class OwnerModule {}

/**
 * A standalone page imports only its child. Bringing in the replacement's
 * entire module would also activate the exported badge directive.
 * The page must render the replacement and leave the badge inactive.
 */
describe('ng-mocks-global-replace:standalone siblings', () => {
  it('keeps the directive outside the standalone component imports', async () => {
    await MockBuilder()
      .keep(OwnerModule)
      .keep(PageComponent)
      .replace(ChildComponent, ReplacementComponent);
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });
});
