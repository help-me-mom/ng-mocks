import {
  Component,
  Directive,
  forwardRef,
  Optional,
  Self,
  VERSION,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import {
  isMockControlValueAccessor,
  MockBuilder,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'actual-empty',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ActualEmptyComponent {}

@Component({
  selector: 'actual-injection',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ActualInjectionComponent implements ControlValueAccessor {
  protected value: any;

  public constructor(@Self() @Optional() ngControl: NgControl) {
    if (ngControl) {
      ngControl.valueAccessor = this;
    }
  }

  public registerOnChange(fn: any): void {
    this.change = fn;
  }

  public registerOnTouched(fn: any): void {
    this.touch = fn;
  }

  public writeValue(obj: any): void {
    this.value = obj;
  }

  protected change: any = () => undefined;
  protected touch: any = () => undefined;
}

@Component({
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ActualTokenComponent),
    },
  ],
  selector: 'actual-token',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ActualTokenComponent implements ControlValueAccessor {
  protected value: any;

  public registerOnChange(fn: any): void {
    this.change = fn;
  }

  public registerOnTouched(fn: any): void {
    this.touch = fn;
  }

  public writeValue(obj: any): void {
    this.value = obj;
  }

  protected change: any = () => undefined;
  protected touch: any = () => undefined;
}

@Directive({
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ActualTokenDirective),
    },
  ],
  selector: '[actualToken]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ActualTokenDirective implements ControlValueAccessor {
  protected value: any;

  public registerOnChange(fn: any): void {
    this.change = fn;
  }

  public registerOnTouched(fn: any): void {
    this.touch = fn;
  }

  public writeValue(obj: any): void {
    this.value = obj;
  }

  protected change: any = () => undefined;
  protected touch: any = () => undefined;
}

// @see https://github.com/help-me-mom/ng-mocks/issues/157
describe('issue-157:real', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      declarations: [
        ActualEmptyComponent,
        ActualInjectionComponent,
        ActualTokenComponent,
        ActualTokenDirective,
      ],
      imports: [ReactiveFormsModule],
    }).compileComponents(),
  );

  it('does not throw on both declarations of valueAccessor', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-empty formControlName="field" actualToken></actual-empty>
          <actual-injection formControlName="field"></actual-injection>
          <actual-token formControlName="field"></actual-token>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws on mix of NG_VALUE_ACCESSOR declarations', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-token formControlName="field" actualToken></actual-token>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });

  it('does not throw when component does not provide NG_VALUE_ACCESSOR', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-injection formControlName="field" actualToken></actual-injection>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws when NG_VALUE_ACCESSOR is not provided', () => {
    if (VERSION.full === '11.1.0') {
      // pending('11.1.0 has a bug');

      return;
    }

    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-empty formControlName="field"></actual-empty>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });

  it('does not throw when NG_VALUE_ACCESSOR is provided on a normal tag', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <div formControlName="field" actualToken></div>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws when NG_VALUE_ACCESSOR is not provided on a normal tag', () => {
    if (VERSION.full === '11.1.0') {
      // pending('11.1.0 has a bug');

      return;
    }

    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <div formControlName="field"></div>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });
});

// @see https://github.com/help-me-mom/ng-mocks/issues/157
describe('issue-157:mock', () => {
  beforeEach(() =>
    MockBuilder(ReactiveFormsModule)
      .mock(ActualEmptyComponent)
      .mock(ActualInjectionComponent)
      .mock(ActualTokenComponent)
      .mock(ActualTokenDirective),
  );

  it('leaves an unbound instance without a value accessor', () => {
    const fixture = MockRender(
      '<actual-injection></actual-injection>',
    );
    const unbound = ngMocks.findInstance(
      fixture,
      ActualInjectionComponent,
    );
    expect(isMockControlValueAccessor(unbound)).toBe(false);
  });

  it('identifies an injected value accessor per instance', () => {
    const fixture = MockRender(
      '<actual-injection></actual-injection><actual-injection [formControl]="control"></actual-injection>',
      { control: new FormControl() },
    );
    const instances = ngMocks.findInstances(
      fixture,
      ActualInjectionComponent,
    );
    expect(instances.length).toBe(2);
    expect(isMockControlValueAccessor(instances[1])).toBe(true);
    expect(isMockControlValueAccessor(instances[0])).toBe(false);
  });

  it('does not throw on both declarations of valueAccessor', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-empty formControlName="field" actualToken></actual-empty>
          <actual-injection formControlName="field"></actual-injection>
          <actual-token formControlName="field"></actual-token>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws on mix of NG_VALUE_ACCESSOR declarations', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-token formControlName="field" actualToken></actual-token>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });

  it('does not throw when component does not provide NG_VALUE_ACCESSOR', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-injection formControlName="field" actualToken></actual-injection>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws when NG_VALUE_ACCESSOR is not provided', () => {
    if (VERSION.full === '11.1.0') {
      // pending('11.1.0 has a bug');

      return;
    }

    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <actual-empty formControlName="field"></actual-empty>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });

  it('does not throw when NG_VALUE_ACCESSOR is provided on a normal tag', () => {
    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <div formControlName="field" actualToken></div>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).not.toThrow();
  });

  it('throws when NG_VALUE_ACCESSOR is not provided on a normal tag', () => {
    if (VERSION.full === '11.1.0') {
      // pending('11.1.0 has a bug');

      return;
    }

    expect(() =>
      MockRender(
        `
        <form [formGroup]="form">
          <div formControlName="field"></div>
        </form>
      `,
        {
          form: new FormGroup({
            field: new FormControl(),
          }),
        },
      ),
    ).toThrow();
  });
});
