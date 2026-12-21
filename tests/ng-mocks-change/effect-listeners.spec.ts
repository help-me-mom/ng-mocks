import {
  Directive,
  effect,
  ElementRef,
  Injectable,
  Renderer2,
  signal,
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
class InputObserver {
  public edits = 0;

  public constructor(element: ElementRef, renderer: Renderer2) {
    effect(onCleanup => {
      const remove = renderer.listen(
        element.nativeElement,
        'input',
        () => {
          this.edits += 1;
        },
      );
      onCleanup(remove);
    });
  }
}

@Directive({
  providers: [
    InputObserver,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[rendererControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor {
  public readonly listening = signal(true);
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    public readonly observer: InputObserver,
  ) {
    this.input = element.nativeElement;
    effect(onCleanup => {
      if (!this.listening()) {
        return;
      }
      const removeInput = renderer.listen(this.input, 'input', () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
      const removeBlur = renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        this.onTouched();
      });
      onCleanup(() => {
        removeInput();
        removeBlur();
      });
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
}

/**
 * An injected observer and the accessor can both install listeners through effects.
 * Compare edits and touches with native events while the accessor listens.
 * Once only the observer remains, use the accessor callbacks.
 */
describe('ng-mocks-change:effect listeners', () => {
  const template =
    '<input rendererControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits the same normalized edit as native input and blur', async () => {
    const native = new FormControl('initial', { updateOn: 'blur' });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input rendererControl [formControl]="native" />' + template,
      { native, control },
    );
    await fixture.whenStable();
    const [reference, element] = ngMocks.findAll(CvaDirective);
    const input: HTMLInputElement = reference.nativeElement;
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    input.value = ' next ';
    input.dispatchEvent(new Event('input'));
    expect(native.value).toBe('initial');
    input.dispatchEvent(new Event('blur'));
    expect(native.value).toBe('next');
    expect(native.touched).toBe(true);

    ngMocks.change(element, ' next ');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(control.value).toBe(native.value);
    expect(control.touched).toBe(native.touched);
    expect(control.dirty).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
    expect(accessor.observer.edits).toBe(1);
  });

  it('touches the accessor through the effect without editing it', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the callbacks when only the injected observer still listens', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);
    accessor.listening.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch('input');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(0);
    expect(accessor.observer.edits).toBe(0);
    ngMocks.trigger('input', 'input');
    expect(accessor.observer.edits).toBe(1);
  });
});
