import { Component, Directive, NgModule } from '@angular/core';
import {
  ControlValueAccessor,
  DefaultValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: CustomDirective,
    },
  ],
  selector: 'custom',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CustomDirective implements ControlValueAccessor {
  public registerOnChange = () => undefined;
  public registerOnTouched = () => undefined;
  public setDisabledState = () => undefined;
  public writeValue = () => undefined;
}

@Component({
  selector: 'target-ng-mocks-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <input data-testid="inputControl" [formControl]="myControl" />
    <custom [formControl]="myControl"></custom>
  `,
})
class TargetComponent {
  public readonly myControl = new FormControl();
}

@NgModule({
  declarations: [TargetComponent, CustomDirective],
  exports: [TargetComponent],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

// checking how normal form works
describe('ng-mocks-touch:real', () => {
  beforeEach(() => MockBuilder(TargetComponent).keep(TargetModule));

  it('touches a native input with listeners registered outside Angular', () => {
    MockRender('<input value="initial" />');
    const input = ngMocks.find<HTMLInputElement>('input');
    const events: string[] = [];
    input.nativeElement.addEventListener('focus', () =>
      events.push('focus'),
    );
    input.nativeElement.addEventListener('input', () =>
      events.push('input'),
    );
    input.nativeElement.addEventListener('blur', () =>
      events.push('blur'),
    );

    ngMocks.touch(input);

    expect(events).toEqual(['focus', 'blur']);
    expect(input.nativeElement.value).toBe('initial');
  });

  it('correctly touches CVA', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const valueAccessorEl = ngMocks.find([
      'data-testid',
      'inputControl',
    ]);

    // normal touch
    expect(component.myControl.touched).toEqual(false);
    ngMocks.touch(valueAccessorEl);
    expect(component.myControl.touched).toEqual(true);
  });
});

// a mock version should behavior similarly but via our own interface
describe('ng-mocks-touch:mock', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent)
      .keep(TargetModule)
      .mock(DefaultValueAccessor),
  );

  it('skips the mocked accessor until the input is enabled', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.myControl;
    const input = ngMocks.find<HTMLInputElement>('input');
    input.nativeElement.disabled = true;

    ngMocks.touch(input);
    expect(control.untouched).toBe(true);

    input.nativeElement.disabled = false;
    ngMocks.touch(input);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('skips the mocked touch when focus disables the input', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.myControl;
    const input = ngMocks.find<HTMLInputElement>('input');
    input.nativeElement.addEventListener('focus', () => {
      input.nativeElement.disabled = true;
    });

    ngMocks.touch(input);
    expect(input.nativeElement.disabled).toBe(true);
    expect(control.untouched).toBe(true);
  });

  it('correctly touches CVA', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const valueAccessorEl = ngMocks.find([
      'data-testid',
      'inputControl',
    ]);

    // normal touch
    expect(component.myControl.touched).toEqual(false);
    ngMocks.touch(valueAccessorEl);
    expect(component.myControl.touched).toEqual(true);
  });

  it('throws on bad element', () => {
    const element = MockRender(TargetComponent).point;
    try {
      ngMocks.touch(element);
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        'Cannot find ControlValueAccessor on the element',
      );
    }
  });

  it('keeps unknown CVA diagnostics readable when symbol callbacks are present', () => {
    MockRender(TargetComponent);
    const valueAccessorEl = ngMocks.find('custom');
    const member = Symbol('unrelated-callback');
    let calls = 0;
    Object.assign(ngMocks.get(valueAccessorEl, CustomDirective), {
      [member]: () => {
        calls += 1;
      },
      customCallback: () => {
        calls += 1;
      },
    });

    try {
      ngMocks.touch(valueAccessorEl);
      fail('an error expected');
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain(
        'Unsupported type of ControlValueAccessor',
      );
      expect(message).toContain(
        "please ensure it has 'onTouched' method",
      );
      expect(message).toContain('Possible Names:');
      expect(message).toContain('customCallback');
      expect(message).not.toContain(String(member));
    }
    expect(calls).toBe(0);
  });
});
