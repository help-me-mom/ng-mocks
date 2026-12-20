import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Injectable,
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

@Injectable()
class ParentService {
  public readonly ref = inject(DestroyRef);
  public readonly register = this.ref.onDestroy;
}

@Directive({
  providers: [ParentService],
  selector: '[editorGroup]',
  standalone: false,
})
class GroupDirective {}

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
  public readonly group = inject(ParentService, { optional: true });
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly element = inject(ElementRef);
  private readonly renderer = inject(Renderer2);
  readonly #destroyRef = inject(DestroyRef);

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    const input: HTMLInputElement = this.element.nativeElement;
    this.#destroyRef.onDestroy(
      this.renderer.listen(input, 'input', () =>
        this.onChange(input.value.trim()),
      ),
    );
    this.#destroyRef.onDestroy(
      this.renderer.listen(input, 'blur', () => {
        this.blurs += 1;
        this.onTouched();
      }),
    );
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

  public onCleanup(callback: () => void): () => void {
    return this.#destroyRef.onDestroy(callback);
  }
}

/**
 * An ECMAScript private field hides the DestroyRef that owns the deferred listeners.
 * Compare change and touch with native blur. Check that edits commit once.
 * Preserve unrelated unregister callbacks and the parent service's own cleanup.
 */
describe('ng-mocks-change:private destroy', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits the native edit when DestroyRef holds the cleanup', async () => {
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
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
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

  it('keeps unrelated cleanup callbacks and their unregister function intact', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    let calls = 0;
    const unregister = accessor.onCleanup(() => {
      calls += 1;
    });
    accessor.onCleanup(() => {
      calls += 10;
    });
    unregister();
    fixture.destroy();
    expect(calls).toBe(10);
  });

  it('leaves the parent service cleanup alone when the editor first requests the service', async () => {
    TestBed.configureTestingModule({
      declarations: [GroupDirective],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<div editorGroup><input editorControl [formControl]="control" /></div>',
      { control },
    );
    await fixture.whenStable();
    const group = ngMocks.findInstance(EditorDirective).group!;
    expect(group.ref.onDestroy).toBe(group.register);
    let destroyed = false;
    group.ref.onDestroy(() => {
      destroyed = true;
    });
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(destroyed).toBe(false);
    fixture.destroy();
    expect(destroyed).toBe(true);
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
