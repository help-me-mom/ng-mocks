import { Directive, ElementRef, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent, Subscription } from 'rxjs';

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
  public blurs = 0;
  public writeValue: (value: string) => void;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly cleanup = new Subscription();

  public constructor(element: ElementRef) {
    // The accessor stores only the disposers. The element stays in the closure.
    const input: HTMLInputElement = element.nativeElement;
    this.writeValue = value => {
      input.value = value;
    };
    Promise.resolve().then(() => {
      this.cleanup.add(
        fromEvent(input, 'input').subscribe(() => {
          this.edits += 1;
          this.onChange(input.value.trim());
        }),
      );
      this.cleanup.add(
        fromEvent(input, 'blur').subscribe(() => {
          this.blurs += 1;
          this.onTouched();
        }),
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
 * The accessor stores its subscriptions while the input stays in the constructor closure.
 * Compare edits with native events and touch only the selected editor.
 * Destroying the view must release both subscriptions.
 */
describe('ng-mocks-change:subscription closure', () => {
  it('commits a native edit through the stored subscriptions', async () => {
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
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(editor.edits).toBe(1);
  });

  it('touches the second editor independently of the first', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const left = new FormControl('left');
    const right = new FormControl('right');
    const fixture = MockRender(
      '<input id="left" editorControl [formControl]="left" /><input id="right" editorControl [formControl]="right" />',
      { left, right },
    );
    await fixture.whenStable();
    ngMocks.touch('#right');
    expect(left.touched).toBe(false);
    expect(right.touched).toBe(true);
    expect(right.value).toBe('right');
    expect(
      ngMocks.get(ngMocks.find('#left'), EditorDirective).blurs,
    ).toBe(0);
    expect(
      ngMocks.get(ngMocks.find('#right'), EditorDirective).blurs,
    ).toBe(1);
    expect(
      ngMocks.get(ngMocks.find('#right'), EditorDirective).edits,
    ).toBe(0);
  });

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
    expect(editor.blurs).toBe(1);
    fixture.destroy();
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);
  });
});
