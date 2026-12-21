import {
  AfterViewInit,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Input,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent } from 'rxjs';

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
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement =
    inject(ElementRef).nativeElement;
  @Input() public destroyRef!: DestroyRef;

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    fromEvent(this.input, 'input')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
    fromEvent(this.input, 'blur')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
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
}

@Component({
  selector: 'editor-session',
  standalone: false,
  template:
    '<input id="left" editorControl [destroyRef]="destroyRef" [formControl]="left" />' +
    '<input id="right" editorControl [destroyRef]="destroyRef" [formControl]="right" />',
})
class EditorSessionComponent {
  public readonly destroyRef = inject(DestroyRef);
  public readonly left = new FormControl('initial', {
    updateOn: 'blur',
  });
  public readonly right = new FormControl('initial', {
    updateOn: 'blur',
  });
}

/**
 * Two editors can use the same parent DestroyRef for their subscriptions.
 * Check that only the second control receives its edit and blur.
 * Parent teardown must stop both handlers on the saved input.
 */
describe('ng-mocks-change:shared DestroyRef', () => {
  it('commits through the second control and stops both handlers on parent teardown', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective, EditorSessionComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(EditorSessionComponent);
    await fixture.whenStable();
    const { left, right } = fixture.point.componentInstance;
    const second = ngMocks.get(
      ngMocks.find('#right'),
      EditorDirective,
    );
    const input =
      ngMocks.find<HTMLInputElement>('#right').nativeElement;
    ngMocks.change('#right', ' next ');
    expect(right.value).toBe('next');
    expect(right.touched).toBe(true);
    expect(left.value).toBe('initial');
    expect(left.touched).toBe(false);
    fixture.destroy();
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(second.edits).toBe(1);
    expect(second.blurs).toBe(1);
  });
});
