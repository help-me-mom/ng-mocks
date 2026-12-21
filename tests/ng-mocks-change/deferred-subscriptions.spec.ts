import {
  AfterViewInit,
  Directive,
  ElementRef,
  OnDestroy,
} from '@angular/core';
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
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private edit?: Subscription;
  private commit?: Subscription;

  public constructor(element: ElementRef) {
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
    // The hook returns before either subscription exists.
    Promise.resolve().then(() => {
      this.edit = fromEvent(this.input, 'input').subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
      this.commit = fromEvent(this.input, 'blur').subscribe(() => {
        this.blurs += 1;
        this.onTouched();
      });
    });
  }

  public ngOnDestroy(): void {
    if (this.edit) {
      this.edit.unsubscribe();
    }
    if (this.commit) {
      this.commit.unsubscribe();
    }
  }
}

/**
 * The view hook returns before the accessor stores its two fromEvent subscriptions.
 * Compare ngMocks.change with native input and blur after setup.
 * A touch must run the blur handler without another edit.
 */
describe('ng-mocks-change:deferred subscriptions', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a native edit through both subscriptions', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;

    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    expect(control.value).toBe('initial');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the subscriptions stored after a void hook returns', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(EditorDirective);

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('blurs without dispatching another edit', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    await Promise.resolve();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;

    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    expect(control.value).toBe('initial');
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });
});
