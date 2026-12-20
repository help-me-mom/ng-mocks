import { Directive, ElementRef, Renderer2 } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class FocusAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public removeInput: () => void = () => undefined;
  public focuses = 0;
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
      useExisting: RendererDirective,
      multi: true,
    },
  ],
  selector: 'input[focusEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RendererDirective extends FocusAccessor {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.renderer.listen(this.input, 'focus', () => {
      this.focuses += 1;
      this.removeInput();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => callback(this.input.value.trim()),
      );
    });
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: KeyboardDirective,
      multi: true,
    },
  ],
  selector: 'input[keyboardEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class KeyboardDirective extends FocusAccessor {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.renderer.listen(this.input, 'keydown', () => {
      this.removeInput();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => callback(this.input.value.trim()),
      );
    });
  }
}

/**
 * Focus, keydown and other host events can install or replace native and renderer listeners.
 * Check edits and touches through shared handlers, nested events and listener replacement.
 * Removal must restore direct callbacks. TestBed reset must leave DOM methods intact.
 */
describe('ng-mocks-change:keyboard setup', () => {
  it('retains the input listener installed by a constructor keydown handler', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: MaskDirective,
          multi: true,
        },
      ],
      selector: 'input[maskEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class MaskDirective extends FocusAccessor {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element);
        renderer.listen(this.input, 'keydown', () => {
          this.removeInput();
          this.removeInput = renderer.listen(
            this.input,
            'input',
            () => this.onChange(this.input.value.trim()),
          );
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [MaskDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input maskEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(MaskDirective);
    ngMocks.trigger(element, 'keydown');
    expect(control.pristine).toBe(true);
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('observes a lazy input listener until the accessor removes it', () => {
    TestBed.configureTestingModule({
      declarations: [KeyboardDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input keyboardEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(KeyboardDirective);
    ngMocks.trigger(element, 'keydown');
    expect(control.value).toBe('initial');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    ngMocks.get(element, KeyboardDirective).removeInput();
    ngMocks.change(element, ' direct ');
    expect(control.value).toBe(' direct ');
  });
});

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: NativeDirective,
      multi: true,
    },
  ],
  selector: 'input[focusEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class NativeDirective extends FocusAccessor {
  public constructor(element: ElementRef) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.input.addEventListener('focus', () => {
      this.focuses += 1;
      this.removeInput();
      const edit = () => callback(this.input.value.trim());
      this.input.addEventListener('input', edit);
      this.removeInput = () =>
        this.input.removeEventListener('input', edit);
    });
  }
}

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
class DeferredDirective extends FocusAccessor {
  public blurs = 0;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.input.addEventListener('blur', () => {
      this.input.addEventListener('input', () =>
        callback(this.input.value.trim()),
      );
    });
  }

  public registerOnTouched(callback: () => void): void {
    super.registerOnTouched(callback);
    this.renderer.listen(this.input, 'change', () => {
      this.renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        callback();
      });
    });
  }
}

describe('ng-mocks-change:persistent listeners', () => {
  describe('renderer', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [RendererDirective],
        imports: [ReactiveFormsModule],
      });
    });

    it('tracks a persistent input listener that replaces itself', () => {
      @Directive({
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            useExisting: ReplacingDirective,
            multi: true,
          },
        ],
        selector: 'input[replaceEdit]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      })
      class ReplacingDirective extends FocusAccessor {
        public constructor(
          element: ElementRef,
          private readonly renderer: Renderer2,
        ) {
          super(element);
        }

        public registerOnChange(
          callback: (value: string) => void,
        ): void {
          super.registerOnChange(callback);
          const remove = this.renderer.listen(
            this.input,
            'input',
            () => {
              remove();
              callback(this.input.value.trim());
              this.removeInput = this.renderer.listen(
                this.input,
                'input',
                () => callback(this.input.value.toUpperCase()),
              );
            },
          );
        }
      }

      TestBed.configureTestingModule({
        declarations: [ReplacingDirective],
      });
      const control = new FormControl('initial');
      MockRender('<input replaceEdit [formControl]="control" />', {
        control,
      });
      const values: Array<string | null> = [];
      control.valueChanges.subscribe(value => values.push(value));

      ngMocks.change('input', ' first ');
      expect(control.value).toBe('first');
      ngMocks.change('input', 'second');
      expect(control.value).toBe('SECOND');
      expect(values).toEqual(['first', 'SECOND']);

      // Disposing the replacement returns edits to the registered callback.
      ngMocks.findInstance(ReplacingDirective).removeInput();
      ngMocks.change('input', ' direct ');
      expect(values).toEqual(['first', 'SECOND', ' direct ']);
    });

    it('uses the input listener replaced on each focus', () => {
      const control = new FormControl('initial');
      MockRender('<input focusEdit [formControl]="control" />', {
        control,
      });
      const element = ngMocks.find(RendererDirective);
      const accessor = ngMocks.get(element, RendererDirective);
      const input: HTMLInputElement = element.nativeElement;
      expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
        accessor,
      );
      expect(input.value).toBe('initial');
      const values: Array<string | null> = [];
      control.valueChanges.subscribe(value => values.push(value));

      // A native edit establishes how the accessor normalizes its input.
      ngMocks.trigger(element, 'focus');
      input.value = ' first ';
      ngMocks.trigger(element, 'input');
      expect(control.value).toBe('first');

      ngMocks.change(element, ' second ');
      ngMocks.change(element, ' third ');
      expect(values).toEqual(['first', 'second', 'third']);
      expect(accessor.focuses).toBe(3);
      expect(input.value).toBe(' third ');
    });

    it('keeps focus separate from touch and forgets a removed input listener', () => {
      const control = new FormControl('initial');
      MockRender('<input focusEdit [formControl]="control" />', {
        control,
      });
      const element = ngMocks.find(RendererDirective);
      const accessor = ngMocks.get(element, RendererDirective);
      ngMocks.trigger(element, 'focus');
      ngMocks.touch(element);
      expect(control.touched).toBe(true);
      expect(control.pristine).toBe(true);
      expect(accessor.focuses).toBe(1);

      accessor.removeInput();
      ngMocks.change(element, ' direct ');
      expect(control.value).toBe(' direct ');
      expect(accessor.focuses).toBe(1);
    });

    it('leaves DOM methods intact when the saved input receives focus after reset', () => {
      MockRender('<input focusEdit [formControl]="control" />', {
        control: new FormControl('initial'),
      });
      const input: HTMLInputElement =
        ngMocks.find(RendererDirective).nativeElement;
      ngMocks.trigger(input, 'focus');
      TestBed.resetTestingModule();

      ngMocks.trigger(input, 'focus');
      expect(input.addEventListener).toBe(
        HTMLInputElement.prototype.addEventListener,
      );
      expect(input.removeEventListener).toBe(
        HTMLInputElement.prototype.removeEventListener,
      );
    });
  });

  describe('native', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [NativeDirective],
        imports: [ReactiveFormsModule],
      });
    });

    it('tracks a persistent input listener that replaces itself', () => {
      @Directive({
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            useExisting: ReplacingDirective,
            multi: true,
          },
        ],
        selector: 'input[replaceEdit]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      })
      class ReplacingDirective extends FocusAccessor {
        public constructor(element: ElementRef) {
          super(element);
        }

        public registerOnChange(
          callback: (value: string) => void,
        ): void {
          super.registerOnChange(callback);
          const edit = () => callback(this.input.value.toUpperCase());
          const first = () => {
            this.input.removeEventListener('input', first);
            callback(this.input.value.trim());
            this.input.addEventListener('input', edit);
            this.removeInput = () =>
              this.input.removeEventListener('input', edit);
          };
          this.input.addEventListener('input', first);
        }
      }

      TestBed.configureTestingModule({
        declarations: [ReplacingDirective],
      });
      const control = new FormControl('initial');
      MockRender('<input replaceEdit [formControl]="control" />', {
        control,
      });
      const values: Array<string | null> = [];
      control.valueChanges.subscribe(value => values.push(value));

      ngMocks.change('input', ' first ');
      expect(control.value).toBe('first');
      ngMocks.change('input', 'second');
      expect(control.value).toBe('SECOND');
      expect(values).toEqual(['first', 'SECOND']);

      // Disposing the replacement returns edits to the registered callback.
      ngMocks.findInstance(ReplacingDirective).removeInput();
      ngMocks.change('input', ' direct ');
      expect(values).toEqual(['first', 'SECOND', ' direct ']);
    });

    it('uses the input listener replaced on each focus', () => {
      const control = new FormControl('initial');
      MockRender('<input focusEdit [formControl]="control" />', {
        control,
      });
      const element = ngMocks.find(NativeDirective);
      const accessor = ngMocks.get(element, NativeDirective);
      const input: HTMLInputElement = element.nativeElement;
      expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
        accessor,
      );
      expect(input.value).toBe('initial');
      const values: Array<string | null> = [];
      control.valueChanges.subscribe(value => values.push(value));

      // A native edit establishes how the accessor normalizes its input.
      ngMocks.trigger(element, 'focus');
      input.value = ' first ';
      ngMocks.trigger(element, 'input');
      expect(control.value).toBe('first');

      ngMocks.change(element, ' second ');
      ngMocks.change(element, ' third ');
      expect(values).toEqual(['first', 'second', 'third']);
      expect(accessor.focuses).toBe(3);
      expect(input.value).toBe(' third ');
    });

    it('keeps focus separate from touch and forgets a removed input listener', () => {
      const control = new FormControl('initial');
      MockRender('<input focusEdit [formControl]="control" />', {
        control,
      });
      const element = ngMocks.find(NativeDirective);
      const accessor = ngMocks.get(element, NativeDirective);
      const input: HTMLInputElement = element.nativeElement;
      let edits = 0;
      // Another focus handler can register an unrelated listener on the same host.
      input.addEventListener('focus', () => {
        input.addEventListener('input', () => {
          edits += 1;
        });
      });
      ngMocks.trigger(element, 'focus');
      ngMocks.touch(element);
      expect(control.touched).toBe(true);
      expect(control.pristine).toBe(true);
      expect(accessor.focuses).toBe(1);

      accessor.removeInput();
      ngMocks.change(element, ' direct ');
      expect(control.value).toBe(' direct ');
      expect(accessor.focuses).toBe(1);
      expect(edits).toBe(0);
      ngMocks.trigger(element, 'input');
      expect(edits).toBe(1);
    });

    it('leaves DOM methods intact when the saved input receives focus after reset', () => {
      MockRender('<input focusEdit [formControl]="control" />', {
        control: new FormControl('initial'),
      });
      const input: HTMLInputElement =
        ngMocks.find(NativeDirective).nativeElement;
      ngMocks.trigger(input, 'focus');
      TestBed.resetTestingModule();

      ngMocks.trigger(input, 'focus');
      expect(input.addEventListener).toBe(
        HTMLInputElement.prototype.addEventListener,
      );
      expect(input.removeEventListener).toBe(
        HTMLInputElement.prototype.removeEventListener,
      );
    });
  });

  describe('shared native listeners', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: SharedDirective,
          multi: true,
        },
      ],
      selector: 'input[sharedEvent]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class SharedDirective extends FocusAccessor {
      public calls = 0;
      public blurs = 0;
      private readonly event: string;
      private readonly edit = () =>
        this.onChange(this.input.value.trim());
      private readonly blur = () => {
        this.blurs += 1;
        this.onTouched();
      };
      private readonly listen = () => {
        this.calls += 1;
        this.input.addEventListener('input', this.edit);
        this.input.addEventListener('blur', this.blur);
      };

      public constructor(element: ElementRef) {
        super(element);
        this.event = this.input.getAttribute('sharedEvent')!;
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        this.input.addEventListener(this.event, this.listen);
      }

      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
        this.input.addEventListener(this.event, this.listen);
      }
    }

    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [SharedDirective],
        imports: [ReactiveFormsModule],
      });
    });

    it('tracks both listeners installed by one shared keydown handler', () => {
      const control = new FormControl('initial');
      MockRender(
        '<input sharedEvent="keydown" [formControl]="control" />',
        {
          control,
        },
      );
      const element = ngMocks.find(SharedDirective);
      ngMocks.trigger(element, 'keydown');
      expect(ngMocks.get(element, SharedDirective).calls).toBe(1);
      expect(control.untouched).toBe(true);
      ngMocks.touch(element);
      expect(ngMocks.get(element, SharedDirective).blurs).toBe(1);
      expect(control.touched).toBe(true);

      // An edit through a native listener ends with its own blur.
      ngMocks.change(element, ' next ');
      expect(control.value).toBe('next');
      expect(ngMocks.get(element, SharedDirective).blurs).toBe(2);
    });

    it('keeps the edit listener installed by a shared focus handler', () => {
      const control = new FormControl('initial');
      MockRender(
        '<input sharedEvent="focus" [formControl]="control" />',
        {
          control,
        },
      );
      const element = ngMocks.find(SharedDirective);
      ngMocks.touch(element);
      expect(control.touched).toBe(true);
      expect(control.pristine).toBe(true);
      ngMocks.change(element, ' next ');
      expect(control.value).toBe('next');
      expect(ngMocks.get(element, SharedDirective).calls).toBe(2);
    });

    it('keeps the blur listener installed by a shared change handler', () => {
      const control = new FormControl('initial');
      MockRender(
        '<input sharedEvent="change" [formControl]="control" />',
        {
          control,
        },
      );
      const element = ngMocks.find(SharedDirective);
      ngMocks.trigger(element, 'change');
      ngMocks.touch(element);
      expect(control.touched).toBe(true);
      expect(control.pristine).toBe(true);
      expect(ngMocks.get(element, SharedDirective).blurs).toBe(1);
    });
  });

  it('uses the edit listener installed by a blur from registerOnChange', () => {
    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input deferredEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(DeferredDirective);
    ngMocks.trigger(element, 'blur');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('restores listener registration after a nested focus stops propagation', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: NestedDirective,
          multi: true,
        },
      ],
      selector: 'input[nestedFocus]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class NestedDirective extends FocusAccessor {
      public constructor(element: ElementRef) {
        super(element);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const edit = () => callback(this.input.value.trim());
        this.input.addEventListener('focus', event => {
          this.focuses += 1;
          if (this.focuses === 2) {
            event.stopImmediatePropagation();
            return;
          }
          if (this.focuses === 1) {
            this.input.dispatchEvent(new Event('focus'));
          }
          // The outer listener still owns the edit after the nested event.
          this.input.addEventListener('input', edit);
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [NestedDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input nestedFocus [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(NestedDirective);
    const input: HTMLInputElement = element.nativeElement;
    ngMocks.trigger(element, 'focus');
    expect(input.addEventListener).toBe(
      HTMLInputElement.prototype.addEventListener,
    );
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(ngMocks.get(element, NestedDirective).focuses).toBe(3);
  });

  it('uses the blur listener installed by a change from registerOnTouched', () => {
    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input deferredEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(DeferredDirective);
    ngMocks.trigger(element, 'change');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, DeferredDirective).blurs).toBe(1);
    expect(control.pristine).toBe(true);
  });

  it('observes a persistent focus listener installed during construction', () => {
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
    class MaskDirective extends FocusAccessor {
      public constructor(element: ElementRef) {
        super(element);
        const edit = () => this.onChange(this.input.value.trim());
        this.input.addEventListener('focus', () => {
          this.input.addEventListener('input', edit);
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [MaskDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input mask [formControl]="control" />', { control });
    const element = ngMocks.find(MaskDirective);
    ngMocks.trigger(element, 'focus');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });
});
