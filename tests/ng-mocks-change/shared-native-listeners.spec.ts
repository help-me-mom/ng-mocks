import { Directive, ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class SharedAccessor implements ControlValueAccessor {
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

/**
 * A single native handler can install both edit and blur listeners.
 * Verify that change and touch keep their own callbacks when setup runs once.
 */
describe('ng-mocks-change:shared native listeners', () => {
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
  class SharedDirective extends SharedAccessor {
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

    public registerOnChange(callback: (value: string) => void): void {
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
