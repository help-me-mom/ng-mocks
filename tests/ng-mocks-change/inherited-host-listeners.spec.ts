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

@Directive({
  selector: '[baseControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'startEditing()' },
})
class BaseDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public onChange: (value: string) => void = () => undefined;
  protected readonly input: HTMLInputElement;
  protected removeInput: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    protected readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public startEditing(): void {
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

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(): void {}

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[inheritedControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CvaDirective extends BaseDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }
}

@Directive({
  selector: '[baseSetter]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(focus)': 'editing = true' },
})
class BaseSetterDirective extends BaseDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
  }

  public set editing(active: boolean) {}
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ChildSetterDirective,
      multi: true,
    },
  ],
  selector: 'input[childSetter]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildSetterDirective extends BaseSetterDirective {
  public constructor(element: ElementRef, renderer: Renderer2) {
    super(element, renderer);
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
}

/**
 * Ivy can invoke a child accessor through a host binding declared on a base directive.
 * Check the inherited keydown method and the child setter called on focus.
 * Both must install a listener that trims the next edit once.
 */
describe('ng-mocks-change:inherited host listeners', () => {
  // Only Ivy inherits the host listeners declared on the base directive.
  if (
    !(CvaDirective as typeof CvaDirective & { ɵdir?: unknown }).ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in CvaDirective).toBe(false);
    });

    return;
  }

  it('uses the child setter called by a base host expression', () => {
    TestBed.configureTestingModule({
      declarations: [ChildSetterDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input childSetter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ChildSetterDirective);
    ngMocks.trigger(element, 'focus');
    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(ngMocks.get(element, ChildSetterDirective).edits).toBe(1);
  });

  it('uses the listener installed by an inherited host expression', () => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input inheritedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    ngMocks.trigger(element, 'keydown');

    // The inherited handler normalizes an edit on the child input.
    element.nativeElement.value = ' first ';
    ngMocks.trigger(element, 'input');
    expect(control.value).toBe('first');
    expect(accessor.edits).toBe(1);

    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(2);
    expect(control.untouched).toBe(true);
  });
});
