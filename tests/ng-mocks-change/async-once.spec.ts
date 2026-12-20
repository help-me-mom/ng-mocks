import {
  AfterViewInit,
  Directive,
  ElementRef,
  inject,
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
  selector: 'input[asyncOnce]',
  standalone: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: OnceDirective,
      multi: true,
    },
  ],
})
class OnceDirective implements ControlValueAccessor, AfterViewInit {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public remove?: () => void;
  private readonly input: HTMLInputElement =
    inject(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.remove = this.renderer.listen(
      this.input,
      'input',
      () => this.onChange(this.input.value.trim()),
      { once: true },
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
  }
}

/**
 * A one-time renderer listener can remain recorded after the browser removes it.
 * Only the first edit must be trimmed. The second must use the direct callback.
 */
describe('ng-mocks-change:async once', () => {
  it('releases the async listener after its first edit', async () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [OnceDirective],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input asyncOnce [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    ngMocks.change('input', ' second ');
    expect(control.value).toBe(' second ');
  });
});
