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
});
