import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import {
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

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

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'parent-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <cva-on-push-touch [formControl]="control"></cva-on-push-touch>
    <span>{{ control.value }} {{ control.touched }}</span>
  `,
})
class ParentComponent {
  public readonly control = new FormControl('initial', {
    updateOn: 'blur',
  });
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

  it('renders the touched state of a mocked form binding on the next check', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(CvaComponent), ParentComponent],
      imports: [MockModule(ReactiveFormsModule)],
    });
    const fixture = MockRender(ParentComponent);
    const control = fixture.point.componentInstance.control;
    const state = ngMocks.find('span');
    expect(ngMocks.formatText(state)).toBe('initial false');

    ngMocks.touch(CvaComponent);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.formatText(state)).toBe('initial false');

    fixture.detectChanges();
    expect(ngMocks.formatText(state)).toBe('initial true');
  });

  it('renders a pending edit committed by the mock touch callback', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(CvaComponent), ParentComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(ParentComponent);
    const control = fixture.point.componentInstance.control;
    const state = ngMocks.find('span');

    // Finish the change check so it cannot hide a missing touch notification.
    ngMocks.change(CvaComponent, 'updated');
    fixture.detectChanges();
    expect(control.value).toBe('initial');
    expect(ngMocks.formatText(state)).toBe('initial false');

    ngMocks.touch(CvaComponent);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('updated');
    expect(ngMocks.formatText(state)).toBe('initial false');

    fixture.detectChanges();
    expect(ngMocks.formatText(state)).toBe('updated true');
  });
});
