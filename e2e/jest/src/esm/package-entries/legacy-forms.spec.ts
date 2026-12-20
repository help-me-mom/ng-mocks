import {
  AfterViewInit,
  Directive,
  ElementRef,
  inject,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';
import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: 'input[editor]', standalone: true })
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  private readonly input: HTMLInputElement =
    inject(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private onChange: (value: string) => void = () => undefined;
  private removeInput?: () => void;

  public constructor() {
    inject(NgControl, { self: true }).valueAccessor = this;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(): void {}

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public ngOnDestroy(): void {
    this.removeInput?.();
  }
}

/**
 * Legacy runtimes can have WeakMap without WeakSet.
 * Load the package in that environment and exercise delayed form listeners.
 */
describe('package entries:legacy forms', () => {
  it('tracks async listeners with the Angular 5 ES5 collections', async () => {
    TestBed.configureTestingModule({
      imports: [EditorDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editor [formControl]="control" />',
      { control },
      false,
    );
    const descriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'WeakSet',
    )!;
    try {
      Object.defineProperty(globalThis, 'WeakSet', {
        value: undefined,
      });
      fixture.detectChanges();
      await fixture.whenStable();
      ngMocks.change('input', ' next ');
    } finally {
      Object.defineProperty(globalThis, 'WeakSet', descriptor);
    }
    expect(control.value).toBe('next');
  });
});
