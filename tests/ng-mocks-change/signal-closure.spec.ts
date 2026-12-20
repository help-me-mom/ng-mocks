import {
  Component,
  Directive,
  ElementRef,
  Injectable,
  OnDestroy,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TrimAccessor implements ControlValueAccessor, OnDestroy {
  public writeValue: (value: string) => void;
  private readonly edit: () => void;
  private readonly remove: () => void;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly commit = () => this.onTouched();

  public constructor(element: ElementRef) {
    const input: HTMLInputElement = element.nativeElement;
    this.writeValue = value => {
      input.value = value;
    };
    this.edit = () => this.onChange(input.value.trim());
    this.remove = () => {
      input.removeEventListener('input', this.edit);
      input.removeEventListener('blur', this.commit);
    };
    Promise.resolve().then(() => {
      input.addEventListener('input', this.edit);
      input.addEventListener('blur', this.commit);
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public ngOnDestroy(): void {
    this.remove();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useClass: TrimAccessor,
      multi: true,
    },
  ],
  selector: 'input[trimControl]',
})
class TrimDirective {}

@Component({
  selector: 'target-ng-mocks-change-signal-closure',
  imports: [FormField, TrimDirective],
  template: '<input trimControl [formField]="f.name" />',
})
class TargetComponent {
  public readonly model = signal({ name: 'initial' });
  public readonly f = form(this.model);
}

/**
 * FormField can select a local accessor whose constructor captures the input.
 * The native listeners must trim the model value and mark the field dirty and touched.
 */
describe('ng-mocks-change:signal closure', () => {
  it('uses the listeners of a local accessor registered by FormField', async () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent);
    await fixture.whenStable();
    const component = fixture.point.componentInstance;
    ngMocks.change('input', ' next ');
    expect(component.model().name).toBe('next');
    expect(component.f.name().dirty()).toBe(true);
    expect(component.f.name().touched()).toBe(true);
  });
});
