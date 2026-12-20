/* eslint-disable unicorn/prefer-add-event-listener -- These cases exercise DOM event properties directly. */

import {
  Component,
  Directive,
  ElementRef,
  Inject,
  Injectable,
  InjectionToken,
  Optional,
  Self,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TrimAccessor implements ControlValueAccessor {
  private readonly input: HTMLInputElement;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
    this.input.oninput = () => this.onChange(this.input.value.trim());
    this.input.onblur = () => this.onTouched();
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

@Directive({
  selector: 'input[trimControl]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useClass: TrimAccessor,
      multi: true,
    },
  ],
})
class TrimDirective {}

@Directive({
  selector: 'input[trimAlias]',
  ['standalone' as never]: false,
  providers: [
    TrimAccessor,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: TrimAccessor,
      multi: true,
    },
  ],
})
class AliasDirective {}

@Directive({
  selector: 'input[trimFactory]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useFactory: (element: ElementRef) => new TrimAccessor(element),
      deps: [ElementRef],
      multi: true,
    },
  ],
})
class FactoryDirective {}

/**
 * The selected accessor can set event properties without declaring host listeners.
 * Check class, alias, factory and private multi providers.
 * The selected handlers must trim the edit and mark the control dirty and touched.
 */
describe('ng-mocks-change:accessor provider event properties', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TrimDirective, AliasDirective, FactoryDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the handlers installed by an accessor class', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimControl [formControl]="control" />', {
      control,
    });

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });

  it('uses the handlers installed by the target of an alias', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimAlias [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(AliasDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, TrimAccessor),
    );

    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });

  it('uses the handlers installed by a factory', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimFactory [formControl]="control" />', {
      control,
    });

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });

  it('uses the selected accessor from a private multi provider', () => {
    const parts = new InjectionToken<[object, TrimAccessor]>('parts');
    @Component({
      selector: 'input[privateTrim]',
      template: '',
      ['standalone' as never]: false,
      viewProviders: [
        { provide: parts, useValue: {}, multi: true },
        { provide: parts, useClass: TrimAccessor, multi: true },
      ],
    })
    class PrivateTrimComponent {
      public constructor(
        @Inject(parts)
        public readonly instances: [object, TrimAccessor],
        @Optional() @Self() control: NgControl,
      ) {
        // View Engine also compiles a host without a form binding.
        if (control) {
          control.valueAccessor = instances[1];
        }
      }
    }

    TestBed.configureTestingModule({
      declarations: [PrivateTrimComponent],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input privateTrim [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PrivateTrimComponent);
    const accessor = ngMocks.get(element, PrivateTrimComponent)
      .instances[1];
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });
});
