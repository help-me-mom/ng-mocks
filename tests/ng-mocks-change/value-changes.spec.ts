import {
  AfterViewInit,
  Directive,
  ElementRef,
  OnDestroy,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  FormsModule,
  NG_VALUE_ACCESSOR,
  NgForm,
  NgModel,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button[toggleControl]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ToggleDirective,
      multi: true,
    },
  ],
  ['standalone' as never]: false,
})
class ToggleDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public onChange: (value: boolean) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public value = false;
  private readonly button: HTMLButtonElement;
  private readonly blur = () => this.onTouched();
  private readonly click = () => {
    this.onChange(!this.value);
    // The accessor can start listening for blur after the parent writes back.
    if (this.value) {
      this.button.addEventListener('blur', this.blur);
    }
  };

  public constructor(element: ElementRef) {
    this.button = element.nativeElement;
  }

  public ngAfterViewInit(): void {
    this.button.addEventListener('click', this.click);
  }

  public ngOnDestroy(): void {
    this.button.removeEventListener('click', this.click);
    this.button.removeEventListener('blur', this.blur);
  }

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: boolean): void {
    this.value = value;
  }
}

/**
 * A parent can start listening for blur when the user changes a toggle.
 * This preview is independent of the control's own touch callback.
 */
describe('ng-mocks-change:value changes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ToggleDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('keeps a parent blur observer separate from a native click handler', () => {
    const control = new FormControl(false);
    MockRender(
      '<button type="button" toggleControl [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const changes = control.valueChanges.subscribe(() =>
      button.nativeElement.addEventListener('blur', preview),
    );

    ngMocks.click(button);
    expect(control.value).toBe(true);
    ngMocks.touch(button);
    expect(control.touched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });

  it('keeps form observers separate when NgForm registers its control asynchronously', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      '<form><button type="button" toggleControl name="toggle" [ngModel]="false"></button></form>',
    );
    await fixture.whenStable();
    const form = ngMocks.get(ngMocks.find('form'), NgForm);
    const button = ngMocks.find<HTMLButtonElement>('button');
    const model = ngMocks.get(button, NgModel);
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const changes = form.form.valueChanges.subscribe(() =>
      button.nativeElement.addEventListener('blur', preview),
    );

    ngMocks.click(button);
    expect(model.value).toBe(true);
    ngMocks.touch(button);
    expect(model.touched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });

  it('keeps an existing blur preview separate when NgForm registers its callbacks', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      '<form><button type="button" toggleControl name="toggle" [ngModel]="false"></button></form>',
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    // The parent can listen before NgForm connects the accessor.
    button.nativeElement.addEventListener('blur', preview);
    await fixture.whenStable();
    const model = ngMocks.get(button, NgModel);

    ngMocks.touch(button);
    expect(model.touched).toBe(true);
    expect(model.pristine).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
  });

  it('keeps a template ngModelChange handler separate from the accessor', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const values: boolean[] = [];
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const fixture = MockRender(
      `<button #toggle type="button" toggleControl [ngModel]="false"
        (ngModelChange)="observe(toggle, $event)"></button>`,
      {
        observe: (element: HTMLButtonElement, value: boolean) => {
          values.push(value);
          element.addEventListener('blur', preview);
        },
      },
    );
    await fixture.whenStable();
    const button = ngMocks.find<HTMLButtonElement>('button');
    const model = ngMocks.get(button, NgModel);

    ngMocks.click(button);
    expect(values).toEqual([true]);
    ngMocks.touch(button);
    expect(model.touched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
  });

  it('skips a preview registered by a group subscription set up before rendering', () => {
    const control = new FormControl(false);
    const group = new FormGroup({ toggle: control });
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const changes = group.valueChanges.subscribe(() => {
      const element = ngMocks.find<HTMLButtonElement>('button');
      element.nativeElement.addEventListener('blur', preview);
    });
    MockRender(
      '<div [formGroup]="group"><button type="button" toggleControl formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');

    ngMocks.click(button);
    expect(control.value).toBe(true);
    ngMocks.touch(button);
    expect(control.touched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });

  it('keeps status observers separate when a named control is replaced', () => {
    const original = new FormControl(false);
    const group = new FormGroup({ toggle: original });
    MockRender(
      '<div [formGroup]="group"><button type="button" toggleControl formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const replacement = new FormControl(false);
    group.setControl('toggle', replacement);
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const changes = replacement.statusChanges.subscribe(() =>
      button.nativeElement.addEventListener('blur', preview),
    );

    ngMocks.click(button);
    expect(replacement.value).toBe(true);
    ngMocks.touch(button);
    expect(replacement.touched).toBe(true);
    expect(original.untouched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });

  it('touches the replacement without firing an existing blur preview', () => {
    const original = new FormControl(false);
    const group = new FormGroup({ toggle: original });
    MockRender(
      '<div [formGroup]="group"><button type="button" toggleControl formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const replacement = new FormControl(false);
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    button.nativeElement.addEventListener('blur', preview);
    // Angular replaces the callbacks on the same accessor.
    group.setControl('toggle', replacement);

    ngMocks.touch(button);
    expect(replacement.touched).toBe(true);
    expect(original.untouched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
  });

  it('edits the replacement without firing an existing input preview', () => {
    const original = new FormControl(false);
    const group = new FormGroup({ toggle: original });
    MockRender(
      '<div [formGroup]="group"><button type="button" toggleControl formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const replacement = new FormControl(false);
    let inputs = 0;
    const preview = () => {
      inputs += 1;
    };
    button.nativeElement.addEventListener('input', preview);
    group.setControl('toggle', replacement);

    ngMocks.change(button, true);
    expect(replacement.value).toBe(true);
    expect(replacement.dirty).toBe(true);
    expect(original.value).toBe(false);
    expect(original.pristine).toBe(true);
    expect(inputs).toBe(0);
    ngMocks.trigger(button, 'input');
    expect(inputs).toBe(1);

    button.nativeElement.removeEventListener('input', preview);
  });

  it('keeps a blur listener added by the accessor after the parent writes back', () => {
    const control = new FormControl(false);
    MockRender(
      '<button type="button" toggleControl [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const changes = control.valueChanges.subscribe(value =>
      control.setValue(value, { emitEvent: false }),
    );
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    button.nativeElement.addEventListener('blur', preview);

    ngMocks.click(button);
    expect(control.value).toBe(true);
    ngMocks.touch(button);
    expect(control.touched).toBe(true);
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });
});

@Directive({
  selector: 'button[countedToggle]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CountedToggleDirective,
      multi: true,
    },
  ],
  ['standalone' as never]: false,
})
class CountedToggleDirective extends ToggleDirective {
  public touches = 0;
  public edits = 0;

  public constructor(element: ElementRef) {
    super(element);
  }

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = value => {
      this.edits += 1;
      callback(value);
    };
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
  }
}

/**
 * An accessor can wrap Angular's callbacks to update its own state.
 * Reconnecting it must leave the parent's existing listeners independent.
 */
describe('ng-mocks-change:wrapped callbacks', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CountedToggleDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('runs the new touch wrapper once without dispatching blur', () => {
    const original = new FormControl(false);
    const group = new FormGroup({ toggle: original });
    MockRender(
      '<div [formGroup]="group"><button type="button" countedToggle formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const toggle = ngMocks.get(button, CountedToggleDirective);
    const replacement = new FormControl(false);
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    button.nativeElement.addEventListener('blur', preview);
    group.setControl('toggle', replacement);

    ngMocks.touch(button);
    expect(toggle.touches).toBe(1);
    expect(toggle.edits).toBe(0);
    expect(replacement.touched).toBe(true);
    expect(original.untouched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
  });

  it('runs the new change wrapper once without dispatching input', () => {
    const original = new FormControl(false);
    const group = new FormGroup({ toggle: original });
    MockRender(
      '<div [formGroup]="group"><button type="button" countedToggle formControlName="toggle"></button></div>',
      { group },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const toggle = ngMocks.get(button, CountedToggleDirective);
    const replacement = new FormControl(false);
    let inputs = 0;
    const preview = () => {
      inputs += 1;
    };
    button.nativeElement.addEventListener('input', preview);
    group.setControl('toggle', replacement);

    ngMocks.change(button, true);
    expect(toggle.edits).toBe(1);
    expect(toggle.touches).toBe(0);
    expect(replacement.value).toBe(true);
    expect(original.pristine).toBe(true);
    expect(inputs).toBe(0);
    ngMocks.trigger(button, 'input');
    expect(inputs).toBe(1);

    button.nativeElement.removeEventListener('input', preview);
  });
});

@Directive({
  selector: 'button[fieldToggle]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: FieldToggleDirective,
      multi: true,
    },
  ],
  ['standalone' as never]: false,
})
class FieldToggleDirective extends ToggleDirective {
  public constructor(element: ElementRef) {
    super(element);
    // Keep both callbacks on the instance. Angular 5's TypeScript compiler
    // disallows redeclaring an inherited method as a class field.
    this.registerOnChange = callback => {
      this.onChange = callback;
    };
    this.registerOnTouched = callback => {
      this.onTouched = callback;
    };
  }
}

describe('ng-mocks-change:registration fields', () => {
  it('keeps a blur preview separate when NgForm registers through arrow fields', async () => {
    TestBed.configureTestingModule({
      declarations: [FieldToggleDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      '<form><button type="button" fieldToggle name="toggle" [ngModel]="false"></button></form>',
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    // Both registration functions belong to the instance during deferred setup.
    button.nativeElement.addEventListener('blur', preview);
    await fixture.whenStable();
    const model = ngMocks.get(button, NgModel);

    ngMocks.touch(button);
    expect(model.touched).toBe(true);
    expect(model.pristine).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
  });
});
