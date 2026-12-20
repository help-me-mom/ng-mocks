import {
  Directive,
  ElementRef,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class InputAccessor implements ControlValueAccessor {
  public edits = 0;
  public onChange: (value: string) => void = () => undefined;
  public registered?: (value: string) => void;
  public removeInput: () => void = () => undefined;
  protected readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.registered = callback;
    this.onChange = callback;
  }

  public registerOnTouched(): void {}

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: FieldDirective,
      multi: true,
    },
  ],
  selector: 'input[fieldEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'startEditing()' },
})
class FieldDirective extends InputAccessor implements OnDestroy {
  public pending = true;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public readonly startEditing = () => {
    this.removeInput();
    this.removeInput = this.renderer.listen(
      this.input,
      'input',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
    return false;
  };
  public readonly original = this.startEditing;
  public readonly observer = {
    startEditing: (label: string) => label,
    record: (_event: Event, pending: boolean) => pending,
  };

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: GuardedDirective,
      multi: true,
    },
  ],
  selector: 'input[guardedEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'enabled && startEditing()' },
})
class GuardedDirective extends InputAccessor implements OnDestroy {
  public enabled = false;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public startEditing(): void {
    this.removeInput();
    this.removeInput = this.renderer.listen(
      this.input,
      'input',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: SetterDirective,
      multi: true,
    },
  ],
  selector: 'input[setterEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'editing = true' },
})
class SetterDirective extends InputAccessor implements OnDestroy {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public set editing(active: boolean) {
    if (active) {
      this.removeInput();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => {
          this.edits += 1;
          this.onChange(this.input.value.trim());
        },
      );
    }
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

/**
 * A host expression can start editing through a setter, an arrow field or a nested call.
 * Check guards and event cancellation without wrapping a method on another receiver.
 * Replacing the control and resetting TestBed must preserve Angular's latest callback.
 */
describe('ng-mocks-change:host expression listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        FieldDirective,
        GuardedDirective,
        SetterDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses a listener installed by assigning to a host setter', () => {
    const control = new FormControl('initial');
    MockRender('<input setterEditor [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SetterDirective);
    const accessor = ngMocks.get(element, SetterDirective);
    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(1);
    expect(element.nativeElement.value).toBe(' next ');
  });

  it('uses the listener installed by an arrow field and preserves cancellation', () => {
    const control = new FormControl('initial');
    MockRender('<input fieldEditor [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // Angular cancels the event when the host expression returns false.
    const event = ngMocks.event('keydown', { cancelable: true });
    ngMocks.trigger(element, event);
    expect(event.defaultPrevented).toBe(true);
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(1);

    accessor.removeInput();
    ngMocks.change(element, ' direct ');
    expect(control.value).toBe(' direct ');
    expect(accessor.edits).toBe(1);
  });

  it('uses the host method only after the guard permits editing', () => {
    const control = new FormControl('initial');
    MockRender('<input guardedEditor [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(GuardedDirective);
    const accessor = ngMocks.get(element, GuardedDirective);

    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' direct ');
    expect(control.value).toBe(' direct ');
    expect(accessor.edits).toBe(0);

    accessor.enabled = true;
    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(control.untouched).toBe(true);
    expect(accessor.edits).toBe(1);
  });

  it('tracks a listener installed while assigning a host expression result', () => {
    TestBed.overrideDirective(FieldDirective, {
      set: { host: { '(keydown)': 'pending = startEditing()' } },
    });
    const control = new FormControl('initial');
    MockRender('<input fieldEditor [formControl]="control" />', {
      control,
    });
    const accessor = ngMocks.findInstance(FieldDirective);
    ngMocks.trigger('input', 'keydown');
    expect(accessor.pending).toBe(false);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(1);
  });

  it('tracks the accessor method in the second argument of another call', () => {
    TestBed.overrideDirective(FieldDirective, {
      set: {
        host: {
          '(keydown)': 'observer.record($event, startEditing())',
        },
      },
    });
    const control = new FormControl('initial');
    MockRender('<input fieldEditor [formControl]="control" />', {
      control,
    });
    const accessor = ngMocks.findInstance(FieldDirective);
    ngMocks.trigger('input', 'keydown');
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(1);
  });

  it('leaves the field intact when only a different receiver handles the event', () => {
    TestBed.overrideDirective(FieldDirective, {
      set: {
        host: {
          '(keydown)':
            "observer.startEditing('enabled && startEditing()')",
        },
      },
    });
    const control = new FormControl('initial');
    MockRender('<input fieldEditor [formControl]="control" />', {
      control,
    });
    const accessor = ngMocks.findInstance(FieldDirective);
    expect(accessor.startEditing).toBe(accessor.original);
    ngMocks.trigger('input', 'keydown');
    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(accessor.edits).toBe(0);
  });

  it('keeps the callback registered by Angular when the control changes', () => {
    TestBed.overrideDirective(FieldDirective, {
      set: {
        host: { '(input)': 'onChange($event.target.value.trim())' },
      },
    });
    const original = new FormControl('original');
    const fixture = MockRender(
      '<input fieldEditor [formControl]="control" />',
      { control: original },
    );
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    expect(accessor.onChange).toBe(accessor.registered);
    ngMocks.change(element, ' first ');
    expect(original.value).toBe('first');

    const replacement = new FormControl('replacement');
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();
    expect(accessor.onChange).toBe(accessor.registered);
    ngMocks.change(element, ' next ');
    expect(original.value).toBe('first');
    expect(replacement.value).toBe('next');

    // Reset must leave Angular's last registration in place.
    fixture.destroy();
    TestBed.resetTestingModule();
    expect(accessor.onChange).toBe(accessor.registered);
  });
});
