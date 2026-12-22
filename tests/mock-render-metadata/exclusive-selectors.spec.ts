import { Component, Directive, Input, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button[primary]',
  ['standalone' as never]: false,
  template: 'Primary',
})
class PrimaryButton {}

@Component({
  selector: 'button:not([primary])',
  ['standalone' as never]: false,
  template: 'Default',
})
class DefaultButton {}

@Component({
  selector: 'button[primary]',
  ['standalone' as never]: false,
  template: '{{ primary }}',
})
class PrimaryInputButton {
  @Input() public primary = 'default';
}

@Component({
  selector: 'button[primary],.primary',
  ['standalone' as never]: false,
  template: '{{ primary }}',
})
class PrimaryChoice {
  @Input() public primary = 'default';
}

@Component({
  selector: 'button:not([primary]):not(.primary)',
  ['standalone' as never]: false,
  template: 'Other',
})
class OtherChoice {}

@Component({
  selector: 'button[primary],.primary[label]',
  ['standalone' as never]: false,
  template: '{{ primary }} {{ label }}',
})
class LabeledChoice {
  @Input() public primary = 'default';
  @Input() public label = '';
}

@Component({
  selector: 'button[primary],.primary:not([disabled])',
  ['standalone' as never]: false,
  template: '{{ primary }}',
})
class EnabledChoice {
  @Input() public primary = 'default';
}

@Component({
  selector: 'button[primary],.primary:not(button)',
  ['standalone' as never]: false,
  template: '{{ primary }}',
})
class NonButtonChoice {
  @Input() public primary = 'default';
}

@Directive({
  selector: 'input[type="radio"][customRadio],.customRadio',
  ['standalone' as never]: false,
})
class RadioChoice {
  @Input() public customRadio = 'default';
}

@Component({
  selector: 'app-primary-button, button[primary]',
  ['standalone' as never]: false,
  template: '{{ primary }} {{ label }}',
})
class PrimaryAction {
  @Input() public primary = 'default';
  @Input() public label = '';
}

@Component({
  selector: 'app-action[label], button[primary]',
  ['standalone' as never]: false,
  template: '{{ primary }} {{ label }}',
})
class LabeledAction {
  @Input() public primary = 'default';
  @Input() public label = '';
}

@Component({
  selector: 'app-action.primary, button[primary]',
  ['standalone' as never]: false,
  template: '{{ primary }} {{ label }}',
})
class PrimaryLabel {
  @Input() public primary = 'default';
  @Input() public label = '';
}

@Component({
  selector: 'button[variant="primary"]',
  ['standalone' as never]: false,
  template: 'Primary',
})
class VariantButton {}

@Component({
  selector: 'button[variant="primary"]',
  ['standalone' as never]: false,
  template: '{{ variant }}',
})
class VariantInputButton {
  @Input() public variant = 'initial';
}

@Component({
  selector: 'button:not([variant="primary"])',
  ['standalone' as never]: false,
  template: 'Default',
})
class OtherVariantButton {}

@Component({
  selector: '[variant]:not([variant="primary"])',
  ['standalone' as never]: false,
  template: 'Other variant',
})
class OtherVariant {}

@Component({
  selector: '[variant="primary"]',
  ['standalone' as never]: false,
  template: '{{ variant }}',
})
class PrimaryVariant {
  @Input() public variant = 'initial';
}

@Component({
  selector: '[variant="primary"], [variant="secondary"]',
  ['standalone' as never]: false,
  template: '',
})
class VariantActions {
  public readonly updates: string[] = [];

  @Input()
  public set variant(value: string) {
    this.updates.push(value);
  }
}

@NgModule({
  declarations: [OtherVariantButton],
  exports: [OtherVariantButton],
})
class DefaultButtonsModule {}

@Component({
  selector: 'button.primary',
  ['standalone' as never]: false,
  template: 'Primary',
})
class ClassButton {}

@Component({
  selector: 'button:not(.primary)',
  ['standalone' as never]: false,
  template: 'Default',
})
class OtherClassButton {}

@Component({
  selector: 'button.primary[variant="primary"]',
  ['standalone' as never]: false,
  template: '{{ variant }} {{ classes }}',
})
class InputButton {
  @Input() public variant = 'initial';
  @Input('class') public classes = 'default';
}

@Component({
  selector: 'button.primary[variant]',
  ['standalone' as never]: false,
  template: '{{ variant }}',
})
class PrimaryVariantButton {
  @Input() public variant = 'initial';
}

/**
 * Two components can share a native host and use a marker to select exactly one.
 * A generated wrapper must not match the other component by dropping that marker.
 */
describe('mock-render-metadata:exclusive selectors', () => {
  it('selects the native component without assigning an empty input binding', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryInputButton, DefaultButton],
    });
    const fixture = MockRender('<button [primary]=""></button>');
    expect(
      ngMocks.get(ngMocks.find(fixture, 'button'), PrimaryInputButton)
        .primary,
    ).toBe('default');
    expect(ngMocks.formatText(fixture)).toBe('default');
  });

  it('preserves the default when only the omitted input distinguishes the two buttons', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryInputButton, DefaultButton],
    });
    const fixture = MockRender(PrimaryInputButton, {});
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(fixture.point.componentInstance.primary).toBe('default');
    expect(ngMocks.formatText(fixture)).toBe('default');
  });

  it('renders the marked button', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryButton, DefaultButton],
    });
    const fixture = MockRender(PrimaryButton);
    expect(ngMocks.formatText(fixture)).toBe('Primary');
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
  });

  it('uses the class alternative on a native button without setting an omitted input', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryChoice, OtherChoice],
    });
    const fixture = MockRender(PrimaryChoice, {});
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('default');
  });

  it('keeps the input binding when a class alternative is available', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryChoice, OtherChoice],
    });
    const render = MockRenderFactory(PrimaryChoice, ['primary']);
    const fixture = render({ primary: 'selected' });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(ngMocks.formatText(fixture)).toBe('selected');
  });

  it('uses a bound label to satisfy the class alternative', () => {
    TestBed.configureTestingModule({
      declarations: [LabeledChoice, OtherChoice],
    });
    const fixture = MockRender(LabeledChoice, { label: 'Save' });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('default Save');
  });

  it('uses the class alternative when the button is enabled', () => {
    TestBed.configureTestingModule({
      declarations: [EnabledChoice, OtherChoice],
    });
    const fixture = MockRender(EnabledChoice, {});
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('default');
  });

  it('skips the class alternative when it excludes the native tag', () => {
    TestBed.configureTestingModule({
      declarations: [NonButtonChoice],
    });
    const fixture = MockRender(NonButtonChoice, {});
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('default');
  });

  it('keeps the native radio type when selecting the class alternative', () => {
    TestBed.configureTestingModule({ declarations: [RadioChoice] });
    const point = MockRender(RadioChoice, {}).point;
    expect(point.nativeElement.type).toBe('radio');
    expect(
      point.nativeElement.classList.contains('customRadio'),
    ).toBe(true);
    expect(ngMocks.get(point, RadioChoice).customRadio).toBe(
      'default',
    );
  });

  it('uses the custom tag when the alternative would initialize an omitted input', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryAction, DefaultButton],
    });
    const fixture = MockRender(PrimaryAction, { label: 'Save' });
    expect(ngMocks.formatText(fixture)).toBe('default Save');
    expect(fixture.point.nativeElement.tagName).toBe(
      'APP-PRIMARY-BUTTON',
    );
    fixture.componentInstance.label = 'Update';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('default Update');
  });

  it('uses the custom tag when its required label is bound', () => {
    TestBed.configureTestingModule({
      declarations: [LabeledAction, DefaultButton],
    });
    const fixture = MockRender(LabeledAction, { label: 'Save' });
    expect(ngMocks.formatText(fixture)).toBe('default Save');
    expect(fixture.point.nativeElement.tagName).toBe('APP-ACTION');
  });

  it('keeps the class on a custom host when the native alternative would set an input', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryLabel, DefaultButton],
    });
    const fixture = MockRender(PrimaryLabel, { label: 'Save' });
    expect(ngMocks.formatText(fixture)).toBe('default Save');
    expect(fixture.point.nativeElement.tagName).toBe('APP-ACTION');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(true);
  });

  it('renders the complementary button without the marker', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryButton, DefaultButton],
    });
    const render = MockRenderFactory(DefaultButton);
    const fixture = render();
    expect(ngMocks.formatText(fixture)).toBe('Default');
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
  });

  it('selects the button with the required attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [VariantButton, OtherVariantButton],
    });
    const fixture = MockRender(VariantButton);

    expect(ngMocks.formatText(fixture)).toBe('Primary');
    expect(fixture.point.nativeElement.getAttribute('variant')).toBe(
      'primary',
    );
  });

  it('selects the button with the required class', () => {
    TestBed.configureTestingModule({
      declarations: [ClassButton, OtherClassButton],
    });
    const fixture = MockRenderFactory(ClassButton)();

    expect(ngMocks.formatText(fixture)).toBe('Primary');
    expect(
      fixture.point.nativeElement.classList.contains('primary'),
    ).toBe(true);
  });

  it('preserves omitted inputs that share a selector name', () => {
    TestBed.configureTestingModule({ declarations: [InputButton] });
    // A literal class or variant would overwrite the corresponding input.
    const fixture = MockRender(InputButton, {});
    expect(ngMocks.formatText(fixture)).toBe('initial default');
  });

  it('avoids the complementary component without initializing the variant', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton, OtherVariantButton],
    });
    const fixture = MockRender(VariantInputButton, {});
    expect(ngMocks.formatText(fixture)).toBe('initial');
    expect(
      ngMocks.findInstances(fixture, OtherVariantButton),
    ).toEqual([]);
  });

  it('binds the variant without selecting the complementary component', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton, OtherVariantButton],
    });
    const render = MockRenderFactory(VariantInputButton, ['variant']);
    const fixture = render({ variant: 'primary' });
    expect(ngMocks.formatText(fixture)).toBe('primary');
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('secondary');
  });

  it('reveals the supplied variant by its public name on a native button', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton],
    });
    const fixture = MockRender(VariantInputButton, {
      variant: 'primary',
    });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      ngMocks.reveal(fixture, ['variant', 'primary']).nativeNode,
    ).toBe(fixture.point.nativeElement);
  });

  it('keeps a bound input separate from an attribute component on any host', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton, OtherVariant],
    });
    const fixture = MockRender(VariantInputButton, {
      variant: 'primary',
    });
    expect(ngMocks.formatText(fixture)).toBe('primary');
    expect(ngMocks.input(fixture.point, 'variant')).toBe('primary');
    expect(
      ngMocks.reveal(fixture, ['variant', 'primary']).nativeNode,
    ).toBe(fixture.point.nativeElement);
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('secondary');
  });

  it('binds a literal selector input when neither component requires a tag', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryVariant, OtherVariant],
    });
    const fixture = MockRender(PrimaryVariant, {
      variant: 'primary',
    });
    expect(ngMocks.formatText(fixture)).toBe('primary');
    expect(ngMocks.findInstances(fixture, OtherVariant)).toEqual([]);
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('secondary');
  });

  it('checks a literal input before a second attribute selector', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryVariant, OtherVariant],
    });
    TestBed.overrideComponent(PrimaryVariant, {
      set: { selector: '[variant="primary"], [appPrimary]' },
    });
    const fixture = MockRender(PrimaryVariant, {
      variant: 'primary',
    });
    expect(ngMocks.formatText(fixture)).toBe('primary');
    expect(ngMocks.findInstances(fixture, OtherVariant)).toEqual([]);
  });

  it('writes a shared selector input once per change', () => {
    TestBed.configureTestingModule({
      declarations: [VariantActions, OtherVariant],
    });
    TestBed.overrideComponent(OtherVariant, {
      set: {
        selector:
          '[variant]:not([variant="primary"]):not([variant="secondary"])',
      },
    });
    const fixture = MockRender(VariantActions, {
      variant: 'primary',
    });
    expect(fixture.point.componentInstance.updates).toEqual([
      'primary',
    ]);
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(fixture.point.componentInstance.updates).toEqual([
      'primary',
      'secondary',
    ]);
  });

  it('shares an attribute component across factories that bind different inputs', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton, OtherVariant],
    });
    const unbound = MockRenderFactory(VariantInputButton, []);
    const bound = MockRenderFactory(VariantInputButton, ['variant']);
    unbound.configureTestBed();
    bound.configureTestBed();

    expect(ngMocks.formatText(unbound({}))).toBe('initial');
    expect(ngMocks.formatText(bound({ variant: 'primary' }))).toBe(
      'primary',
    );
  });

  it('rechecks exported components when a factory is reused after reset', () => {
    TestBed.configureTestingModule({
      declarations: [VariantInputButton],
    });
    const render = MockRenderFactory(VariantInputButton, []);
    const first = render({});
    expect(first.point.nativeElement.tagName).toBe('BUTTON');
    expect(ngMocks.formatText(first)).toBe('initial');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [VariantInputButton],
      imports: [DefaultButtonsModule],
    });
    const second = render({});
    expect(ngMocks.formatText(second)).toBe('initial');
    expect(ngMocks.findInstances(second, OtherVariantButton)).toEqual(
      [],
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [VariantInputButton],
    });
    expect(render({}).point.nativeElement.tagName).toBe('BUTTON');
  });

  it('does not set an omitted class input to exclude a different button', () => {
    TestBed.configureTestingModule({
      declarations: [InputButton, OtherClassButton],
    });
    const fixture = MockRender(InputButton, {});
    expect(ngMocks.formatText(fixture)).toBe('initial default');
    expect(ngMocks.findInstances(fixture, OtherClassButton)).toEqual(
      [],
    );
  });

  it('distinguishes the native selector requirements from omitted inputs', () => {
    TestBed.configureTestingModule({
      declarations: [InputButton, OtherClassButton],
    });
    const fixture = MockRender(
      '<button class="primary" variant="primary"></button>',
    );
    expect(ngMocks.formatText(fixture)).toBe('primary primary');
  });

  it('selects by the class without initializing an omitted variant', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryVariantButton, OtherClassButton],
    });
    const fixture = MockRender(PrimaryVariantButton, {});
    expect(ngMocks.formatText(fixture)).toBe('initial');
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
  });
});
