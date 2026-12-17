import {
  Component,
  Directive,
  EventEmitter,
  HostListener,
  InjectionToken,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: '.metadata-card',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class ClassComponent {
  @Input() public label = '';
}

@Component({
  selector: 'button:not(.disabled)',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class ButtonComponent {
  @Input() public label = '';
}

@Component({
  selector: '[metadataCard]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class AttributeComponent {
  @Input('metadataCard') public label = 'initial';
  @Input() public accent = 'default';
}

@Directive({
  selector: 'input',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '[value]': 'inputValue' },
})
class InputDirective {
  @Input() public inputValue = '';
}

@Directive({
  selector: '[metadataTrigger]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TriggerDirective {
  @Input() public metadataTrigger = 'initial';
  @Output() public activated = new EventEmitter<string>();

  @HostListener('click')
  public onClick(): void {
    this.activated.emit(this.metadataTrigger);
  }
}

describe('mock-render-metadata:css-selector', () => {
  it('uses the active selector when installing a delayed factory', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    });
    const render = MockRenderFactory(
      AttributeComponent,
      ['metadataCard'],
      {
        configureTestBed: false,
      },
    );
    TestBed.overrideComponent(AttributeComponent, {
      set: { selector: '.other' },
    });

    expect(
      ngMocks.formatText(render({ metadataCard: 'bound' })),
    ).toBe('bound');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    });
    expect(
      ngMocks.formatText(render({ metadataCard: 'restored' })),
    ).toBe('restored');
  });

  it('recognizes an attribute selector with an empty value', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    }).overrideComponent(AttributeComponent, {
      set: { selector: '[metadataCard=""]' },
    });

    const fixture = MockRender(AttributeComponent, {
      metadataCard: 'bound',
    });
    expect(ngMocks.formatText(fixture)).toBe('bound');
  });

  it('selects only the component whose input alias matches its selector', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent, ClassComponent],
    }).overrideComponent(ClassComponent, {
      set: { selector: 'div' },
    });

    const fixture = MockRender(AttributeComponent, {
      metadataCard: 'bound',
    });
    expect(fixture.point.componentInstance.label).toBe('bound');
    expect(ngMocks.formatText(fixture)).toBe('bound');
    expect(
      ngMocks.findInstance(fixture, ClassComponent, undefined),
    ).toBeUndefined();
  });

  it('respects excluded attributes when choosing the component selector', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    }).overrideComponent(AttributeComponent, {
      set: { selector: '[metadataCard]:not([accent])' },
    });
    const included = MockRenderFactory(AttributeComponent, [
      'metadataCard',
    ]);
    const excluded = MockRenderFactory(AttributeComponent, [
      'metadataCard',
      'accent',
    ]);
    // Both wrappers must be in scope before TestBed creates the first fixture.
    included.configureTestBed();
    excluded.configureTestBed();

    expect(
      ngMocks.formatText(included({ metadataCard: 'first' })),
    ).toBe('first');
    const fixture = excluded({
      metadataCard: 'second',
      accent: 'blue',
    });
    expect(fixture.point.componentInstance.accent).toBe('blue');
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('recognizes a selector that repeats an attribute', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    }).overrideComponent(AttributeComponent, {
      set: { selector: '[metadataCard][metadataCard]' },
    });

    const fixture = MockRender(AttributeComponent, {
      metadataCard: 'bound',
    });
    expect(ngMocks.formatText(fixture)).toBe('bound');
  });

  it('keeps the generated selector when the original requires a literal attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    }).overrideComponent(AttributeComponent, {
      set: { selector: '[metadataCard="fixed"]' },
    });

    // Angular selects declarations before it evaluates the bound value.
    const fixture = MockRender(AttributeComponent, {
      metadataCard: 'fixed',
    });
    expect(ngMocks.formatText(fixture)).toBe('fixed');
  });

  it('uses the original component only when all selector attributes are bound', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    }).overrideComponent(AttributeComponent, {
      set: { selector: '[metadataCard][accent]' },
    });
    const partial = MockRenderFactory(AttributeComponent, [
      'metadataCard',
    ]);
    const full = MockRenderFactory(AttributeComponent, [
      'accent',
      'metadataCard',
    ]);
    partial.configureTestBed();
    full.configureTestBed();

    expect(
      partial({ metadataCard: 'first' }).point.componentInstance
        .accent,
    ).toBe('default');
    const fixture = full({ metadataCard: 'second', accent: 'blue' });
    expect(fixture.point.componentInstance.accent).toBe('blue');
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('keeps the unbound and bound attribute factories independent', () => {
    TestBed.configureTestingModule({
      declarations: [AttributeComponent],
    });
    const unbound = MockRenderFactory(AttributeComponent, []);
    const bound = MockRenderFactory(AttributeComponent, [
      'metadataCard',
    ]);
    unbound.configureTestBed();
    bound.configureTestBed();

    // The unbound factory needs its own selector to preserve the initializer.
    const fixture = unbound();
    expect(fixture.point.componentInstance.label).toBe('initial');
    expect(ngMocks.formatText(fixture)).toBe('initial');
    expect(
      ngMocks.formatText(bound({ metadataCard: 'second' })),
    ).toBe('second');
  });

  it('renders a directive on a void element with its input binding', () => {
    TestBed.configureTestingModule({
      declarations: [InputDirective],
    });
    const native = MockRender('<input [inputValue]="inputValue">', {
      inputValue: 'bound',
    });
    expect(native.point.nativeElement.value).toBe('bound');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [InputDirective],
    });
    // Angular rejects an end tag for a void element.
    const fixture = MockRender(InputDirective, {
      inputValue: 'bound',
    });
    expect(fixture.point.nativeElement.tagName).toBe('INPUT');
    expect(fixture.point.componentInstance.inputValue).toBe('bound');
    expect(fixture.point.nativeElement.value).toBe('bound');
  });

  it('handles one click when a directive input matches its selector', () => {
    TestBed.configureTestingModule({
      declarations: [TriggerDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(TriggerDirective, {
      metadataTrigger: 'bound',
      activated: (value: string) => events.push(value),
    });

    expect(fixture.point.componentInstance.metadataTrigger).toBe(
      'bound',
    );
    ngMocks.trigger(fixture.point, 'click');
    expect(events).toEqual(['bound']);
  });

  it('installs a delayed directive factory with the active TestBed', () => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    TestBed.createComponent(ClassComponent);
    // Creating the factory must leave this already instantiated module alone.
    const render = MockRenderFactory(
      TriggerDirective,
      ['activated'],
      {
        configureTestBed: false,
      },
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [TriggerDirective],
    });
    render.configureTestBed();

    const events: string[] = [];
    const fixture = render({
      activated: (value: string) => events.push(value),
    });
    ngMocks.trigger(fixture.point, 'click');
    expect(events).toEqual(['initial']);
  });

  it('installs the generated selector again after a TestBed reset', () => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const render = MockRenderFactory(ClassComponent, ['label']);
    expect(ngMocks.formatText(render({ label: 'first' }))).toBe(
      'first',
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const fixture = render({ label: 'second' });
    expect(
      fixture.point.componentInstance instanceof ClassComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('shares the generated selector across wrappers with different bindings', () => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const unbound = MockRenderFactory(ClassComponent, []);
    const bound = MockRenderFactory(ClassComponent, ['label']);
    unbound.configureTestBed();
    bound.configureTestBed();

    expect(ngMocks.formatText(unbound())).toBe('');
    expect(ngMocks.formatText(bound({ label: 'bound' }))).toBe(
      'bound',
    );
  });

  it('keeps generated selectors separate for classes with the same name', () => {
    @Component({
      selector: '.other-card',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: 'other',
    })
    class OtherComponent {}

    // Components from different modules can have the same class name.
    Object.defineProperty(OtherComponent, 'name', {
      value: ClassComponent.name,
    });
    TestBed.configureTestingModule({
      declarations: [ClassComponent, OtherComponent],
    });
    const first = MockRenderFactory(ClassComponent, ['label']);
    const second = MockRenderFactory(OtherComponent);
    first.configureTestBed();
    second.configureTestBed();

    expect(ngMocks.formatText(first({ label: 'first' }))).toBe(
      'first',
    );
    expect(ngMocks.formatText(second())).toBe('other');
  });

  it('provides the render token on the generated element', () => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const token = new InjectionToken<string>('card');
    const fixture = MockRender(
      ClassComponent,
      { label: 'card' },
      {
        providers: [{ provide: token, useValue: 'provided' }],
      },
    );
    expect(fixture.point.providerTokens).toContain(token);
    expect(fixture.point.injector.get(token)).toBe('provided');
  });

  it('renders a component with a class selector', async () => {
    await MockBuilder(ClassComponent);
    const fixture = MockRender(ClassComponent, { label: 'card' });
    expect(
      fixture.point.componentInstance instanceof ClassComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('card');
  });

  it('renders a component with a negated selector', async () => {
    await MockBuilder(ButtonComponent);
    const fixture = MockRender(ButtonComponent, { label: 'button' });
    expect(
      fixture.point.componentInstance instanceof ButtonComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('button');
  });
});
