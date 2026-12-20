import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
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
  standalone: false,
})
class EditorDirective implements ControlValueAccessor, AfterViewInit {
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly element = inject(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    const input: HTMLInputElement = this.element.nativeElement;
    const edit = this.renderer.listen(input, 'input', () =>
      this.onChange(input.value.trim()),
    );
    const blur = this.renderer.listen(input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
    this.destroyRef.onDestroy(() => {
      edit();
      blur();
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.element.nativeElement.value = value;
  }
}

/**
 * One DestroyRef callback closes over both renderer cleanup functions.
 * Check that change trims and commits once, touch only blurs, and destruction
 * removes the two listeners even though the accessor stores neither function.
 */
describe('ng-mocks-change:grouped destroy', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits the native edit and removes both listeners on destroy', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    const editor = ngMocks.findInstance(EditorDirective);
    expect(editor.blurs).toBe(1);
    fixture.destroy();
    ngMocks.trigger(input, 'blur');
    expect(editor.blurs).toBe(1);
  });

  it('commits one normalized edit through ngMocks.change', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const values: string[] = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value!),
    );
    ngMocks.change('input', ' next ');
    subscription.unsubscribe();
    expect(values).toEqual(['next']);
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });

  it('touches the control without changing its value', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.touch('input');
    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });
});
