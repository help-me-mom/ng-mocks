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
  selector: 'input[storedEditor]',
  ['standalone' as never]: false,
})
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public blurs = 0;
  protected readonly input: HTMLInputElement;
  protected edit: () => void = () => undefined;
  private commit: () => void = () => undefined;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    const edit = () => this.onChange(this.input.value.trim());
    const commit = () => {
      this.blurs += 1;
      this.onTouched();
    };
    this.input.addEventListener('input', edit);
    this.input.addEventListener('blur', commit);
    this.edit = edit;
    this.commit = commit;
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
      useExisting: NormalizingDirective,
      multi: true,
    },
  ],
  selector: 'input[normalizingEditor]',
  ['standalone' as never]: false,
})
class NormalizingDirective
  extends EditorDirective
  implements AfterViewInit
{
  public constructor(element: ElementRef) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    const normalize = await Promise.resolve((value: string) =>
      value.trim(),
    );
    this.edit = () => this.onChange(normalize(this.input.value));
    this.input.addEventListener('input', this.edit);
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
  selector: 'input[delegatedEditor]',
  ['standalone' as never]: false,
})
class DelegateDirective
  extends EditorDirective
  implements AfterViewInit, OnDestroy
{
  private listener?: EventListenerObject;

  public constructor(element: ElementRef) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    const normalize = await Promise.resolve((value: string) =>
      value.trim(),
    );
    this.listener = {
      handleEvent: () => this.onChange(normalize(this.input.value)),
    };
    this.input.addEventListener('input', this.listener);
  }

  public ngOnDestroy(): void {
    if (this.listener) {
      this.input.removeEventListener('input', this.listener);
    }
  }
}

/**
 * A custom accessor can save its native listeners for teardown after registering them.
 * Both helpers must use those listeners even when registration finishes asynchronously.
 */
describe('ng-mocks-change:stored native listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        EditorDirective,
        NormalizingDirective,
        DelegateDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('normalizes the edit and commits it on blur', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input storedEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });

  it('uses the stored blur listener without editing the value', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input storedEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.findInstance(EditorDirective).blurs).toBe(1);
  });

  it('ignores unrelated listeners after the editor disconnects before the first edit', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input storedEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    editor.ngOnDestroy();

    // The accessor still holds both callbacks. Neither is registered.
    let calls = 0;
    const observe = () => {
      calls += 1;
    };
    input.addEventListener('input', observe);
    input.addEventListener('blur', observe);
    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(control.untouched).toBe(true);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(calls).toBe(0);
    expect(editor.blurs).toBe(0);
    input.removeEventListener('input', observe);
    input.removeEventListener('blur', observe);
    expect(input.removeEventListener).toBe(
      HTMLInputElement.prototype.removeEventListener,
    );
  });

  it('treats a saved listener object as one registration', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input delegatedEditor [formControl]="control" />',
      { control },
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let previews = 0;
    input.addEventListener('input', () => {
      previews += 1;
    });
    await fixture.whenStable();
    ngMocks.findInstance(DelegateDirective).ngOnDestroy();

    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(previews).toBe(0);
    ngMocks.trigger(input, 'input');
    expect(previews).toBe(1);
  });

  it('distinguishes an earlier preview from a callback saved before registration', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input normalizingEditor [formControl]="control" />',
      { control },
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let previews = 0;
    input.addEventListener('input', () => {
      previews += 1;
    });
    await fixture.whenStable();
    ngMocks.findInstance(NormalizingDirective).ngOnDestroy();

    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(previews).toBe(0);
    ngMocks.trigger(input, 'input');
    expect(previews).toBe(1);
  });

  it('leaves a parent preview registered before the editor resumes idle after disconnect', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input storedEditor [formControl]="control" />',
      { control },
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let previews = 0;
    input.addEventListener('input', () => {
      previews += 1;
    });
    await fixture.whenStable();
    ngMocks.findInstance(EditorDirective).ngOnDestroy();

    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(previews).toBe(0);
    ngMocks.trigger(input, 'input');
    expect(previews).toBe(1);
  });

  it('leaves a preview added immediately after the editor disconnects out of the setup group', async () => {
    const control = new FormControl('initial');
    MockRender('<input storedEditor [formControl]="control" />', {
      control,
    });
    // Both continuations can run before the listener group reaches its cleanup microtask.
    await Promise.resolve();
    const editor = ngMocks.findInstance(EditorDirective);
    editor.ngOnDestroy();
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let previews = 0;
    input.addEventListener('input', () => {
      previews += 1;
    });

    ngMocks.change('input', ' direct ');
    expect(control.value).toBe(' direct ');
    expect(previews).toBe(0);
    ngMocks.trigger(input, 'input');
    expect(previews).toBe(1);
  });

  it('removes both listeners after a native edit', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input storedEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' first ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('first');
    expect(editor.blurs).toBe(1);

    editor.ngOnDestroy();
    control.markAsUntouched();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe(' second ');
    expect(control.untouched).toBe(true);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(editor.blurs).toBe(1);
  });
});
