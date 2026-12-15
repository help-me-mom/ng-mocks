import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[slot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SlotDirective {
  @Input('region') public name = '';
}

describe('ng-mocks-reveal:aliased input', () => {
  it('uses the attached directive when an instance shadows its constructor', () => {
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    });
    const fixture = MockRender(
      '<ng-template slot region="header"></ng-template>',
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    expect(slot.name).toBe('header');
    let reads = 0;
    Object.defineProperty(slot, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    expect(ngMocks.revealAll(fixture, ['region', 'header'])).toEqual([
      node,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['region', 'header']).length,
    ).toBe(1);
    expect(ngMocks.revealAll(fixture, ['region', undefined])).toEqual(
      [],
    );
    expect(reads).toBe(0);
  });

  it('resolves the input alias through an inherited constructor getter', () => {
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    });
    const fixture = MockRender(
      '<ng-template slot region="header"></ng-template>',
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    let reads = 0;
    // Keep the getter local to this instance without changing the directive class.
    const prototype = Object.create(SlotDirective.prototype);
    Object.defineProperty(prototype, 'constructor', {
      get: () => {
        reads += 1;
        return Object;
      },
    });
    Object.setPrototypeOf(slot, prototype);

    expect(ngMocks.revealAll(fixture, ['region', 'header'])).toEqual([
      node,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['region', 'header']).length,
    ).toBe(1);
    expect(reads).toBe(0);
  });
});
