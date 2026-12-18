import { CommonModule } from '@angular/common';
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
  NG_VALUE_ACCESSOR,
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

class CallbackAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(): void {}
}

describe('ng-mocks-change:renderer-inject', () => {
  it('dispatches events before using explicit callbacks on an accessor returned by inject', () => {
    const accessor = new CallbackAccessor();
    const events: string[] = [];
    let removeInput: () => void = () => undefined;
    let removeBlur: () => void = () => undefined;
    @Directive({
      selector: 'input[injectedWriter]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () => {
            const element = inject(ElementRef).nativeElement;
            const renderer = inject(Renderer2);
            removeInput = renderer.listen(element, 'input', () => {
              events.push('input');
            });
            removeBlur = renderer.listen(element, 'blur', () => {
              events.push('blur');
            });
            return inject(CallbackAccessor);
          },
        },
      ],
    })
    class InjectedWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [InjectedWriterDirective],
      imports: [ReactiveFormsModule],
      providers: [{ provide: CallbackAccessor, useValue: accessor }],
    });
    const control = new FormControl('initial');
    MockRender('<input injectedWriter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(InjectedWriterDirective);
    expect(element.providerTokens.indexOf(CallbackAccessor)).toBe(-1);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(events).toEqual(['input', 'blur']);
    events.length = 0;

    // The factory returns an existing accessor without listing it in deps.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);

    ngMocks.trigger(element, 'input');
    ngMocks.trigger(element, 'blur');
    removeInput();
    removeBlur();
    expect(events).toEqual(['input', 'blur']);
  });

  it('dispatches events before using explicit callbacks on an accessor injected from a parent directive', () => {
    const accessor = new CallbackAccessor();
    const events: string[] = [];
    let removeInput: () => void = () => undefined;
    let removeBlur: () => void = () => undefined;
    @Directive({
      selector: '[writerParent]',
      standalone: false,
      providers: [{ provide: CallbackAccessor, useValue: accessor }],
    })
    class WriterParentDirective {}

    @Directive({
      selector: 'input[parentWriter]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () => {
            const element = inject(ElementRef).nativeElement;
            const renderer = inject(Renderer2);
            removeInput = renderer.listen(element, 'input', () => {
              events.push('input');
            });
            removeBlur = renderer.listen(element, 'blur', () => {
              events.push('blur');
            });
            return inject(CallbackAccessor);
          },
        },
      ],
    })
    class ParentWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [WriterParentDirective, ParentWriterDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender(
      '<div writerParent><input parentWriter [formControl]="control" /></div>',
      { control },
    );
    const parent = ngMocks.find(WriterParentDirective);
    const element = ngMocks.find(ParentWriterDirective);
    expect(ngMocks.get(parent, CallbackAccessor)).toBe(accessor);
    expect(element.providerTokens.indexOf(CallbackAccessor)).toBe(-1);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(events).toEqual(['input', 'blur']);
    events.length = 0;

    // The parent supplies the callbacks. The input factory only observes native events.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);

    ngMocks.trigger(element, 'input');
    ngMocks.trigger(element, 'blur');
    removeInput();
    removeBlur();
    expect(events).toEqual(['input', 'blur']);
  });

  it('dispatches events before using explicit callbacks on an accessor injected across an embedded view', () => {
    const accessor = new CallbackAccessor();
    const events: string[] = [];
    let removeInput: () => void = () => undefined;
    let removeBlur: () => void = () => undefined;
    @Directive({
      selector: '[writerParent]',
      standalone: false,
      providers: [{ provide: CallbackAccessor, useValue: accessor }],
    })
    class WriterParentDirective {}

    @Directive({
      selector: 'input[embeddedWriter]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () => {
            const element = inject(ElementRef).nativeElement;
            const renderer = inject(Renderer2);
            removeInput = renderer.listen(element, 'input', () => {
              events.push('input');
            });
            removeBlur = renderer.listen(element, 'blur', () => {
              events.push('blur');
            });
            return inject(CallbackAccessor);
          },
        },
      ],
    })
    class EmbeddedWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [WriterParentDirective, EmbeddedWriterDirective],
      imports: [CommonModule, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender(
      '<div writerParent><input *ngIf="true" embeddedWriter [formControl]="control" /></div>',
      { control },
    );
    const parent = ngMocks.find(WriterParentDirective);
    const element = ngMocks.find(EmbeddedWriterDirective);
    expect(ngMocks.get(parent, CallbackAccessor)).toBe(accessor);
    expect(element.providerTokens.indexOf(CallbackAccessor)).toBe(-1);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(events).toEqual(['input', 'blur']);
    events.length = 0;

    // The accessor comes from outside the view that ngIf creates for the input.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);

    ngMocks.trigger(element, 'input');
    ngMocks.trigger(element, 'blur');
    removeInput();
    removeBlur();
    expect(events).toEqual(['input', 'blur']);
  });

  it('dispatches events before using the explicit callback on a locally injected accessor', () => {
    const accessor = new CallbackAccessor();
    let inputs = 0;
    let removeInput: () => void = () => undefined;
    @Directive({
      selector: 'input[localWriter]',
      standalone: false,
      providers: [
        { provide: CallbackAccessor, useValue: accessor },
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () => {
            const element = inject(ElementRef).nativeElement;
            removeInput = inject(Renderer2).listen(
              element,
              'input',
              () => {
                inputs += 1;
              },
            );
            return inject(CallbackAccessor);
          },
        },
      ],
    })
    class LocalWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [LocalWriterDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input localWriter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(LocalWriterDirective);
    expect(ngMocks.get(element, CallbackAccessor)).toBe(accessor);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(inputs).toBe(1);
    inputs = 0;

    // The local provider resolves on the input without consulting the module injector.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(inputs).toBe(0);

    ngMocks.trigger(element, 'input');
    removeInput();
    expect(inputs).toBe(1);
  });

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
