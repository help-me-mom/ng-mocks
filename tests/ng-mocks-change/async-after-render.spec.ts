import {
  afterNextRender,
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
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
    afterNextRender(async () => {
      await Promise.resolve();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => {
          this.edits += 1;
          this.onChange(this.input.value.trim());
        },
      );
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
    if (this.removeInput) {
      this.removeInput();
    }
    if (this.removeBlur) {
      this.removeBlur();
    }
  }
}

/**
 * An afterNextRender callback can resume after Angular finishes rendering.
 * Compare ngMocks.change with native input and blur after the wait.
 * Both must trim the edit once and mark the control touched.
 */
describe('ng-mocks-change:async after render', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a native edit on blur after async setup', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('commits the same edit through ngMocks.change', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });
});
