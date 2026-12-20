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

import { MockRender, ngMocks } from 'ng-mocks';

class InputAccessor implements ControlValueAccessor {
  public edits = 0;
  public onChange: (value: string) => void = () => undefined;
  public registered?: (value: string) => void;
  public removeInput: () => void = () => undefined;
  protected readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.registered = callback;
    this.onChange = callback;
  }

  public registerOnTouched(): void {}

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: SetterDirective,
      multi: true,
    },
  ],
  selector: 'input[setterEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'editing ||= true' },
})
class SetterDirective extends InputAccessor implements OnDestroy {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public get editing(): boolean {
    return false;
  }

  public set editing(active: boolean) {
    if (active) {
      this.removeInput();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => {
          this.edits += 1;
          this.onChange(this.input.value.trim());
        },
      );
    }
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

/**
 * A keydown binding uses ||= to invoke the setter that starts editing.
 * The next change must use the installed input listener and trim the value once.
 */
describe('ng-mocks-change:compound host listeners', () => {
  it('uses the listener installed by a compound host assignment', () => {
    TestBed.configureTestingModule({
      declarations: [SetterDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input setterEditor [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SetterDirective);
    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(ngMocks.get(element, SetterDirective).edits).toBe(1);
  });
});
