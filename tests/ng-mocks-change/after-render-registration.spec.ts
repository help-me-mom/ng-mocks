import {
  afterNextRender,
  Directive,
  ElementRef,
  Injector,
  Input,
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
      useExisting: CommitDirective,
      multi: true,
    },
  ],
  selector: 'input[commitControl]',
  standalone: false,
})
class CommitDirective implements ControlValueAccessor, OnDestroy {
  @Input() public editEvent = 'blur';
  @Input() public touchEvent = 'change';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeEdit?: () => void;
  private removeTouch?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    if (!this.removeEdit) {
      afterNextRender(
        () => {
          this.removeEdit = this.renderer.listen(
            this.input,
            this.editEvent,
            () => this.onChange(this.input.value.trim()),
          );
        },
        { injector: this.injector },
      );
    }
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
    if (!this.removeTouch) {
      afterNextRender(
        () => {
          this.removeTouch = this.renderer.listen(
            this.input,
            this.touchEvent,
            () => this.onTouched(),
          );
        },
        { injector: this.injector },
      );
    }
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeEdit?.();
    this.removeTouch?.();
  }
}

/**
 * A value accessor can schedule event listeners when Angular registers its callbacks.
 * Check that change and touch stay independent even if edits commit on blur.
 */
describe('ng-mocks-change:after render registration', () => {
  const template = '<input commitControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CommitDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('touches the control without committing an edit scheduled on blur', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);
    element.nativeElement.value = ' pending ';

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe(' pending ');

    // The edit listener still runs on a real blur.
    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('changes the control without invoking a touch scheduled on change', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe(' updated ');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(element.nativeElement.value).toBe(' updated ');

    ngMocks.trigger(element, 'change');
    expect(control.touched).toBe(true);
  });

  it('keeps scheduled input and blur listeners for their matching callbacks', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input commitControl editEvent="input" touchEvent="blur" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();

    ngMocks.change('input', ' updated ');

    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });
});
