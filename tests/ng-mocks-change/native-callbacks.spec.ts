import { Component, Directive, HostListener } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class BaseAccessor implements ControlValueAccessor {
  public readonly writes: string[] = [];
  public customChange: (value: string) => void = () => undefined;
  public customTouch: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.customChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.customTouch = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[customControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CvaDirective extends BaseAccessor {}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: StandardDirective,
      multi: true,
    },
  ],
  selector: 'input[standardControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class StandardDirective implements ControlValueAccessor {
  public readonly writes: string[] = [];
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ListeningDirective,
      multi: true,
    },
  ],
  selector: 'input[listeningControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ListeningDirective extends CvaDirective {
  @HostListener('input', ['$event'])
  public onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customChange(input.value.trim());
  }
}

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: InputComponent,
      multi: true,
    },
  ],
  selector: 'input[componentControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  host: { '(blur)': 'onBlur()' },
})
class InputComponent extends BaseAccessor {
  public blurs = 0;

  public onBlur(): void {
    this.blurs += 1;
    this.customTouch();
  }
}

describe('ng-mocks-change:native callbacks', () => {
  // Angular installs the default input listeners but registers callbacks on the custom accessor.
  const template = `<input customControl [formControl]="control"
    (input)="events.push('input')" (blur)="events.push('blur')">`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('reports the unsupported callback without dispatching unrelated listeners', () => {
    const events: string[] = [];
    const control = new FormControl('initial');
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaDirective);

    expect(() => ngMocks.change(element, 'updated')).toThrow();
    expect(() => ngMocks.touch(element)).toThrow();
    expect(events).toEqual([]);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);
  });

  it('uses the selected onChange callback without a method name', () => {
    TestBed.configureTestingModule({
      declarations: [StandardDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input standardControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(StandardDirective);
    const accessor = ngMocks.get(element, StandardDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, 'updated');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(accessor.writes).toEqual(['initial', 'updated']);
  });

  it('commits a pending edit through the selected onTouched callback', () => {
    TestBed.configureTestingModule({
      declarations: [StandardDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input standardControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(StandardDirective);
    // Queue the edit directly to exercise touch independently of change.
    ngMocks.get(element, StandardDirective).onChange('pending');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch(element);

    expect(control.value).toBe('pending');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });

  it('passes the selected radio option to a named callback', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<input customControl type="radio" value="option"
      [formControl]="control" (change)="events.push('change')">`,
      { control, events },
    );
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, true, 'customChange');

    expect(element.nativeElement.checked).toBe(true);
    expect(element.nativeElement.value).toBe('option');
    expect(control.value).toBe('option');
    expect(control.dirty).toBe(true);
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'initial',
      'option',
    ]);
    expect(events).toEqual([]);
  });

  it('passes the current native radio option to a named callback', () => {
    const control = new FormControl('initial');
    MockRender(
      `<input customControl type="radio" value="option"
      [formControl]="control">`,
      { control },
    );
    const element = ngMocks.find(CvaDirective);
    // The static input on the unused built-in accessor still says "option".
    element.nativeElement.value = 'updated';

    ngMocks.change(element, true, 'customChange');

    expect(element.nativeElement.checked).toBe(true);
    expect(element.nativeElement.value).toBe('updated');
    expect(control.value).toBe('updated');
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'initial',
      'updated',
    ]);
  });

  it('uses the live radio option when a listener shares the static attribute name', () => {
    const control = new FormControl('initial');
    MockRender(
      `<input customControl type="radio" value="Option"
      (value)="observe()" [formControl]="control">`,
      { control, observe: () => undefined },
    );
    const element = ngMocks.find(CvaDirective);
    element.nativeElement.value = 'updated';

    ngMocks.change(element, true, 'customChange');

    expect(control.value).toBe('updated');
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'initial',
      'updated',
    ]);
  });

  it('preserves a bound false option alongside a value listener', () => {
    const control = new FormControl(true);
    MockRender(
      `<input customControl type="radio" [value]="false"
      (value)="observe()" [formControl]="control">`,
      { control, observe: () => undefined },
    );
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, true, 'customChange');

    expect(control.value).toBe(false);
    expect(element.nativeElement.checked).toBe(true);
  });

  it('preserves a bound undefined option alongside a value listener', () => {
    const control = new FormControl('initial');
    MockRender(
      `<input customControl type="radio" [value]="option"
      (value)="observe()" [formControl]="control">`,
      { control, observe: () => undefined, option: undefined },
    );
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, true, 'customChange');

    expect(control.value).toBeUndefined();
    expect(element.nativeElement.checked).toBe(true);
  });

  it('passes a radio value set by an attribute binding to the selected callback', () => {
    TestBed.configureTestingModule({
      declarations: [StandardDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      `<input standardControl type="radio" [attr.value]="'native'"
      [formControl]="control">`,
      { control },
    );
    const element = ngMocks.find(StandardDirective);

    ngMocks.change(element, true);

    expect(element.nativeElement.checked).toBe(true);
    expect(control.value).toBe('native');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
  });

  it('passes a bound false option to the radio callback when selected', () => {
    const control = new FormControl(true);
    MockRender(
      `<input customControl type="radio" [value]="false"
      [formControl]="control">`,
      { control },
    );
    const element = ngMocks.find(CvaDirective);
    const nativeValue = element.nativeElement.value;

    ngMocks.change(element, true, 'customChange');

    expect(element.nativeElement.checked).toBe(true);
    expect(element.nativeElement.value).toBe(nativeValue);
    expect(control.value).toBe(false);
    expect(control.dirty).toBe(true);
  });

  it('uses the DOM option when a dynamic radio has no radio directive', () => {
    const control = new FormControl('initial');
    MockRender(
      `<input customControl [type]="type" value="native"
      [formControl]="control">`,
      { control, type: 'radio' },
    );
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, true, 'customChange');

    expect(element.nativeElement.checked).toBe(true);
    expect(control.value).toBe('native');
    expect(control.dirty).toBe(true);
  });

  it('unchecks a radio without sending a selection to its callback', () => {
    const control = new FormControl('option');
    MockRender(
      `<input customControl type="radio" value="option" checked
      [formControl]="control">`,
      { control },
    );
    const element = ngMocks.find(CvaDirective);
    expect(element.nativeElement.checked).toBe(true);

    ngMocks.change(element, false, 'customChange');

    expect(element.nativeElement.checked).toBe(false);
    expect(element.nativeElement.value).toBe('option');
    expect(control.value).toBe('option');
    expect(control.pristine).toBe(true);
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'option',
    ]);
  });

  it('updates the checkbox and its named callback without dispatching change', () => {
    const control = new FormControl(false);
    const events: string[] = [];
    MockRender(
      `<input customControl type="checkbox" value="option"
      [formControl]="control" (change)="events.push('change')">`,
      { control, events },
    );
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, true, 'customChange');

    expect(element.nativeElement.checked).toBe(true);
    expect(element.nativeElement.value).toBe('option');
    expect(control.value).toBe(true);
    expect(control.dirty).toBe(true);
    expect(events).toEqual([]);
  });

  it('uses the named change callback on the selected accessor', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, 'updated', 'customChange');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(accessor.writes).toEqual(['initial', 'updated']);
    expect(events).toEqual([]);
  });

  it('uses the named touch callback without changing the model', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaDirective);

    ngMocks.touch(element, 'customTouch');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'initial',
    ]);
    expect(events).toEqual([]);
  });

  it('dispatches to an input listener added by TestBed', () => {
    TestBed.overrideDirective(CvaDirective, {
      add: {
        host: {
          '(input)': 'customChange($event.target.value.trim())',
        },
      },
    });
    const control = new FormControl('initial');
    MockRender('<input customControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, ' updated ', 'customChange');

    expect(element.nativeElement.value).toBe(' updated ');
    expect(control.value).toBe('updated');
    expect(ngMocks.get(element, CvaDirective).writes).toEqual([
      'initial',
    ]);
  });

  it('uses the callback after TestBed removes the blur listener', () => {
    TestBed.configureTestingModule({
      declarations: [InputComponent],
    }).overrideComponent(InputComponent, {
      remove: { host: { '(blur)': 'onBlur()' } },
    });
    const control = new FormControl('initial');
    MockRender('<input componentControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(InputComponent);

    ngMocks.touch(element, 'customTouch');

    expect(ngMocks.get(element, InputComponent).blurs).toBe(0);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('lets the selected component handle its own blur event', () => {
    TestBed.configureTestingModule({
      declarations: [InputComponent],
    });
    const control = new FormControl('initial');
    MockRender('<input componentControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(InputComponent);

    ngMocks.touch(element, 'customTouch');

    expect(ngMocks.get(element, InputComponent).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('lets the selected accessor handle its own input event', () => {
    TestBed.configureTestingModule({
      declarations: [ListeningDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input listeningControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ListeningDirective);
    const accessor = ngMocks.get(element, ListeningDirective);
    const values: Array<string | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );

    // Only the accessor's input handler trims the edit.
    ngMocks.change(element, ' updated ', 'customChange');
    subscription.unsubscribe();

    expect(element.nativeElement.value).toBe(' updated ');
    expect(values).toEqual(['updated']);
    expect(accessor.writes).toEqual(['initial']);
  });

  it('uses the input listener when the accessor shadows its constructor', () => {
    TestBed.configureTestingModule({
      declarations: [ListeningDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input listeningControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ListeningDirective);
    const accessor = ngMocks.get(element, ListeningDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    let reads = 0;
    Object.defineProperty(accessor, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    // The listener trims the model value and leaves the input text intact.
    ngMocks.change(element, ' updated ', 'customChange');

    expect(element.nativeElement.value).toBe(' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.writes).toEqual(['initial']);
    expect(reads).toBe(0);
  });

  it('uses the blur listener when the component shadows its constructor', () => {
    TestBed.configureTestingModule({
      declarations: [InputComponent],
    });
    const control = new FormControl('initial');
    MockRender('<input componentControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(InputComponent);
    const accessor = ngMocks.get(element, InputComponent);
    let reads = 0;
    Object.defineProperty(accessor, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    ngMocks.touch(element, 'customTouch');

    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(reads).toBe(0);
  });
});
