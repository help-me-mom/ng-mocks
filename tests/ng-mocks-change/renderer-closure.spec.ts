import {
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
import { Subscription } from 'rxjs';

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
  public edits = 0;
  public writeValue: (value: string) => void;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly cleanup = new Subscription();

  public constructor(element: ElementRef, renderer: Renderer2) {
    // The accessor stores only the disposers. The element stays in the closure.
    const input: HTMLInputElement = element.nativeElement;
    this.writeValue = value => {
      input.value = value;
    };
    Promise.resolve().then(() => {
      this.cleanup.add(
        renderer.listen(input, 'input', () => {
          this.edits += 1;
          this.onChange(input.value.trim());
        }),
      );
      this.cleanup.add(
        renderer.listen(input, 'blur', () => this.onTouched()),
      );
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public ngOnDestroy(): void {
    this.cleanup.unsubscribe();
  }
}

/**
 * The constructor captures the input while the accessor stores only renderer cleanup functions.
 * Check one trimmed edit on blur and verify that the input handler stops on destroy.
 */
describe('ng-mocks-change:renderer closure', () => {
  it('uses the accessor that stored the disposers without a public element reference', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(editor.edits).toBe(1);
    fixture.destroy();
    ngMocks.trigger(input, 'input');
    expect(editor.edits).toBe(1);
  });
});
