import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaComponent,
    },
  ],
  selector: 'cva-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ touches }}',
})
class CvaComponent implements ControlValueAccessor {
  public touches = 0;
  public onTouched: () => void = () => undefined;

  public registerOnChange() {}

  public registerOnTouched(callback: () => void) {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
  }

  public writeValue() {}
}

@Component({
  selector: 'target-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<cva-on-push-touch [formControl]="control"></cva-on-push-touch>',
})
class TargetComponent {
  public readonly control = new FormControl('initial');
}

describe('ng-mocks-touch:on-push-accessor', () => {
  it('renders the touch callback state on the next check', () => {
    TestBed.configureTestingModule({
      declarations: [CvaComponent, TargetComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(TargetComponent);
    const control = fixture.point.componentInstance.control;
    const child = ngMocks.find(CvaComponent);
    expect(ngMocks.formatText(child)).toBe('0');

    // This accessor has no blur listener. Only the registered callback runs.
    ngMocks.touch(child);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(ngMocks.get(child, CvaComponent).touches).toBe(1);
    expect(ngMocks.formatText(child)).toBe('0');

    fixture.detectChanges();
    expect(ngMocks.formatText(child)).toBe('1');
  });
});
