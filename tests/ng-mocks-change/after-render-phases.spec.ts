import {
  afterNextRender,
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
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;

  public constructor(element: ElementRef, renderer: Renderer2) {
    this.input = element.nativeElement;
    afterNextRender({
      earlyRead: () => this.input.name,
      write: name => {
        this.removeInput = renderer.listen(
          this.input,
          'input',
          () => {
            this.onChange(name + '=' + this.input.value.trim());
          },
        );
      },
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
  }
}

/**
 * Wrapping an afterNextRender phase can lose its return value.
 * The write phase must receive the name from earlyRead and use it in the emitted edit.
 */
describe('ng-mocks-change:after render phases', () => {
  it('passes the name read in the first phase to the input listener', async () => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input renderControl name="city" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();

    ngMocks.change('input', ' Paris ');

    expect(control.value).toBe('city=Paris');
  });
});
