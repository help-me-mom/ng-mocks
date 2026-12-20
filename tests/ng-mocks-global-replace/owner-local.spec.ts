import { Component, Directive, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[badge]', ['standalone' as never]: false })
class BadgeDirective {}

@Directive({ selector: '[badge]', ['standalone' as never]: false })
class PrivateBadgeDirective {}

@Component({
  selector: 'badge-page',
  ['standalone' as never]: false,
  template: '<span badge></span>',
})
class BadgePageComponent {}

@NgModule({
  declarations: [
    BadgeDirective,
    PrivateBadgeDirective,
    BadgePageComponent,
  ],
  exports: [BadgeDirective, BadgePageComponent],
})
class BadgeModule {}

/**
 * The source and its private replacement already share a module and selector.
 * Both directives apply before replacement. Afterwards the element must
 * have one private directive and no instance of the source.
 */
describe('ng-mocks-global-replace:local directives', () => {
  it('applies both directives in their original module', () => {
    TestBed.configureTestingModule({ imports: [BadgeModule] });
    const page = MockRender(BadgePageComponent);
    expect(ngMocks.findInstances(page, BadgeDirective).length).toBe(
      1,
    );
    expect(
      ngMocks.findInstances(page, PrivateBadgeDirective).length,
    ).toBe(1);
  });

  it('declares a local private replacement only once', async () => {
    await MockBuilder(BadgeModule).replace(
      BadgeDirective,
      PrivateBadgeDirective,
    );
    const page = MockRender(BadgePageComponent);
    expect(ngMocks.findInstances(page, BadgeDirective).length).toBe(
      0,
    );
    expect(
      ngMocks.findInstances(page, PrivateBadgeDirective).length,
    ).toBe(1);
  });
});
