import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  OnDestroy,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, MockService, ngMocks } from 'ng-mocks';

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
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  public controller!: AbortController;
  @Input() public signal?: AbortSignal;
  private readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    // Use a browser signal even when the runner exposes Node's AbortController.
    const frame = this.input
      .previousElementSibling as HTMLIFrameElement;
    const view = frame.contentDocument!.defaultView!;
    if (!this.signal && !this.controller) {
      this.controller = new view.AbortController();
    }
    const signal = this.signal || this.controller.signal;
    this.input.addEventListener(
      'input',
      () => this.onChange(this.input.value.trim()),
      { signal },
    );
    this.input.addEventListener(
      'blur',
      () => {
        this.blurs += 1;
        this.onTouched();
      },
      { signal },
    );
  }

  public ngOnDestroy(): void {
    this.controller?.abort();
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
 * An editor can keep only the abort signal for listeners installed after an await.
 * Check edits and blur with real and mocked controllers, then direct callbacks after abort.
 * Destroying the editor must leave a parent signal active.
 */
describe('ng-mocks-change:async abort', () => {
  const template =
    '<iframe></iframe><input editorControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the editor listeners attached with an abort signal', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' first ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('first');
    expect(accessor.blurs).toBe(1);

    control.markAsUntouched();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(2);
  });

  it('accepts a mocked controller that delegates to a real browser signal', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    const accessor = ngMocks.findInstance(EditorDirective);
    const frame =
      ngMocks.find<HTMLIFrameElement>('iframe').nativeElement;
    const view = frame.contentDocument!.defaultView!;
    const real = new view.AbortController();
    // Install the mock before the editor resumes its initialization.
    accessor.controller = MockService(view.AbortController, {
      abort: () => real.abort(),
      signal: real.signal,
    });
    expect(accessor.controller.signal === real.signal).toBe(true);
    await fixture.whenStable();

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(accessor.blurs).toBe(1);
    fixture.destroy();
    expect(real.signal.aborted).toBe(true);
  });

  it('recognizes a signal provided by the parent without aborting it on destroy', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    const accessor = ngMocks.findInstance(EditorDirective);
    const frame =
      ngMocks.find<HTMLIFrameElement>('iframe').nativeElement;
    const view = frame.contentDocument!.defaultView!;
    const parent = new view.AbortController();
    accessor.signal = parent.signal;
    await fixture.whenStable();

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(accessor.blurs).toBe(1);
    fixture.destroy();
    expect(parent.signal.aborted).toBe(false);
    parent.abort();
  });

  it('uses the callbacks once the editor aborts its registrations', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(accessor.blurs).toBe(1);

    accessor.controller.abort();
    control.markAsUntouched();
    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(control.untouched).toBe(true);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
  });
});
