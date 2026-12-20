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
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[renderControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
  }

  @Input()
  public set touchEvent(name: string) {
    afterNextRender(
      () => {
        this.removeBlur?.();
        this.removeBlur = this.renderer.listen(
          this.input,
          name,
          () => {
            this.blurs += 1;
            this.onTouched();
          },
        );
      },
      { injector: this.injector },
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
    if (!this.removeInput) {
      afterNextRender(
        () => {
          this.removeInput = this.renderer.listen(
            this.input,
            'input',
            () => {
              this.edits += 1;
              this.onChange(this.input.value.trim());
            },
          );
        },
        { injector: this.injector },
      );
    }
  }

  public ngOnDestroy(): void {
    this.removeInput?.();
    this.removeBlur?.();
  }
}

/**
 * A write, input setter or callback registration can schedule listeners for the next render.
 * Check that edits and touches use the matching listeners and stay independent
 * when the accessor commits on blur or reports a touch on change.
 */
describe('ng-mocks-change:after render setup', () => {
  const template =
    '<input renderControl [touchEvent]="eventName" [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the input listener scheduled by the initial write', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, {
      control,
      eventName: 'blur',
    });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the blur listener scheduled by the bound setter', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, {
      control,
      eventName: 'blur',
    });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });
});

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
