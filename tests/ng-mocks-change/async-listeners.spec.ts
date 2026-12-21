import {
  AfterViewInit,
  Directive,
  ElementRef,
  OnDestroy,
  Renderer2,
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
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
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

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.removeInput = this.renderer.listen(
      this.input,
      'input',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
    if (this.removeBlur) {
      this.removeBlur();
    }
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CallbackDirective,
      multi: true,
    },
  ],
  selector: 'input[callbackControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CallbackDirective
  implements ControlValueAccessor, AfterViewInit
{
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(): void {}

  public ngAfterViewInit(): Promise<void> {
    return Promise.resolve();
  }
}

/**
 * Renderer listeners installed after an await can be missed or attributed to a sibling.
 * Compare edits and touches with native input and blur on the selected control.
 * Removing its listeners must restore direct callbacks.
 */
describe('ng-mocks-change:async listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective, CallbackDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('lets a synchronous sibling keep its own input behavior', async () => {
    const first = new FormControl('first');
    const second = new FormControl('second');
    const fixture = MockRender(
      '<input editorControl [formControl]="first" /><input [formControl]="second" />',
      { first, second },
    );
    await fixture.whenStable();
    ngMocks.change(ngMocks.findAll('input')[1], ' second ');
    expect(first.value).toBe('first');
    expect(second.value).toBe(' second ');
  });

  it('does not claim an unrelated listener on another async control', async () => {
    const first = new FormControl('first');
    const second = new FormControl('second');
    const fixture = MockRender(
      '<input editorControl [formControl]="first" /><input callbackControl [formControl]="second" />',
      { first, second },
    );
    await fixture.whenStable();
    const element = ngMocks.find('input[callbackControl]');
    const renderer = element.injector.get(Renderer2);
    let calls = 0;
    const dispose = renderer.listen(
      element.nativeElement,
      'input',
      () => {
        calls += 1;
      },
    );
    try {
      ngMocks.change('input[editorControl]', ' edited ');
      ngMocks.change(element, ' unchanged ');
      expect(first.value).toBe('edited');
      expect(second.value).toBe(' unchanged ');
      expect(second.touched).toBe(false);
      expect(calls).toBe(0);
    } finally {
      dispose();
    }
  });

  it('commits a native edit on blur after async setup', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('commits the same edit through ngMocks.change', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the registered blur listener before any edit', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('falls back to the callback after the editor removes its listeners', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    accessor.ngOnDestroy();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe(' second ');
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });
});
