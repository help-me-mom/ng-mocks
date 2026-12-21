import {
  AfterViewInit,
  Directive,
  ElementRef,
  OnDestroy,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: 'input[editorControl]',
  ['standalone' as never]: false,
})
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private readonly edit = () =>
    this.onChange(this.input.value.trim());
  private readonly commit = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.input.addEventListener('input', this.edit);
    this.input.addEventListener('blur', this.commit);
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this.edit);
    this.input.removeEventListener('blur', this.commit);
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
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: HandlerDirective,
      multi: true,
    },
  ],
  selector: 'input[handlerControl]',
  ['standalone' as never]: false,
})
class HandlerDirective
  implements
    ControlValueAccessor,
    AfterViewInit,
    OnDestroy,
    EventListenerObject
{
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  protected readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.input.addEventListener('input', this);
    this.input.addEventListener('blur', this);
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this);
    this.input.removeEventListener('blur', this);
  }

  public handleEvent(event: Event): void {
    if (event.type === 'input') {
      this.onChange(this.input.value.trim());
    } else {
      this.blurs += 1;
      this.onTouched();
    }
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
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DelegateDirective,
      multi: true,
    },
  ],
  selector: 'input[delegateControl]',
  ['standalone' as never]: false,
})
class DelegateDirective
  extends HandlerDirective
  implements AfterViewInit, OnDestroy
{
  private readonly listener = {
    handleEvent: (event: Event) => this.handleEvent(event),
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.input.addEventListener('input', this.listener);
    this.input.addEventListener('blur', this.listener);
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this.listener);
    this.input.removeEventListener('blur', this.listener);
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: LateDirective,
      multi: true,
    },
  ],
  selector: 'input[lateControl]',
  ['standalone' as never]: false,
})
class LateDirective
  extends HandlerDirective
  implements AfterViewInit, OnDestroy
{
  private edit: () => void = () => undefined;

  public constructor(element: ElementRef) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    const normalize = await Promise.resolve((value: string) =>
      value.trim(),
    );
    this.edit = () => this.onChange(normalize(this.input.value));
    this.input.addEventListener('input', this.edit);
    this.input.addEventListener('blur', this);
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this.edit);
    this.input.removeEventListener('blur', this);
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorEventsDirective,
      multi: true,
    },
  ],
  selector: 'input[editorEvents]',
  ['standalone' as never]: false,
})
class EditorEventsDirective
  extends HandlerDirective
  implements AfterViewInit, OnDestroy
{
  private readonly listeners = {
    input: () => this.onChange(this.input.value.trim()),
    blur: () => {
      this.blurs += 1;
      this.onTouched();
    },
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.input.addEventListener('input', this.listeners.input);
    this.input.addEventListener('blur', this.listeners.blur);
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('input', this.listeners.input);
    this.input.removeEventListener('blur', this.listeners.blur);
  }
}

/**
 * Calling the accessor directly skips native listeners installed after view initialization.
 * Check late assignments, grouped handlers and objects that implement handleEvent.
 * An edit must reach blur once, while a touch must leave the control pristine.
 */
describe('ng-mocks-change:async native', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        EditorDirective,
        HandlerDirective,
        DelegateDirective,
        LateDirective,
        EditorEventsDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the pair of handlers stored together on the editor', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorEvents [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorEventsDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' first ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('first');
    expect(accessor.blurs).toBe(1);

    control.markAsUntouched();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(2);
  });

  it('touches the editor through its stored blur listener', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorEvents [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.findInstance(EditorEventsDirective).blurs).toBe(1);
  });

  it('dispatches both events to the accessor registered as the listener object', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input handlerControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(HandlerDirective).blurs).toBe(1);
  });

  it('uses the handler assigned after loading the editor', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input lateControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(LateDirective).blurs).toBe(1);
  });

  it('uses the listener object stored on the accessor', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input delegateControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(DelegateDirective).blurs).toBe(1);
  });

  it('uses the native handlers installed after the view initializes', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });

  it('touches the control through its blur listener', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });
});
