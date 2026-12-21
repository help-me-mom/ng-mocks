import {
  DefaultValueAccessor,
  FormControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * A mocked default accessor can report a touch even when the button is disabled.
 * Skip the touch if focus disables the button. Once enabled, touch must leave it pristine.
 */
describe('ng-mocks-touch:disabled button', () => {
  beforeEach(() =>
    MockBuilder()
      .keep(ReactiveFormsModule)
      .mock(DefaultValueAccessor),
  );

  it('skips a mocked default accessor until the button is enabled', () => {
    const control = new FormControl('initial');
    MockRender(
      '<button ngDefaultControl [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    button.nativeElement.disabled = true;

    ngMocks.touch(button);
    expect(control.untouched).toBe(true);
    expect(control.pristine).toBe(true);

    button.nativeElement.disabled = false;
    ngMocks.touch(button);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('skips a mocked touch if the focus handler disables the button', () => {
    const control = new FormControl('initial');
    MockRender(
      '<button ngDefaultControl [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    button.nativeElement.addEventListener('focus', () => {
      button.nativeElement.disabled = true;
    });

    ngMocks.touch(button);
    expect(button.nativeElement.disabled).toBe(true);
    expect(control.untouched).toBe(true);
  });
});
