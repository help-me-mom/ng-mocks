import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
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
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective implements ControlValueAccessor, AfterViewInit {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  @Input() public cleanup = new Subscription();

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
}

/**
 * Two editors can add their renderer cleanup functions to one Subscription.
 * Changing the second must leave the first untouched.
 * Unsubscribing the group must stop input and blur on the second editor.
 */
describe('ng-mocks-change:shared cleanup', () => {
  it('tracks the second editor in a shared renderer cleanup group', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const cleanup = new Subscription();
    const left = new FormControl('initial', { updateOn: 'blur' });
    const right = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input id="left" editorControl [cleanup]="cleanup" [formControl]="left" />' +
        '<input id="right" editorControl [cleanup]="cleanup" [formControl]="right" />',
      { left, right, cleanup },
    );
    await fixture.whenStable();
    const second = ngMocks.get(
      ngMocks.find('#right'),
      EditorDirective,
    );
    ngMocks.change('#right', ' next ');
    expect(right.value).toBe('next');
    expect(right.touched).toBe(true);
    expect(left.value).toBe('initial');
    expect(left.touched).toBe(false);
    cleanup.unsubscribe();
    ngMocks.trigger('#right', 'input');
    ngMocks.trigger('#right', 'blur');
    expect(second.edits).toBe(1);
    expect(second.blurs).toBe(1);
  });
});
