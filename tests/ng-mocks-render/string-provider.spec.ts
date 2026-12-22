import {
  Component,
  ContentChildren,
  Directive,
  QueryList,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[primarySlot]',
  standalone: true,
  providers: [
    { provide: 'slots', multi: true, useExisting: TemplateRef },
  ],
})
class PrimarySlot {}

@Directive({
  selector: '[fallbackSlot]',
  standalone: true,
  providers: [
    { provide: 'slots', multi: true, useExisting: TemplateRef },
  ],
})
class FallbackSlot {}

@Component({
  selector: 'named-slots',
  standalone: true,
  template: '',
})
class Slots {
  @ContentChildren('slots') public slots!: QueryList<
    TemplateRef<object>
  >;
}

/**
 * A string selector can match a provider or a local reference.
 * The multi token contributes two results at the same anchor before a named template.
 */
describe('ng-mocks-render:string provider', () => {
  it('renders the named template after the multi token at its own anchor', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(Slots), PrimarySlot, FallbackSlot],
    });
    const fixture = MockRender(
      '<named-slots>before<ng-template primarySlot fallbackSlot>shared</ng-template>between<ng-template #slots>last</ng-template>after</named-slots>',
    );
    const host = ngMocks.findInstance(fixture, Slots);
    expect(host.slots.length).toBe(3);
    ngMocks.render(host, host.slots.first);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforesharedbetweenafter',
    );
    ngMocks.render(host, host.slots.last);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforesharedbetweenlastafter',
    );
    ngMocks.hide(host, host.slots.first);
    expect(ngMocks.formatText(fixture)).toBe(
      'beforebetweenlastafter',
    );
  });
});
