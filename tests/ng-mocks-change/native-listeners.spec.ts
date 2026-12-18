import { Directive, ElementRef, OnInit } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormsModule,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class NativeAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  protected readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: RegisteredDirective,
      multi: true,
    },
  ],
  selector: 'input[registered]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RegisteredDirective extends NativeAccessor {
  public blurs = 0;
  public readonly blur = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    const target: EventTarget = this.input;
    target.addEventListener(
      'input',
      () => this.onChange(this.input.value.trim()),
      { once: true },
    );
  }

  public registerOnTouched(callback: () => void): void {
    super.registerOnTouched(callback);
    const target: EventTarget = this.input;
    target.addEventListener('blur', this.blur, { capture: true });
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: WriterDirective,
      multi: true,
    },
  ],
  selector: 'input[nativeWriter]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class WriterDirective extends NativeAccessor {
  public blurs = 0;
  private readonly change = () =>
    this.onChange(this.input.value.trim());
  private readonly blur = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public writeValue(value: string): void {
    super.writeValue(value);
    this.input.addEventListener('input', this.change);
  }

  public setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    this.input.addEventListener('blur', this.blur);
  }
}

describe('ng-mocks-change:native listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [RegisteredDirective, WriterDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses a live input listener installed during a one-time change event', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: RepeatedDirective,
          multi: true,
        },
      ],
      selector: 'input[repeatEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class RepeatedDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        target.addEventListener(
          'change',
          () => {
            callback(this.input.value.trim());
            target.addEventListener(
              'input',
              () => callback(this.input.value.toUpperCase()),
              { once: true },
            );
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [RepeatedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input repeatEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RepeatedDirective);
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    ngMocks.change(element, 'second');
    expect(control.value).toBe('SECOND');
    // Both listeners have expired. The callback receives the original value.
    ngMocks.change(element, ' third ');
    expect(control.value).toBe(' third ');
  });

  it('tracks two recurring one-time registrations on the same accessor', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: RecurringDirective,
          multi: true,
        },
      ],
      selector: 'input[recurring]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class RecurringDirective extends NativeAccessor {
      public edits = 0;
      public validations = 0;

      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        const edit = () => {
          this.edits += 1;
          callback(this.input.value.trim());
          target.addEventListener('input', () => edit(), {
            once: true,
          });
        };
        const validate = () => {
          this.validations += 1;
          target.addEventListener('input', () => validate(), {
            once: true,
          });
        };
        target.addEventListener('input', edit, { once: true });
        target.addEventListener('input', validate, { once: true });
      }
    }

    TestBed.configureTestingModule({
      declarations: [RecurringDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input recurring [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RecurringDirective);
    const accessor = ngMocks.get(element, RecurringDirective);
    // Both listeners share one owner. Duplicating that owner doubles the list on each edit.
    for (let index = 0; index < 20; index += 1) {
      ngMocks.change(element, ' ' + index + ' ');
    }
    expect(accessor.edits).toBe(20);
    expect(accessor.validations).toBe(20);
    expect(control.value).toBe('19');
  });

  it('uses the input listener installed by a one-time focus handler during initialization', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: MaskDirective,
          multi: true,
        },
      ],
      selector: 'input[mask]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class MaskDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        target.addEventListener(
          'focus',
          () => {
            target.addEventListener('input', () =>
              this.onChange(this.input.value.trim()),
            );
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({ declarations: [MaskDirective] });
    const control = new FormControl('initial');
    MockRender('<input mask [formControl]="control" />', { control });
    const element = ngMocks.find(MaskDirective);
    ngMocks.trigger(element, 'focus');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('keeps listening when a one-time handler dispatches another input before registering its replacement', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: NestedDirective,
          multi: true,
        },
      ],
      selector: 'input[nestedEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class NestedDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        let first = true;
        target.addEventListener(
          'input',
          () => {
            // Some Zone.js versions remove the listener only after the callback returns.
            if (first) {
              first = false;
              this.onChange(this.input.value.trim());
              target.dispatchEvent(new Event('input'));
              target.addEventListener('input', () =>
                this.onChange(this.input.value.toUpperCase()),
              );
            }
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [NestedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input nestedEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(NestedDirective);
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    ngMocks.change(element, 'second');
    expect(control.value).toBe('SECOND');
  });

  it('restores listener registration when the event stops at the one-time callback', async () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: StoppingDirective,
          multi: true,
        },
      ],
      selector: 'input[stopEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class StoppingDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        target.addEventListener(
          'input',
          event => {
            event.stopImmediatePropagation();
            this.onChange(this.input.value.trim());
            // A payload can shadow the native currentTarget after the nested event has finished.
            ngMocks.trigger(this.input, 'change', {
              currentTarget: this.input,
            });
            const other = document.createElement('input');
            this.input.addEventListener.call(other, 'input', () =>
              this.onChange('unexpected'),
            );
          },
          { once: true },
        );
        target.addEventListener(
          'change',
          event => event.stopImmediatePropagation(),
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [StoppingDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input stopEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(StoppingDirective);
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    // A listener registered after dispatch belongs to the test.
    const input: HTMLInputElement = element.nativeElement;
    let edits = 0;
    input.addEventListener('input', () => {
      edits += 1;
    });
    await Promise.resolve();
    expect(input.addEventListener).toBe(
      HTMLInputElement.prototype.addEventListener,
    );
    ngMocks.change(element, ' second ');
    expect(control.value).toBe(' second ');
    expect(edits).toBe(0);
  });

  it('respects removal through a DOM method saved before listener registration', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: RemovedDirective,
          multi: true,
        },
      ],
      selector: 'input[removedEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class RemovedDirective extends NativeAccessor {
      public calls = 0;
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        const remove = target.removeEventListener.bind(target);
        const edit = () => {
          this.calls += 1;
          this.onChange('unexpected');
        };
        target.addEventListener('input', edit, { once: true });
        remove('input', edit);
      }
    }

    TestBed.configureTestingModule({
      declarations: [RemovedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input removedEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RemovedDirective);
    ngMocks.trigger(element, 'input');
    expect(ngMocks.get(element, RemovedDirective).calls).toBe(0);
    expect(control.pristine).toBe(true);
    ngMocks.change(element, 'next');
    expect(control.value).toBe('next');
  });

  it('accepts a listener registered again after removal through a saved DOM method', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: RepeatedDirective,
          multi: true,
        },
      ],
      selector: 'input[repeatEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class RepeatedDirective extends NativeAccessor {
      public calls = 0;
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        const remove = target.removeEventListener.bind(target);
        const edit = () => {
          this.calls += 1;
          this.onChange(this.input.value.trim());
        };
        target.addEventListener('input', edit, { once: true });
        remove('input', edit);
        target.addEventListener('input', edit);
      }
    }

    TestBed.configureTestingModule({
      declarations: [RepeatedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input repeatEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RepeatedDirective);
    ngMocks.change(element, ' first ');
    expect(ngMocks.get(element, RepeatedDirective).calls).toBe(1);
    expect(control.value).toBe('first');
    ngMocks.change(element, ' second ');
    expect(ngMocks.get(element, RepeatedDirective).calls).toBe(2);
    expect(control.value).toBe('second');
  });

  it('leaves pending and persistent listeners in registration order after TestBed resets', () => {
    const calls: string[] = [];
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: OrderedDirective,
          multi: true,
        },
      ],
      selector: 'input[orderedEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class OrderedDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
        const target: EventTarget = this.input;
        target.addEventListener('input', () => calls.push('once'), {
          once: true,
        });
        target.addEventListener('input', () =>
          calls.push('persistent'),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [OrderedDirective],
    });
    MockRender('<input orderedEdit [formControl]="control" />', {
      control: new FormControl('initial'),
    });
    const input: HTMLInputElement =
      ngMocks.find(OrderedDirective).nativeElement;
    TestBed.resetTestingModule();
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'input');
    expect(calls).toEqual(['once', 'persistent', 'persistent']);
  });

  it('registers a one-time blur callback shared by both methods only once', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: SharedDirective,
          multi: true,
        },
      ],
      selector: 'input[sharedBlur]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class SharedDirective extends NativeAccessor {
      public calls = 0;
      public readonly blur = () => {
        this.calls += 1;
        this.onChange(this.input.value.trim());
        this.onTouched();
      };
      public constructor(element: ElementRef) {
        super(element);
      }
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        target.addEventListener('blur', this.blur, { once: true });
      }
      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
        const target: EventTarget = this.input;
        target.addEventListener('blur', this.blur, { once: true });
      }
    }

    TestBed.configureTestingModule({
      declarations: [SharedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input sharedBlur [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SharedDirective);
    element.nativeElement.value = ' next ';
    ngMocks.trigger(element, 'blur');
    expect(ngMocks.get(element, SharedDirective).calls).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('next');
  });

  it('starts listening for edits on the first focus registered by registerOnChange', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: DeferredDirective,
          multi: true,
        },
      ],
      selector: 'input[deferredEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class DeferredDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        target.addEventListener(
          'focus',
          () => {
            target.addEventListener('input', () =>
              callback(this.input.value.trim()),
            );
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input deferredEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(DeferredDirective);
    ngMocks.trigger(element, 'focus');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('keeps a replacement installed by registerOnChange out of touch handling', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: CommitDirective,
          multi: true,
        },
      ],
      selector: 'input[commit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class CommitDirective extends NativeAccessor {
      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        target.addEventListener(
          'input',
          () => {
            target.addEventListener('blur', () =>
              callback(this.input.value.trim()),
            );
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [CommitDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input commit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CommitDirective);
    element.nativeElement.value = ' pending ';
    ngMocks.trigger(element, 'input');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');

    // The accessor still commits the edit on an actual blur event.
    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('uses the focus handler installed during the first blur', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: TouchDirective,
          multi: true,
        },
      ],
      selector: 'input[repeatTouch]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class TouchDirective extends NativeAccessor {
      public focuses = 0;

      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
        const target: EventTarget = this.input;
        target.addEventListener(
          'blur',
          () => {
            callback();
            target.addEventListener('focus', () => {
              this.focuses += 1;
              callback();
            });
          },
          { once: true },
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [TouchDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input repeatTouch [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(TouchDirective);
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    control.markAsUntouched();
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, TouchDirective).focuses).toBe(1);
  });

  describe('checkbox activation', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: CheckboxDirective,
          multi: true,
        },
      ],
      selector: 'input[customCheckbox]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class CheckboxDirective extends NativeAccessor {
      public calls = 0;
      public stop = false;
      public readonly listener = {
        handleEvent: (event: Event) => {
          if (this.stop) {
            event.stopImmediatePropagation();
          }
          this.calls += 1;
          this.change();
          this.input.addEventListener('change', this.change);
        },
      };
      private readonly change = () =>
        this.onChange(this.input.checked ? 'yes' : 'no');

      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const target: EventTarget = this.input;
        target.addEventListener('change', this.listener, {
          once: true,
        });
      }
    }

    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [CheckboxDirective],
      });
    });

    it('uses the change handler installed when a click toggles a checkbox', () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      ngMocks.click(element);
      expect(control.value).toBe('yes');
      ngMocks.change(element, false);
      expect(control.value).toBe('no');
    });

    it('cleans up a stopped change event dispatched by checkbox activation', () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      const input: HTMLInputElement = element.nativeElement;
      ngMocks.get(element, CheckboxDirective).stop = true;
      ngMocks.click(element);
      expect(input.addEventListener).toBe(
        HTMLInputElement.prototype.addEventListener,
      );
      expect(control.value).toBe('yes');
      ngMocks.change(element, false);
      expect(control.value).toBe('no');
    });

    it('restores registration after a native checkbox click stops the change event', async () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      const input: HTMLInputElement = element.nativeElement;
      ngMocks.get(element, CheckboxDirective).stop = true;
      input.click();
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(input.addEventListener).toBe(
        HTMLInputElement.prototype.addEventListener,
      );
      expect(control.value).toBe('yes');
      ngMocks.change(element, false);
      expect(control.value).toBe('no');
    });

    it('uses the addEventListener method installed on the element for a replacement', () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      const target: EventTarget = element.nativeElement;
      const original = target.addEventListener;
      const registrations: string[] = [];
      // The application intercepts registrations after the first listener is in place.
      const add: EventTarget['addEventListener'] = function (
        this: EventTarget,
        name,
        listener,
        options,
      ) {
        registrations.push(name);
        original.call(this, name, listener, options);
      };
      target.addEventListener = add;

      ngMocks.click(element);
      expect(registrations).toEqual(['change']);
      expect(target.addEventListener).toBe(add);
      expect(control.value).toBe('yes');

      ngMocks.change(element, false);
      expect(control.value).toBe('no');
    });

    it('matches duplicate registrations and removal by the original listener', () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      const input: HTMLInputElement = element.nativeElement;
      const accessor = ngMocks.get(element, CheckboxDirective);
      input.addEventListener('change', accessor.listener);
      input.removeEventListener('change', accessor.listener);
      input.click();
      expect(accessor.calls).toBe(0);
      expect(control.value).toBe('no');
      expect(input.addEventListener).toBe(
        HTMLInputElement.prototype.addEventListener,
      );
    });

    it('uses the replacement after a native checkbox click', () => {
      const control = new FormControl('no');
      MockRender(
        '<input type="checkbox" customCheckbox [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(CheckboxDirective);
      element.nativeElement.click();
      expect(control.value).toBe('yes');
      ngMocks.change(element, false);
      expect(control.value).toBe('no');
    });

    it('follows a label click to the checkbox that installs the next change handler', () => {
      const control = new FormControl('no');
      MockRender(
        '<label>Choose<input type="checkbox" customCheckbox [formControl]="control" /></label>',
        { control },
      );
      ngMocks.click('label');
      expect(control.value).toBe('yes');
      ngMocks.change('input', false);
      expect(control.value).toBe('no');
    });
  });

  it('ignores a destroyed form when the next form shares its accessor prototype', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const template =
      '<form><input registered [name]="inputName" ngModel /></form>';
    const fixture = MockRender(template, { inputName: 'first' });
    const first: HTMLInputElement = ngMocks.find(
      RegisteredDirective,
    ).nativeElement;
    // Both queued registrations must expire, even when the new form uses the same prototype.
    fixture.componentInstance.inputName = 'second';
    fixture.detectChanges();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [RegisteredDirective],
      imports: [FormsModule],
    });
    MockRender(template, { inputName: 'current' });
    await Promise.resolve();

    expect(first.removeEventListener).toBe(
      HTMLInputElement.prototype.removeEventListener,
    );
    const second = ngMocks.find(RegisteredDirective);
    ngMocks.change(second, ' current ');
    expect(ngMocks.get(second, NgControl).value).toBe('current');
  });

  it('restores pending registrations when TestBed resets before NgForm adds the control', async () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: DeferredDirective,
          multi: true,
        },
      ],
      selector: 'input[deferredNative]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class DeferredDirective extends NativeAccessor {
      public readonly touch: PropertyDescriptor | undefined;

      public constructor(element: ElementRef) {
        super(element);
        this.registerOnTouched = callback => {
          this.input.addEventListener('blur', callback);
        };
        this.touch = Object.getOwnPropertyDescriptor(
          this,
          'registerOnTouched',
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
      imports: [FormsModule],
    });
    const change = Object.getOwnPropertyDescriptor(
      NativeAccessor.prototype,
      'registerOnChange',
    );
    MockRender(
      '<form><input deferredNative name="field" ngModel /></form>',
    );
    const element = ngMocks.find(DeferredDirective);
    const accessor = ngMocks.get(element, DeferredDirective);
    const input: HTMLInputElement = element.nativeElement;

    // Reset must restore both the prototype method and the own field immediately.
    TestBed.resetTestingModule();
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnChange'),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(
        NativeAccessor.prototype,
        'registerOnChange',
      ),
    ).toEqual(change);
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnTouched'),
    ).toEqual(accessor.touch);

    // The queued registration must not install a new observer on the destroyed input.
    await Promise.resolve();
    expect(input.removeEventListener).toBe(
      HTMLInputElement.prototype.removeEventListener,
    );
  });

  it('uses the callback after the native input listener expires', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, RegisteredDirective),
    );

    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    ngMocks.change(element, ' second ');
    expect(control.value).toBe(' second ');
  });

  it('forgets only a matching native listener after removal', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const input: HTMLInputElement = element.nativeElement;
    input.removeEventListener('blur', accessor.blur, false);
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);

    control.markAsUntouched();
    const target: EventTarget = input;
    target.removeEventListener('blur', accessor.blur, {
      capture: true,
    });
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    // Let the remaining one-time input listener expire.
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(input.removeEventListener).toBe(
      HTMLInputElement.prototype.removeEventListener,
    );
  });

  it('keeps listener removal local to the element that received the call', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const input: HTMLInputElement = element.nativeElement;
    const other = document.createElement('input');
    input.removeEventListener.call(
      other,
      'blur',
      accessor.blur,
      true,
    );
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);

    // Reset must leave a replacement installed by the application intact.
    const replacement = input.removeEventListener.bind(input);
    input.removeEventListener = replacement;
    TestBed.resetTestingModule();
    expect(input.removeEventListener).toBe(replacement);
  });

  it('uses native listeners installed by writeValue and setDisabledState', () => {
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender('<input nativeWriter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    const accessor = ngMocks.get(element, WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    control.enable();

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    // The edit dispatches blur after the input event.
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
  });

  it('uses native listeners installed in the constructor and ngOnInit', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: SetupDirective,
          multi: true,
        },
      ],
      selector: 'input[nativeSetup]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class SetupDirective extends NativeAccessor implements OnInit {
      public blurs = 0;

      public constructor(element: ElementRef) {
        super(element);
        this.input.addEventListener('keydown', () => undefined);
        this.input.addEventListener('input', () =>
          this.onChange(this.input.value.trim()),
        );
      }

      public ngOnInit(): void {
        this.input.addEventListener('blur', () => {
          this.blurs += 1;
          this.onTouched();
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [SetupDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input nativeSetup [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SetupDirective);
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(ngMocks.get(element, SetupDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);

    control.markAsUntouched();
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, SetupDirective).blurs).toBe(2);
  });
});

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: PropertyDirective,
      multi: true,
    },
  ],
  selector: 'input[propertyControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PropertyDirective extends NativeAccessor {
  public blurs = 0;

  public constructor(element: ElementRef) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    Reflect.set(this.input, 'oninput', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    super.registerOnTouched(callback);
    Reflect.set(this.input, 'onblur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }
}

describe('ng-mocks-change:native event properties', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PropertyDirective, RegisteredDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('observes an input handler assigned after registration', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const input: HTMLInputElement = element.nativeElement;
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    Reflect.set(input, 'oninput', () =>
      accessor.onChange(input.value.toUpperCase()),
    );
    ngMocks.change(element, 'second');
    expect(control.value).toBe('SECOND');
  });

  it('uses the live oninput handler unless a callback is named', () => {
    const control = new FormControl('initial');
    MockRender('<input propertyControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PropertyDirective);
    const accessor = ngMocks.get(element, PropertyDirective);
    const input: HTMLInputElement = element.nativeElement;
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // Only the input handler trims the edit and leaves the text unchanged.
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    expect(input.value).toBe(' first ');
    expect(accessor.blurs).toBe(1);

    ngMocks.change(element, ' direct ', 'onChange');
    expect(control.value).toBe(' direct ');
    expect(accessor.blurs).toBe(1);

    Reflect.set(input, 'oninput', null);
    ngMocks.change(element, ' next ');
    expect(control.value).toBe(' next ');
    expect(accessor.blurs).toBe(1);
  });

  it('uses the live onblur handler unless a callback is named', () => {
    const control = new FormControl('initial');
    MockRender('<input propertyControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PropertyDirective);
    const accessor = ngMocks.get(element, PropertyDirective);
    const input: HTMLInputElement = element.nativeElement;

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);

    control.markAsUntouched();
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);

    control.markAsUntouched();
    Reflect.set(input, 'onblur', null);
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.blurs).toBe(1);
  });
});
