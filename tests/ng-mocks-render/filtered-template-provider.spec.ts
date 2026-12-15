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

const SLOT = new InjectionToken<TemplateRef<object> | undefined>(
  'slot',
);

@Directive({ selector: '[marker]', standalone: true })
class MarkerDirective {}

@Component({
  selector: 'private-slot',
  standalone: true,
  template: '',
  viewProviders: [{ provide: SLOT, useValue: undefined }],
})
class PrivateSlot {}

@Directive({
  selector: '[slotTemplate]',
  standalone: true,
  providers: [
    {
      provide: SLOT,
      deps: [forwardRef(() => SlotDirective)],
      useFactory: (slot: SlotDirective) => slot.slotTemplate,
    },
  ],
})
class SlotDirective {
  @Input() public slotTemplate?: TemplateRef<object>;
}

@Component({
  selector: 'single-slot',
  standalone: true,
  template: '',
})
class Singular {
  @ContentChild(MarkerDirective, { read: SLOT })
  public slot!: TemplateRef<object>;
}

@Component({
  selector: 'plural-slots',
  standalone: true,
  template: '',
})
class Plural {
  @ContentChildren(MarkerDirective, { read: SLOT })
  public slots!: QueryList<TemplateRef<object>>;
}

// Only the middle marker provides SLOT. The template's own anchor is outside the host.
const markers =
  '<span marker></span>BEFORE<span marker [slotTemplate]="body"></span>AFTER<span marker></span>';

describe('ng-mocks-render:filtered-template-provider', () => {
  it('skips a private view provider when choosing a content container', () => {
    TestBed.configureTestingModule({
      imports: [
        MockComponent(Plural),
        PrivateSlot,
        MarkerDirective,
        SlotDirective,
      ],
    });
    const fixture = MockRender(
      '<ng-template #body>BODY</ng-template><plural-slots><private-slot marker></private-slot>BEFORE<span marker [slotTemplate]="body"></span>AFTER</plural-slots>',
    );
    const host = ngMocks.findInstance(fixture, Plural);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    expect(host.slots.length).toBe(1);
    expect(host.slots.first.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
  });

  it('skips markers without the requested provider in real queries', () => {
    TestBed.configureTestingModule({
      imports: [Singular, Plural, MarkerDirective, SlotDirective],
    });
    const fixture = MockRender(
      `<ng-template #body>BODY</ng-template><single-slot>${markers}</single-slot><plural-slots>${markers}</plural-slots>`,
    );
    const body = ngMocks.findTemplateRef(fixture, 'body');
    const single = ngMocks.findInstance(fixture, Singular);
    const plural = ngMocks.findInstance(fixture, Plural);
    expect(single.slot.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
    expect(plural.slots.length).toBe(1);
    expect(plural.slots.first.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
  });

  it('renders at the marker that supplies the ContentChild value', () => {
    TestBed.configureTestingModule({
      imports: [
        MockComponent(Singular),
        MarkerDirective,
        SlotDirective,
      ],
    });
    const fixture = MockRender(
      `<ng-template #body>BODY</ng-template><single-slot>${markers}</single-slot>`,
    );
    const host = ngMocks.findInstance(fixture, Singular);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    expect(host.slot.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
  });

  it('renders at the marker that supplies the ContentChildren value', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [
        MockComponent(Plural),
        MarkerDirective,
        SlotDirective,
      ],
      providers: [
        {
          provide: SLOT,
          useFactory: () => {
            calls += 1;
            return undefined;
          },
        },
      ],
    });
    const fixture = MockRender(
      `<ng-template #body>BODY</ng-template><plural-slots>${markers}</plural-slots>`,
    );
    const host = ngMocks.findInstance(fixture, Plural);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    expect(host.slots.length).toBe(1);
    expect(host.slots.first.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
    // A marker without a local provider must not resolve the module's fallback.
    expect(calls).toBe(0);
    expect(TestBed.inject(SLOT)).toBeUndefined();
    expect(calls).toBe(1);
  });

  it('finds the matching container when the host shadows its constructor', () => {
    TestBed.configureTestingModule({
      imports: [
        MockComponent(Plural),
        MarkerDirective,
        SlotDirective,
      ],
    });
    const fixture = MockRender(
      `<ng-template #body>BODY</ng-template><plural-slots>${markers}</plural-slots>`,
    );
    const host = ngMocks.findInstance(fixture, Plural);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    expect(host.slots.length).toBe(1);
    let reads = 0;
    Object.defineProperty(host, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
    expect(reads).toBe(0);
  });
});
