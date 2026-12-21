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
import { Subject, Subscription } from 'rxjs';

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
  public readonly editor = { closed: false };
  public readonly closed = new Subject<void>();
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly cleanup = new Subscription();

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

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.cleanup.add(
      this.renderer.listen(this.input, 'input', () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      }),
    );
    this.cleanup.add(
      this.renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        this.onTouched();
      }),
    );
  }

  public ngOnDestroy(): void {
    this.cleanup.unsubscribe();
    this.editor.closed = true;
    this.closed.next();
    this.closed.complete();
  }
}

/**
 * An accessor can add renderer cleanup functions to a Subscription after an await.
 * Check one edit on blur, a separate touch and direct callbacks after unsubscribe.
 * Tracking cleanup must preserve the editor state and close notifications.
 */
describe('ng-mocks-change:async subscriptions', () => {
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

  it('uses the registered blur listener before any edit', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('keeps the editor state and close notifications independent of cleanup', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    let closed = 0;
    accessor.closed.subscribe(() => {
      closed += 1;
    });

    ngMocks.change('input', ' next ');
    expect(accessor.editor.closed).toBe(false);
    expect(closed).toBe(0);
    fixture.destroy();
    expect(accessor.editor.closed).toBe(true);
    expect(closed).toBe(1);
  });

  it('falls back to the callback after the editor removes its listeners', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    accessor.ngOnDestroy();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe(' second ');
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });
});
