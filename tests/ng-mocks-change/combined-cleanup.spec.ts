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
  selector: 'input[combinedCleanup]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private dispose: () => void = () => undefined;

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

  public ngAfterViewInit(): void | Promise<void> {
    return this.connect();
  }

  protected async connect(): Promise<void> {
    await Promise.resolve();
    const edit = this.renderer.listen(this.input, 'input', () => {
      this.edits += 1;
      this.onChange(this.input.value.trim());
    });
    const blur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
    this.dispose = () => {
      edit();
      blur();
    };
  }

  public ngOnDestroy(): void {
    this.dispose();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DeferredEditor,
      multi: true,
    },
  ],
  selector: 'input[deferredCleanup]',
  ['standalone' as never]: false,
})
class DeferredEditor
  extends EditorDirective
  implements AfterViewInit
{
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  // Angular does not need the promise returned by the hook.
  public ngAfterViewInit(): void {
    void this.connect();
  }
}

/**
 * A control can register both listeners after an await and keep a single cleanup function.
 * The edit must use the control's normalizer and commit exactly once on blur.
 */
describe('ng-mocks-change:combined cleanup', () => {
  it('touches the control as soon as the listener is installed', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input combinedCleanup [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    ngMocks.touch('input');
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('commits edits when a void hook schedules the setup', async () => {
    TestBed.configureTestingModule({
      declarations: [DeferredEditor],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input deferredCleanup [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(DeferredEditor).blurs).toBe(1);
  });

  it('uses the editor after asynchronous setup', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input combinedCleanup [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);

    editor.ngOnDestroy();
    control.markAsUntouched();
    ngMocks.change('input', ' direct ');
    expect(control.untouched).toBe(true);
    ngMocks.touch('input');
    expect(control.value).toBe(' direct ');
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);
  });
});
