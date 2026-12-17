import {
  Directive,
  ElementRef,
  OnDestroy,
  OnInit,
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

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: PersistentDirective,
      multi: true,
    },
  ],
  selector: 'input[persistentControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PersistentDirective
  implements ControlValueAccessor, OnInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private readonly removeInput: () => void;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
    this.removeInput = renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public ngOnInit(): void {
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }

  // Angular can replace the callbacks while the same listeners stay active.
  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

describe('ng-mocks-change:renderer setup', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PersistentDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('keeps the input listener from the constructor when the control changes', () => {
    const original = new FormControl('original');
    const fixture = MockRender(
      '<input persistentControl [formControl]="control" />',
      { control: original },
    );
    const element = ngMocks.find(PersistentDirective);
    const accessor = ngMocks.get(element, PersistentDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    const replacement = new FormControl('replacement', {
      updateOn: 'blur',
    });
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();
    expect(element.nativeElement.value).toBe('replacement');

    // The listener trims the model value and leaves the input text intact.
    ngMocks.change(element, ' updated ');

    expect(replacement.value).toBe('updated');
    expect(replacement.dirty).toBe(true);
    expect(replacement.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
    expect(original.value).toBe('original');
    expect(original.untouched).toBe(true);
  });

  it('preserves metadata on the initialization method of the selected accessor', () => {
    const prototype = PersistentDirective.prototype;
    const original = prototype.ngOnInit;
    const marker = {};
    prototype.ngOnInit = Object.assign(
      function (this: PersistentDirective) {
        original.call(this);
      },
      { marker },
    );
    try {
      MockRender(
        '<input persistentControl [formControl]="control" />',
        {
          control: new FormControl('initial'),
        },
      );
      const accessor = ngMocks.findInstance(PersistentDirective);
      const property = Object.getOwnPropertyDescriptor(
        accessor.ngOnInit,
        'marker',
      );
      expect(property && property.value).toBe(marker);
    } finally {
      TestBed.resetTestingModule();
      prototype.ngOnInit = original;
    }
  });

  it('touches the control through the blur listener installed in ngOnInit', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input persistentControl [formControl]="control" />',
      {
        control,
      },
    );
    const element = ngMocks.find(PersistentDirective);

    ngMocks.touch(element);

    expect(ngMocks.get(element, PersistentDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});

describe('ng-mocks-change:kept renderer setup', () => {
  beforeEach(() =>
    MockBuilder()
      .keep(PersistentDirective, { rootDependencies: 'keep' })
      .keep(ReactiveFormsModule),
  );

  it('keeps the input listener when MockBuilder wraps the factory', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input persistentControl [formControl]="control" />',
      { control },
    );

    ngMocks.change(PersistentDirective, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
  });
});
