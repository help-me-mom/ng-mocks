import {
  Directive,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[manualControl]',
  standalone: false,
})
class ManualDirective
  implements ControlValueAccessor, OnInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement =
    inject(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly removeInput: () => void;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor() {
    // Direct registration leaves no provider or constructor parameter.
    inject(NgControl).valueAccessor = this;
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public ngOnInit(): void {
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }

  public registerOnChange = (callback: (value: string) => void) => {
    this.onChange = callback;
  };

  public registerOnTouched = (callback: () => void) => {
    this.onTouched = callback;
  };

  public writeValue = (value: string) => {
    this.input.value = value;
  };

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

describe('ng-mocks-change:renderer-inject', () => {
  it('commits an edit through a field accessor registered via inject(NgControl)', () => {
    TestBed.configureTestingModule({
      declarations: [ManualDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input manualControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ManualDirective);
    const accessor = ngMocks.get(element, ManualDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The constructor listener trims the edit. The ngOnInit listener commits it once.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });
});
