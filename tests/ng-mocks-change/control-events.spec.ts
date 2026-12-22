import { Directive, HostListener } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  ValueChangeEvent,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button[eventToggle]',
  standalone: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EventToggleDirective,
      multi: true,
    },
  ],
})
class EventToggleDirective implements ControlValueAccessor {
  public onChange: (value: boolean) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public value = false;

  @HostListener('click')
  public toggle(): void {
    this.value = !this.value;
    this.onChange(this.value);
  }

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: boolean): void {
    this.value = value;
  }
}

/**
 * A parent can use a single stream for value and state changes.
 * A preview installed on the first edit must wait for a real blur.
 */
describe('ng-mocks-change:control events', () => {
  it('keeps a ValueChangeEvent subscriber separate from the click handler', () => {
    TestBed.configureTestingModule({
      declarations: [EventToggleDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl(false);
    let blurs = 0;
    const preview = () => {
      blurs += 1;
    };
    const changes = control.events.subscribe(event => {
      if (event instanceof ValueChangeEvent) {
        const element = ngMocks.find<HTMLButtonElement>('button');
        element.nativeElement.addEventListener('blur', preview);
      }
    });
    MockRender(
      '<button type="button" eventToggle [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');

    ngMocks.click(button);
    expect(control.value).toBe(true);
    ngMocks.touch(button);
    expect(control.touched).toBe(true);
    expect(blurs).toBe(0);
    ngMocks.trigger(button, 'blur');
    expect(blurs).toBe(1);

    button.nativeElement.removeEventListener('blur', preview);
    changes.unsubscribe();
  });
});
