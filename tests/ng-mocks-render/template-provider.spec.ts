import { CommonModule } from '@angular/common';
import {
  AfterViewChecked,
  Component,
  ContentChild,
  ContentChildren,
  Directive,
  forwardRef,
  InjectionToken,
  Input,
  OnDestroy,
  QueryList,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockRender,
  MockService,
  ngMocks,
} from 'ng-mocks';

const SLOT = new InjectionToken<TemplateRef<object>>('slot');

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
  selector: 'plural-slots',
  standalone: true,
  template: '',
})
class Plural {
  @ContentChildren(SLOT) public slots!: QueryList<
    TemplateRef<object>
  >;
}

@Component({
  selector: 'single-slot',
  standalone: true,
  template: '',
})
class Singular {
  @ContentChild(SLOT) public slot!: TemplateRef<object>;
}

const OWNER = new InjectionToken<object>('owner');

@Component({
  selector: 'nested-slot',
  standalone: true,
  template: '',
})
class NestedSlot {
  @ContentChild(OWNER) public owner!: object;
  @ContentChild('body') public body!: TemplateRef<object>;
}

@Component({ selector: 'outer-slot', standalone: true, template: '' })
class OuterSlot {
  @ContentChild(NestedSlot) public nested!: NestedSlot;
}

@Directive({
  selector: '[slotOwner]',
  standalone: true,
  providers: [{ provide: OWNER, useExisting: OuterSlot }],
})
class SlotOwnerDirective {}

class SlotService {
  public read(): string {
    return 'real';
  }
}

@Directive({
  selector: '[slotService]',
  standalone: true,
  providers: [
    { provide: OWNER, useFactory: () => MockService(SlotService) },
  ],
})
class SlotServiceDirective {}

@Component({
  selector: 'external-slot',
  standalone: true,
  template: '',
})
class External implements AfterViewChecked {
  @Input() public body!: TemplateRef<object>;

  public ngAfterViewChecked(): void {
    throw new Error('real lifecycle hook');
  }
}

let destroyed = 0;

@Directive({ selector: '[trackView]', standalone: true })
class TrackView implements OnDestroy {
  public ngOnDestroy(): void {
    destroyed += 1;
  }
}

describe('ng-mocks-render:template-provider', () => {
  it('passes a mocked service in a query when rendering and hiding another slot', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(NestedSlot), SlotServiceDirective],
    });
    const fixture = MockRender(
      '<nested-slot><span slotService></span><ng-template #body>BODY</ng-template></nested-slot>',
    );
    const nested = ngMocks.findInstance(fixture, NestedSlot);
    const body = ngMocks.findTemplateRef(fixture, 'body');

    expect(nested.owner).toBe(
      ngMocks.get(ngMocks.find(fixture, 'span'), OWNER),
    );
    ngMocks.render(nested, body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    ngMocks.hide(nested);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('rejects a mocked service as a template owner', () => {
    const service = MockService(SlotService);
    expect(() => ngMocks.hide(service)).toThrow(
      new Error('Only instances of mock declarations are accepted'),
    );
  });

  it('follows nested queries when a provider points back to the outer mock', () => {
    TestBed.configureTestingModule({
      imports: [
        MockComponent(OuterSlot),
        MockComponent(NestedSlot),
        SlotOwnerDirective,
      ],
    });
    const fixture = MockRender(
      '<outer-slot><nested-slot><span slotOwner></span><ng-template #body>BODY</ng-template></nested-slot></outer-slot>',
    );
    const outer = ngMocks.findInstance(fixture, OuterSlot);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    // Both mocks remain reachable through the other one's content query.
    expect(outer.nested.owner).toBe(outer);
    ngMocks.render(outer, body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    ngMocks.hide(outer);
    expect(ngMocks.formatText(fixture)).toBe('');
    ngMocks.render(outer, body);
    ngMocks.hide(outer, body);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  // The provider is on the span, while the template is declared outside the host.
  it('renders provider-supplied TemplateRef at a ContentChild slot', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(Singular), SlotDirective],
    });
    const fixture = MockRender(
      '<ng-template #body>BODY</ng-template><single-slot>BEFORE<span [slotTemplate]="body"></span>AFTER</single-slot>',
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

  it('renders provider-supplied TemplateRef at a ContentChildren slot', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(Plural), SlotDirective],
    });
    const fixture = MockRender(
      '<ng-template #body>BODY</ng-template><plural-slots>BEFORE<span [slotTemplate]="body"></span>AFTER</plural-slots>',
    );
    const host = ngMocks.findInstance(fixture, Plural);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    expect(host.slots.first.elementRef.nativeElement).toBe(
      body.elementRef.nativeElement,
    );
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREBODYAFTER');
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BEFOREAFTER');
  });

  it('keeps the original lifecycle method mocked separately on each host', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(External)],
    });
    const fixture = MockRender(
      '<external-slot></external-slot><external-slot></external-slot>',
    );
    const hosts = ngMocks.findAll(fixture, External);
    const first = ngMocks.get(hosts[0], External);
    const second = ngMocks.get(hosts[1], External);
    expect(first.ngAfterViewChecked).not.toBe(
      second.ngAfterViewChecked,
    );
    expect(() => first.ngAfterViewChecked()).not.toThrow();
  });

  it('keeps an external template inside a moved host', () => {
    TestBed.configureTestingModule({
      imports: [CommonModule, MockComponent(External)],
    });
    const params = { ids: [1, 2] };
    const fixture = MockRender(
      '<ng-template #body let-id>{{ id }}</ng-template><external-slot *ngFor="let id of ids" [body]="body"></external-slot>',
      params,
    );
    const hosts = ngMocks.findAll(fixture, External);
    const second = ngMocks.get(hosts[1], External);
    ngMocks.render(second, second.body, 2);
    fixture.detectChanges();
    expect(hosts[1].nativeElement.textContent).toBe('2');
    params.ids = [2, 1];
    fixture.detectChanges();
    const moved =
      fixture.nativeElement.querySelectorAll('external-slot');
    expect(moved[0]).toBe(hosts[1].nativeElement);
    expect(moved[0].textContent).toBe('2');
    ngMocks.hide(second, second.body);
    expect(moved[0].textContent).toBe('');
  });

  it('updates the external template when the parent binding changes', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(External)],
    });
    const params = { label: 'initial' };
    const fixture = MockRender(
      '<ng-template #body>{{ label }}</ng-template><external-slot [body]="body"></external-slot>',
      params,
    );
    const host = ngMocks.findInstance(fixture, External);
    ngMocks.render(host, host.body);
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.label = 'updated';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('destroys an external view when only its host is removed', () => {
    destroyed = 0;
    TestBed.configureTestingModule({
      imports: [CommonModule, MockComponent(External), TrackView],
    });
    const params = { visible: true };
    const fixture = MockRender(
      '<ng-template #body><span trackView>BODY</span></ng-template><external-slot *ngIf="visible" [body]="body"></external-slot>',
      params,
    );
    const host = ngMocks.findInstance(fixture, External);
    ngMocks.render(host, host.body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    expect(destroyed).toBe(0);

    params.visible = false;
    fixture.detectChanges();
    expect(destroyed).toBe(1);
    expect(ngMocks.formatText(fixture)).toBe('');
  });
});
