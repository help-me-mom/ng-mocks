import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  ElementRef,
  Inject,
  Injectable,
  InjectionToken,
  OnDestroy,
  Optional,
  Renderer2,
  Self,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  DefaultValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TrimAccessor implements ControlValueAccessor, OnDestroy {
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private readonly removeInput: () => void;
  private readonly removeBlur: () => void;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(element: ElementRef, renderer: Renderer2) {
    this.input = element.nativeElement;
    this.removeInput = renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
    this.removeBlur = renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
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

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  selector: 'input[trimControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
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
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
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
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useFactory: (element: ElementRef, renderer: Renderer2) =>
        new TrimAccessor(element, renderer),
      deps: [ElementRef, Renderer2],
      multi: true,
    },
  ],
})
class FactoryDirective {}

describe('ng-mocks-change:renderer-provider', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TrimDirective, AliasDirective, FactoryDirective],
      imports: [CommonModule, ReactiveFormsModule],
    });
  });

  it('commits an edit through the listeners of a separate class provider', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(TrimDirective);
    const accessor = ngMocks.get(element, NgControl).valueAccessor;
    if (!(accessor instanceof TrimAccessor)) {
      throw new Error('Expected Angular to select TrimAccessor');
    }
    expect(element.nativeElement.value).toBe('initial');

    // The input listener trims only the model value. Blur commits the edit.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit through an alias to the local accessor service', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimAlias [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(AliasDirective);
    const accessor = ngMocks.get(element, TrimAccessor);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The service installs both listeners before the alias returns it.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit through a local service assigned directly to NgControl', () => {
    @Directive({
      selector: 'input[manualTrim]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [TrimAccessor],
    })
    class ManualTrimDirective {
      public constructor(
        @Self() control: NgControl,
        accessor: TrimAccessor,
      ) {
        control.valueAccessor = accessor;
      }
    }

    // Keep the default listeners without registering an accessor through the token.
    TestBed.configureTestingModule({
      declarations: [ManualTrimDirective],
    }).overrideDirective(DefaultValueAccessor, {
      set: { providers: [] },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input manualTrim [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ManualTrimDirective);
    const accessor = ngMocks.get(element, TrimAccessor);
    expect(element.providerTokens.indexOf(NG_VALUE_ACCESSOR)).toBe(
      -1,
    );
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit through a private accessor assigned directly to NgControl', () => {
    @Component({
      selector: 'input[viewTrim]',
      template: '',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      viewProviders: [TrimAccessor],
    })
    class ViewTrimComponent {
      public constructor(
        @Optional() @Self() control: NgControl,
        public readonly accessor: TrimAccessor,
      ) {
        if (control) {
          control.valueAccessor = accessor;
        }
      }
    }

    // Keep the default accessor on the input. Only the component sees the private service.
    TestBed.configureTestingModule({
      declarations: [ViewTrimComponent],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input viewTrim [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ViewTrimComponent);
    const accessor = ngMocks.get(element, ViewTrimComponent).accessor;
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('keeps the selected accessor listeners in a private multi provider', () => {
    const parts = new InjectionToken<[object, TrimAccessor]>('parts');
    @Component({
      selector: 'input[privateTrimParts]',
      template: '',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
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
        if (control) {
          control.valueAccessor = instances[1];
        }
      }
    }

    TestBed.configureTestingModule({
      declarations: [PrivateTrimComponent],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input privateTrimParts [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PrivateTrimComponent);
    const accessor = ngMocks.get(element, PrivateTrimComponent)
      .instances[1];
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit through two aliases to the local accessor service', () => {
    TestBed.overrideDirective(AliasDirective, {
      set: {
        providers: [
          TrimAccessor,
          { provide: 'trimAlias', useExisting: TrimAccessor },
          {
            provide: NG_VALUE_ACCESSOR,
            useExisting: 'trimAlias',
            multi: true,
          },
        ],
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input trimAlias [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(AliasDirective);
    const accessor = ngMocks.get(element, TrimAccessor);
    expect(element.injector.get('trimAlias')).toBe(accessor);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // View Engine resolves both aliases before it creates the accessor list.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('keeps the listeners of a factory provider on their own input', () => {
    const first = new FormControl('first', { updateOn: 'blur' });
    const second = new FormControl('second', { updateOn: 'blur' });
    MockRender(
      '<input *ngFor="let control of controls" trimFactory [formControl]="control" />',
      {
        controls: [first, second],
      },
    );
    const elements = ngMocks.findAll(FactoryDirective);

    ngMocks.change(elements[1], ' updated ');

    expect(second.value).toBe('updated');
    expect(second.touched).toBe(true);
    expect(first.value).toBe('first');
    expect(first.touched).toBe(false);
  });

  it('touches the control through the blur listener of a separate class provider', () => {
    const control = new FormControl('initial');
    MockRender('<input trimControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(TrimDirective);
    const accessor = ngMocks.get(element, NgControl).valueAccessor;
    if (!(accessor instanceof TrimAccessor)) {
      throw new Error('Expected Angular to select TrimAccessor');
    }

    ngMocks.touch(element);

    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});
