import { Component, Directive, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validator,
} from '@angular/forms';

import {
  isMockControlValueAccessor,
  isMockValidator,
  MockComponent,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ChildControl,
      multi: true,
    },
  ],
  selector: 'child-control',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ChildControl implements ControlValueAccessor {
  public registerOnChange(): void {}
  public registerOnTouched(): void {}
  public writeValue(): void {}
}

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ParentControl,
      multi: true,
    },
  ],
  selector: 'parent-control',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<child-control #child [formControl]="inner"></child-control>',
})
class ParentControl implements ControlValueAccessor {
  @ViewChild('child', {} as never) public child?: ChildControl;
  public readonly inner = new FormControl('child');
  public reads = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  // A real accessor can expose a nested control through its own public API.
  public get instance(): ChildControl | undefined {
    this.reads += 1;
    return this.child;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(): void {}
}

@Directive({
  providers: [
    {
      provide: NG_VALIDATORS,
      useExisting: LocalValidator,
      multi: true,
    },
  ],
  selector: '[localValidator]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LocalValidator implements Validator {
  public validate(): ValidationErrors | null {
    return null;
  }
}

describe('ng-mocks-change:accessor instance', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        ParentControl,
        MockComponent(ChildControl),
        MockDirective(LocalValidator),
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('connects a mocked validator without inspecting the real accessor', () => {
    const control = new FormControl('parent');
    MockRender(
      '<parent-control localValidator [formControl]="control"></parent-control>',
      { control },
    );
    const element = ngMocks.find(ParentControl);
    const parent = ngMocks.get(element, ParentControl);
    const validator = ngMocks.get(element, LocalValidator);

    expect(parent.reads).toBe(0);
    expect(isMockValidator(validator)).toBe(true);
    ngMocks.stubMember(validator, 'validate', () => ({
      local: true,
    }));
    control.setValue('changed');
    expect(control.errors).toEqual({ local: true });
  });

  it('keeps the mocked validator connected when a real validator has a target getter', () => {
    let reads = 0;
    @Directive({
      providers: [
        {
          provide: NG_VALIDATORS,
          useExisting: RealValidator,
          multi: true,
        },
      ],
      selector: '[realValidator]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class RealValidator implements Validator {
      public get target(): never {
        reads += 1;
        throw new Error('The target is not available during setup');
      }

      public validate(): ValidationErrors {
        return { real: true };
      }
    }

    TestBed.configureTestingModule({ declarations: [RealValidator] });
    const control = new FormControl('initial');
    MockRender(
      '<input realValidator localValidator [formControl]="control">',
      { control },
    );
    const validator = ngMocks.findInstance(LocalValidator);

    expect(reads).toBe(0);
    expect(isMockValidator(validator)).toBe(true);
    ngMocks.stubMember(validator, 'validate', () => ({
      local: true,
    }));
    control.setValue('changed');
    expect(control.errors).toEqual({ real: true, local: true });
  });

  it('changes the selected accessor without reading its instance getter', () => {
    const control = new FormControl('parent');
    MockRender(
      '<parent-control [formControl]="control"></parent-control>',
      {
        control,
      },
    );
    const element = ngMocks.find(ParentControl);
    const parent = ngMocks.get(element, ParentControl);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      parent,
    );
    expect(isMockControlValueAccessor(parent.child)).toBe(true);

    ngMocks.change(element, 'updated');

    expect(control.value).toBe('updated');
    expect(parent.reads).toBe(0);
    expect(parent.inner.value).toBe('child');
    expect(parent.inner.pristine).toBe(true);

    // The child's own proxy must still forward its registered callback.
    ngMocks.change(ChildControl, 'nested');
    expect(parent.inner.value).toBe('nested');
    expect(control.value).toBe('updated');
  });

  it('touches the selected accessor without touching its nested control', () => {
    const control = new FormControl('parent');
    MockRender(
      '<parent-control [formControl]="control"></parent-control>',
      {
        control,
      },
    );
    const element = ngMocks.find(ParentControl);
    const parent = ngMocks.get(element, ParentControl);

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(parent.reads).toBe(0);
    expect(parent.inner.untouched).toBe(true);

    ngMocks.touch(ChildControl);
    expect(parent.inner.touched).toBe(true);
    expect(parent.inner.pristine).toBe(true);
  });
});
