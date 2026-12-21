import {
  Directive,
  ElementRef,
  Input,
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
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  @Input('editEvent')
  public set eventName(name: string) {
    this.removeInput();
    this.removeInput = this.renderer.listen(this.input, name, () => {
      this.edits += 1;
      this.onChange(this.input.value.trim());
    });
  }

  @Input()
  public set touchEvent(name: string) {
    this.removeBlur();
    this.removeBlur = this.renderer.listen(this.input, name, () => {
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
    this.removeInput();
    this.removeBlur();
  }
}

/**
 * Bound setters can install or replace the accessor's renderer listeners.
 * Check one trimmed edit on blur, replacement after the event name changes
 * and a touch through the blur listener alone.
 */
describe('ng-mocks-change:input listeners', () => {
  const template =
    '<input rendererControl [editEvent]="eventName" touchEvent="blur" [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits the normalized edit once through the input and blur listeners', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, {
      control,
      eventName: 'input',
    });
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' next ');
    fixture.detectChanges();

    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the replacement listener after the bound event changes', () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, {
      control,
      eventName: 'change',
    });
    const accessor = ngMocks.findInstance(CvaDirective);
    fixture.componentInstance.eventName = 'input';
    fixture.detectChanges();

    ngMocks.change('input', ' updated ');

    expect(control.value).toBe('updated');
    expect(accessor.edits).toBe(1);
  });

  it('touches the accessor through the blur listener installed by its setter', () => {
    const control = new FormControl('initial');
    MockRender(template, { control, eventName: 'input' });
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(accessor.edits).toBe(0);
    expect(control.value).toBe('initial');
  });
});
