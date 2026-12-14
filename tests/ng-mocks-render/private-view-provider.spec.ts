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

const SLOT = new InjectionToken<TemplateRef<object>>('slot');

@Directive({
  selector: '[marker]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MarkerDirective {}

@Component({
  selector: 'private-slot',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  viewProviders: [{ provide: SLOT, useValue: undefined }],
})
class PrivateSlot {}

@Directive({
  selector: '[publicSlot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [{ provide: SLOT, useExisting: TemplateRef }],
})
class PublicSlot {}

@Component({
  selector: 'slot-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class SlotHost {
  @ContentChildren(MarkerDirective, { read: SLOT })
  public slots!: QueryList<TemplateRef<object>>;
}

describe('ng-mocks-render:private-view-provider', () => {
  // Angular 9–11 also compile this suite with View Engine.
  if (!(SlotHost as typeof SlotHost & { ɵcmp?: unknown }).ɵcmp) {
    it('needs Ivy component metadata', () => {
      expect('ɵcmp' in SlotHost).toBe(false);
    });

    return;
  }

  it('renders at the public provider after a private match', () => {
    TestBed.configureTestingModule({
      declarations: [
        MockComponent(SlotHost),
        MarkerDirective,
        PrivateSlot,
        PublicSlot,
      ],
    });
    const fixture = MockRender(
      '<slot-host><private-slot marker></private-slot>BEFORE<ng-template marker publicSlot>BODY</ng-template>AFTER</slot-host>',
    );
    const host = ngMocks.findInstance(fixture, SlotHost);
    expect(host.slots.length).toBe(1);
    const body = host.slots.first;
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
  });
});
