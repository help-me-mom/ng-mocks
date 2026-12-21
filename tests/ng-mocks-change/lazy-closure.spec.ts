import { CommonModule } from '@angular/common';
import {
  Directive,
  ElementRef,
  Injectable,
  Injector,
  OnDestroy,
  Self,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TrimAccessor implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  public writeValue: (value: string) => void;
  private readonly edit: () => void;
  private readonly remove: () => void;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly commit = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    const input: HTMLInputElement = element.nativeElement;
    this.writeValue = value => {
      input.value = value;
    };
    this.edit = () => {
      this.edits += 1;
      this.onChange(input.value.trim());
    };
    this.remove = () => {
      input.removeEventListener('input', this.edit);
      input.removeEventListener('blur', this.commit);
    };
    Promise.resolve().then(() => {
      input.addEventListener('input', this.edit);
      input.addEventListener('blur', this.commit);
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public ngOnDestroy(): void {
    this.remove();
  }
}

@Directive({
  providers: [TrimAccessor],
  selector: 'input[trimControl]',
  ['standalone' as never]: false,
})
class TrimDirective {
  public constructor(@Self() control: NgControl, injector: Injector) {
    control.valueAccessor = injector.get(TrimAccessor);
  }
}

/**
 * A lazy provider can capture its input in a closure while repeated views share a definition.
 * Check the selected factory accessor and change only the second repeated editor.
 * The first editor must receive neither an edit nor a blur.
 */
describe('ng-mocks-change:lazy accessor closure', () => {
  it('uses the selected accessor from a local factory provider', async () => {
    @Directive({
      providers: [
        {
          provide: TrimAccessor,
          useFactory: (element: ElementRef) =>
            new TrimAccessor(element),
          deps: [ElementRef],
        },
      ],
      selector: 'input[factoryControl]',
      ['standalone' as never]: false,
    })
    class FactoryDirective {
      public constructor(
        @Self() control: NgControl,
        accessor: TrimAccessor,
      ) {
        control.valueAccessor = accessor;
      }
    }

    TestBed.configureTestingModule({
      declarations: [FactoryDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input factoryControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(FactoryDirective);
    const accessor = element.injector.get(TrimAccessor);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('associates each local provider with the current repeated host', async () => {
    TestBed.configureTestingModule({
      declarations: [TrimDirective],
      imports: [CommonModule, ReactiveFormsModule],
    });
    const controls = [
      new FormControl('left', { updateOn: 'blur' }),
      new FormControl('right', { updateOn: 'blur' }),
    ];
    const fixture = MockRender(
      '<input *ngFor="let control of controls" trimControl [formControl]="control" />',
      { controls },
    );
    await fixture.whenStable();
    const elements = ngMocks.findAll(TrimDirective);
    const first = elements[0].injector.get(TrimAccessor);
    const second = elements[1].injector.get(TrimAccessor);
    expect(ngMocks.get(elements[1], NgControl).valueAccessor).toBe(
      second,
    );
    ngMocks.change(elements[1], ' next ');
    expect(controls[1].value).toBe('next');
    expect(controls[1].touched).toBe(true);
    expect(second.edits).toBe(1);
    expect(second.blurs).toBe(1);
    expect(controls[0].value).toBe('left');
    expect(controls[0].touched).toBe(false);
    expect(first.edits).toBe(0);
    expect(first.blurs).toBe(0);
  });
});
