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
import { fromEvent, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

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
  private readonly destroy$ = new Subject<void>();

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    fromEvent(this.input, 'input')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
    fromEvent(this.input, 'blur')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.blurs += 1;
        this.onTouched();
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
}

/**
 * Only the takeUntil Subject connects the editor to its deferred subscriptions.
 * Check one trimmed edit on blur and a touch that leaves the control pristine.
 * Emitting the cleanup signal on destroy must stop both handlers.
 */
describe('ng-mocks-change:takeUntil', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a native edit through the subscriptions and stops on destroy', async () => {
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
    fixture.destroy();
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('commits the same edit once through ngMocks.change', async () => {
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

  it('touches the control without changing its value', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });
});
