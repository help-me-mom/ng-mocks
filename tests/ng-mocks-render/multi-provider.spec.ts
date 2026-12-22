import {
  Component,
  ContentChild,
  ContentChildren,
  Directive,
  forwardRef,
  InjectionToken,
  Input,
  QueryList,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

const SLOT = new InjectionToken<TemplateRef<object>[]>('slots');

@Directive({
  selector: '[primarySlot]',
  standalone: true,
  providers: [
    { provide: SLOT, multi: true, useExisting: TemplateRef },
  ],
})
class PrimarySlot {}

@Directive({
  selector: '[fallbackSlot]',
  standalone: true,
  providers: [
    { provide: SLOT, multi: true, useExisting: TemplateRef },
  ],
})
class FallbackSlot {}

@Directive({
  selector: '[emptySlot]',
  standalone: true,
  providers: [{ provide: SLOT, useValue: [] }],
})
class EmptySlot {}

@Component({
  selector: 'multi-slots',
  standalone: true,
  template: '',
})
class Slots {
  @ContentChildren(SLOT) public slots!: QueryList<
    TemplateRef<object>
  >;
}

@Component({ selector: 'first-slot', standalone: true, template: '' })
class FirstSlot {
  @ContentChild(SLOT) public slot!: TemplateRef<object>;
}

@Directive({ selector: '[slotMarker]', standalone: true })
class SlotMarker {}

@Directive({
  selector: '[externalSlot]',
  standalone: true,
  providers: [
    {
      provide: SLOT,
      multi: true,
      deps: [forwardRef(() => ExternalSlot)],
      useFactory: (slot: ExternalSlot) => slot.externalSlot,
    },
  ],
})
class ExternalSlot {
  @Input() public externalSlot!: TemplateRef<object>;
}

@Component({
  selector: 'filtered-slots',
  standalone: true,
  template: '',
})
class FilteredSlots {
  @ContentChildren(SlotMarker, { read: SLOT })
  public slots!: QueryList<TemplateRef<object>>;
}

/**
 * Angular flattens multi-provider values into the content query.
 * Two directives can register the same template, but they share one anchor.
 */
describe('ng-mocks-render:multi provider', () => {
  it('renders the first value after an empty group at its own anchor', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(FirstSlot), EmptySlot, PrimarySlot],
    });
    const fixture = MockRender(
      '<first-slot><span emptySlot></span>before<ng-template primarySlot>shared</ng-template>after</first-slot>',
    );
    const host = ngMocks.findInstance(fixture, FirstSlot);
    expect(host.slot).toBeDefined();
    ngMocks.render(host, host.slot);
    expect(ngMocks.formatText(fixture)).toBe('beforesharedafter');
    ngMocks.hide(host, host.slot);
    expect(ngMocks.formatText(fixture)).toBe('beforeafter');
  });

  it('skips an empty group when another anchor supplies two slots', () => {
    TestBed.configureTestingModule({
      imports: [
        MockComponent(Slots),
        EmptySlot,
        PrimarySlot,
        FallbackSlot,
      ],
    });
    const fixture = MockRender(
      '<multi-slots><span emptySlot></span>before<ng-template primarySlot fallbackSlot>shared</ng-template>after</multi-slots>',
    );
    const host = ngMocks.findInstance(fixture, Slots);
    expect(host.slots.length).toBe(2);
    ngMocks.render(host, host.slots.first);
    expect(ngMocks.formatText(fixture)).toBe('beforesharedafter');
  });

  it('renders the shared template and the following template at their own anchors', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(Slots), PrimarySlot, FallbackSlot],
    });
    const fixture = MockRender(
      '<multi-slots>before<ng-template primarySlot fallbackSlot>shared</ng-template>between<ng-template primarySlot>last</ng-template>after</multi-slots>',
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

  it('uses the supplying marker even when a skipped marker offsets the extra value', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [
        MockComponent(FilteredSlots),
        SlotMarker,
        PrimarySlot,
        ExternalSlot,
      ],
      providers: [
        {
          provide: SLOT,
          multi: true,
          useFactory: () => {
            calls += 1;
            return undefined;
          },
        },
      ],
    });
    const fixture = MockRender(
      '<ng-template #body>external</ng-template><filtered-slots><span slotMarker></span>before<ng-template slotMarker primarySlot [externalSlot]="body" #shared>shared</ng-template>after</filtered-slots>',
    );
    const host = ngMocks.findInstance(fixture, FilteredSlots);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    const shared = ngMocks.findTemplateRef(fixture, 'shared');
    // Both results belong to the second marker. Rendering one replaces the other.
    expect(host.slots.length).toBe(2);
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('beforeexternalafter');
    ngMocks.render(host, shared);
    expect(ngMocks.formatText(fixture)).toBe('beforesharedafter');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('beforesharedafter');
    expect(calls).toBe(0);
  });
});
