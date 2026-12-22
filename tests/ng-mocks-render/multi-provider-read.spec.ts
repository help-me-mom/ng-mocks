import {
  Component,
  ContentChildren,
  Directive,
  InjectionToken,
  QueryList,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

const TEMPLATE_REF = new InjectionToken<TemplateRef<object>[]>(
  'slots',
);

@Directive({
  selector: '[primarySlot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    { provide: TEMPLATE_REF, multi: true, useExisting: TemplateRef },
  ],
})
class PrimarySlot {}

@Directive({
  selector: '[fallbackSlot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    { provide: TEMPLATE_REF, multi: true, useExisting: TemplateRef },
  ],
})
class FallbackSlot {}

@Component({
  selector: 'multi-read-slots',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Slots {
  @ContentChildren(PrimarySlot, { read: TEMPLATE_REF })
  public slots?: QueryList<TemplateRef<object>>;
}

/**
 * The first template serves as both the primary and fallback slot.
 * The content query returns three templates from two insertion points.
 */
describe('ng-mocks-render:multi provider read', () => {
  it('renders the last template after a shared slot and hides the slots independently', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(Slots), PrimarySlot, FallbackSlot],
    });
    const fixture = MockRender(
      '<multi-read-slots>before<ng-template primarySlot fallbackSlot>shared</ng-template>between<ng-template primarySlot>last</ng-template>after</multi-read-slots>',
    );
    const host = ngMocks.findInstance(fixture, Slots);
    expect(host.slots!.length).toBe(3);

    ngMocks.render(host, host.slots!.first);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforesharedbetweenafter',
    );
    ngMocks.render(host, host.slots!.last);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforesharedbetweenlastafter',
    );
    ngMocks.hide(host, host.slots!.first);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforebetweenlastafter',
    );
  });
});
