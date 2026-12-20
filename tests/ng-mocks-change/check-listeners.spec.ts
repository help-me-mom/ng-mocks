import {
  AfterContentChecked,
  AfterViewChecked,
  Directive,
  DoCheck,
  ElementRef,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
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
  selector: 'input[rendererControl]',
  ['standalone' as never]: false,
})
class CvaDirective
  implements
    ControlValueAccessor,
    DoCheck,
    AfterContentChecked,
    AfterViewChecked,
    OnDestroy
{
  public editEvent?: 'input' | 'change';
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
  ) {
    this.input = element.nativeElement;
  }

  public ngDoCheck(): void {
    if (this.editEvent !== 'input' || this.removeInput) {
      return;
    }
    this.removeInput = this.renderer.listen(
      this.input,
      'input',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
  }

  public ngAfterContentChecked(): void {
    if (this.editEvent !== 'change' || this.removeInput) {
      return;
    }
    this.removeInput = this.renderer.listen(
      this.input,
      'change',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
  }

  public ngAfterViewChecked(): void {
    if (!this.editEvent || this.removeBlur) {
      return;
    }
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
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

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
    if (this.removeBlur) {
      this.removeBlur();
    }
  }
}

@Directive({
  selector: 'input[siblingListener]',
  ['standalone' as never]: false,
})
class SiblingDirective implements DoCheck, OnDestroy {
  public edits = 0;
  private removeInput?: () => void;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public ngDoCheck(): void {
    if (!this.removeInput) {
      this.removeInput = this.renderer.listen(
        this.element.nativeElement,
        'input',
        () => {
          this.edits += 1;
        },
      );
    }
  }

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
  }
}

/**
 * A later change detection pass can install input, change or blur listeners.
 * Check the handlers added during directive, content and view checks.
 * An input listener on a sibling must leave the accessor callback in use.
 */
describe('ng-mocks-change:check listeners', () => {
  const template =
    '<input rendererControl siblingListener [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective, SiblingDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits one normalized edit through listeners installed on a later check', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');
    accessor.editEvent = 'input';
    fixture.detectChanges();

    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
    expect(ngMocks.get(element, SiblingDirective).edits).toBe(1);
  });

  it('uses the change listener installed after checking content', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    const accessor = ngMocks.findInstance(CvaDirective);
    accessor.editEvent = 'change';
    fixture.detectChanges();

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('touches the control through the blur listener installed after checking the view', () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    const accessor = ngMocks.findInstance(CvaDirective);
    accessor.editEvent = 'input';
    fixture.detectChanges();

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the accessor callback when only the sibling listens', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const sibling = ngMocks.findInstance(SiblingDirective);

    ngMocks.change('input', ' next ');

    expect(control.value).toBe(' next ');
    expect(control.untouched).toBe(true);
    expect(sibling.edits).toBe(0);
    ngMocks.trigger('input', 'input');
    expect(sibling.edits).toBe(1);
  });
});
