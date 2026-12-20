import {
  Directive,
  ElementRef,
  Input,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: 'input[editorControl]',
  ['standalone' as never]: false,
})
class EditorDirective implements ControlValueAccessor, OnDestroy {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  protected readonly input: HTMLInputElement;
  protected removeInput?: () => void;
  protected removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    protected readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    if (!this.removeInput) {
      Promise.resolve().then(() => {
        this.removeInput = this.renderer.listen(
          this.input,
          'input',
          () => this.onChange(this.input.value.trim()),
        );
      });
    }
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
    if (!this.removeBlur) {
      Promise.resolve().then(() => {
        this.removeBlur = this.renderer.listen(
          this.input,
          'blur',
          () => {
            this.blurs += 1;
            this.onTouched();
          },
        );
      });
    }
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
    if (this.removeBlur) {
      this.removeBlur();
    }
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
  selector: 'input[writerControl]',
  ['standalone' as never]: false,
})
class WriterDirective extends EditorDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
    if (!this.removeInput) {
      Promise.resolve().then(() => {
        this.removeInput = this.renderer.listen(
          this.input,
          'input',
          () => this.onChange(this.input.value.trim()),
        );
      });
    }
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: MixedDirective,
      multi: true,
    },
  ],
  selector: 'input[mixedControl]',
  ['standalone' as never]: false,
})
class MixedDirective extends EditorDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
    if (!this.removeBlur) {
      this.removeBlur = this.renderer.listen(
        this.input,
        'blur',
        () => {
          this.blurs += 1;
          this.onTouched();
        },
      );
    }
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ReboundDirective,
      multi: true,
    },
  ],
  selector: 'input[reboundControl]',
  ['standalone' as never]: false,
})
class ReboundDirective extends MixedDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  @Input()
  public set pendingEvent(name: string) {
    const remove = this.removeInput;
    if (remove) {
      // Keep listening to the original event until the replacement is ready.
      Promise.resolve().then(() => {
        remove();
        this.removeInput = this.renderer.listen(
          this.input,
          name,
          () => this.onChange(this.input.value.trim()),
        );
      });
    } else {
      this.removeInput = this.renderer.listen(this.input, name, () =>
        this.onChange(this.input.value),
      );
    }
  }

  @Input()
  public set editEvent(name: string) {
    if (this.removeInput) {
      this.removeInput();
      Promise.resolve().then(() => {
        this.removeInput = this.renderer.listen(
          this.input,
          name,
          () => this.onChange(this.input.value.trim()),
        );
      });
    } else {
      this.removeInput = this.renderer.listen(this.input, name, () =>
        this.onChange(this.input.value),
      );
    }
  }
}

/**
 * A registration or the first write can queue a listener for the next microtask.
 * Check delayed input with synchronous and delayed blur.
 * An event binding can remove the old listener before or after the replacement is ready.
 */
describe('ng-mocks-change:deferred callbacks', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        EditorDirective,
        WriterDirective,
        MixedDirective,
        ReboundDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the listeners scheduled by both registration methods', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });

  it('uses the deferred input listener alongside a synchronous blur', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input mixedControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(MixedDirective).blurs).toBe(1);
  });

  it('uses the listener installed after a bound event changes', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input reboundControl [editEvent]="name" [formControl]="control" />',
      { control, name: 'change' },
    );
    fixture.componentInstance.name = 'input';
    fixture.detectChanges();
    await Promise.resolve();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(ReboundDirective).blurs).toBe(1);
  });

  it('uses the replacement when the old listener stays active until the next microtask', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input reboundControl [pendingEvent]="name" [formControl]="control" />',
      { control, name: 'change' },
    );
    fixture.componentInstance.name = 'input';
    fixture.detectChanges();
    await Promise.resolve();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(ReboundDirective).blurs).toBe(1);
  });

  it('uses the listener scheduled by the first write', async () => {
    const control = new FormControl('initial');
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
  });
});
