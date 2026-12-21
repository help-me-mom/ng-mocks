import { TestBed } from '@angular/core/testing';
import {
  FormControl,
  FormControlDirective,
  ReactiveFormsModule,
} from '@angular/forms';

import { isMockOf, MockModule, MockRender, ngMocks } from 'ng-mocks';

/**
 * A mocked FormControlDirective can leave the input enabled when its real control is disabled.
 * Skip focus, edits and touches until the control is enabled.
 * Check the control again if a focus handler disables it.
 */
describe('ng-mocks-change:disabled binding', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [MockModule(ReactiveFormsModule)],
    }),
  );

  it('uses the disabled state of the real control passed to a mocked binding', () => {
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    let focuses = 0;
    MockRender('<input [formControl]="control" (focus)="record()">', {
      control,
      record: () => {
        focuses += 1;
      },
    });
    const input = ngMocks.find('input');
    expect(
      isMockOf(
        ngMocks.get(input, FormControlDirective),
        FormControlDirective,
      ),
    ).toBe(true);

    ngMocks.change(input, 'ignored');
    ngMocks.touch(input);
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    expect(focuses).toBe(0);

    control.enable();
    ngMocks.change(input, 'next');
    ngMocks.touch(input);
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });

  it('checks the control again after a mocked binding receives focus', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input [formControl]="control" (focus)="control.disable()">',
      { control },
    );

    ngMocks.change('input', 'ignored');
    expect(control.disabled).toBe(true);
    expect(control.value).toBe('initial');

    control.enable();
    ngMocks.touch('input');
    expect(control.disabled).toBe(true);
    expect(control.untouched).toBe(true);
  });
});
