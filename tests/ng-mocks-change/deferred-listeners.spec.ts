import {
  AfterViewInit,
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
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  protected readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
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

  public ngAfterViewInit(): void {
    Promise.resolve().then(() => {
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
      useExisting: NativeEditorDirective,
      multi: true,
    },
  ],
  selector: 'input[nativeEditor]',
  ['standalone' as never]: false,
})
class NativeEditorDirective
  extends EditorDirective
  implements AfterViewInit, OnDestroy
{
  private readonly edit = () =>
    this.onChange(this.input.value.trim());
  private readonly blur = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  public ngAfterViewInit(): void {
    Promise.resolve().then(() => {
      this.input.addEventListener('input', this.edit);
      this.input.addEventListener('blur', this.blur);
    });
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this.edit);
    this.input.removeEventListener('blur', this.blur);
  }
}

/**
 * A void view hook can schedule native or renderer listeners without returning a promise.
 * Check that edits and touches reach the deferred handlers and that removal restores callbacks.
 */
describe('ng-mocks-change:deferred listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective, NativeEditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the editor after a void hook schedules the input listener', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;

    input.value = ' first ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('first');
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);

    control.markAsUntouched();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(2);
    expect(accessor.blurs).toBe(2);
  });

  it('uses the deferred native handlers until the editor removes them', async () => {
    const control = new FormControl('initial');
    MockRender('<input nativeEditor [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(NativeEditorDirective);
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    expect(accessor.blurs).toBe(1);

    accessor.ngOnDestroy();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe(' second ');
    expect(accessor.blurs).toBe(1);
  });

  it('touches the control through the deferred blur listener', async () => {
    const control = new FormControl('initial');
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });
});
