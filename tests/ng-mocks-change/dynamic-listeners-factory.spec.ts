import {
  Component,
  ComponentFactoryResolver,
  Directive,
  ElementRef,
  OnDestroy,
  OnInit,
  Renderer2,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: PersistentDirective,
      multi: true,
    },
  ],
  selector: 'input[persistentControl]',
  standalone: true,
})
class PersistentDirective
  implements ControlValueAccessor, OnInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private readonly removeInput: () => void;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
    this.removeInput = renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public ngOnInit(): void {
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }

  // Angular can replace the callbacks while the same listeners stay active.
  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Component({
  standalone: true,
  selector: 'dynamic-editor',
  imports: [ReactiveFormsModule, PersistentDirective],
  template: '<input persistentControl [formControl]="control" />',
})
class EditorComponent {
  public readonly control = new FormControl('initial');
}

@Component({
  standalone: true,
  selector: 'editor-host',
  template: '<ng-container #outlet></ng-container>',
})
class HostComponent {
  @ViewChild('outlet', { read: ViewContainerRef })
  public container!: ViewContainerRef;
}

// ComponentFactoryResolver is available through Angular 21.
/**
 * A component factory can create the editor after the host view initializes.
 * Check that touch reaches the selected accessor and preserves the pristine state.
 * An edit must trim the model value while retaining the original text in the input.
 */
describe('ng-mocks-change:dynamic listeners factory', () => {
  it('observes controls in a component created from its factory', () => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    const factory = TestBed.inject(
      ComponentFactoryResolver,
    ).resolveComponentFactory(EditorComponent);
    const editor =
      host.componentInstance.container.createComponent(factory);
    editor.changeDetectorRef.detectChanges();
    const input = ngMocks.find(host, 'input');
    const accessor = ngMocks.get(input, PersistentDirective);
    expect(ngMocks.get(input, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.touch(input);
    expect(accessor.blurs).toBe(1);
    expect(editor.instance.control.touched).toBe(true);
    expect(editor.instance.control.pristine).toBe(true);

    ngMocks.change(input, ' next ');
    expect(editor.instance.control.value).toBe('next');
    expect(input.nativeElement.value).toBe(' next ');
    expect(accessor.blurs).toBe(2);
  });
});
