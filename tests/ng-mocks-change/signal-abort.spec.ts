import {
  AfterViewInit,
  Directive,
  ElementRef,
  input,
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
class EditorDirective implements ControlValueAccessor, AfterViewInit {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  public readonly signal = input.required<AbortSignal>();
  private readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    const signal = this.signal();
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
 * A parent can pass an AbortSignal through a signal input for both native listeners.
 * Check that the edit is trimmed and committed on blur.
 * Destroying the editor must leave the parent's signal active.
 */
describe('ng-mocks-change:abort signal input', () => {
  // The root TypeScript runner does not compile signal inputs.
  const definition = (
    EditorDirective as typeof EditorDirective & {
      ɵdir?: { inputs?: { signal?: unknown } };
    }
  ).ɵdir;
  if (!definition?.inputs?.signal) {
    it('needs compiled signal input metadata', () => {
      expect(definition?.inputs?.signal).toBeFalsy();
    });
    return;
  }

  it('uses the parent abort signal without taking over its lifetime', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    // Use a browser signal even when the runner exposes Node's AbortController.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    try {
      const view = frame.contentDocument!.defaultView!;
      const parent = new view.AbortController();
      const control = new FormControl('initial', {
        updateOn: 'blur',
      });
      const fixture = MockRender(
        '<input editorControl [signal]="signal" [formControl]="control" />',
        {
          control,
          signal: parent.signal,
        },
      );
      await fixture.whenStable();
      const editor = ngMocks.findInstance(EditorDirective);
      ngMocks.change('input', ' next ');
      expect(control.value).toBe('next');
      expect(control.touched).toBe(true);
      expect(editor.blurs).toBe(1);
      fixture.destroy();
      expect(parent.signal.aborted).toBe(false);
      parent.abort();
    } finally {
      frame.remove();
    }
  });
});
