import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  DestroyRef,
  inject,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent } from 'rxjs';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CallbackDirective,
      multi: true,
    },
  ],
  selector: 'input[callbackControl]',
  standalone: false,
})
class CallbackDirective
  implements ControlValueAccessor, AfterViewInit
{
  public reads = 0;
  private readonly emitter = new EventEmitter<HTMLInputElement>();

  @Output() public get ready(): EventEmitter<HTMLInputElement> {
    this.reads += 1;
    return this.emitter;
  }

  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly destroyRef = inject(DestroyRef);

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

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.emitter.emit(this.input);
    const blur = fromEvent(this.input, 'blur').subscribe(() => {
      this.onChange(this.input.value.trim());
      this.onTouched();
    });
    this.destroyRef.onDestroy(() => {
      blur.unsubscribe();
    });
  }
}

/**
 * Reading an output getter during setup can run application code before Angular binds it.
 * Leave the unbound getter unread and preserve the bound emitter's identity.
 * The parent's input listener must stay separate from the accessor's blur handler.
 */
describe('ng-mocks-change:grouped getter output', () => {
  it('does not read an unbound output getter', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input callbackControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(CallbackDirective);
    expect(editor.reads).toBe(0);
  });

  it('keeps a DOM listener created by an output listener separate from the control cleanup', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    let edits = 0;
    const fixture = MockRender(
      '<input callbackControl (ready)="observe($event)" [formControl]="control" />',
      {
        control,
        observe: (input: HTMLInputElement) =>
          input.addEventListener('input', () => {
            edits += 1;
          }),
      },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(CallbackDirective);
    expect(editor.reads).toBe(1);
    const output = editor.ready;
    expect(ngMocks.output('input', 'ready') === output).toBe(true);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(false);
    expect(edits).toBe(0);

    ngMocks.trigger('input', 'input');
    expect(edits).toBe(1);
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });
});
