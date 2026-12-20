import {
  Component,
  createComponent,
  createNgModule,
  Directive,
  ElementRef,
  EnvironmentInjector,
  NgModule,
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

/**
 * Dynamic editors can install persistent listeners before the control registers callbacks.
 * Check edits and blur in a component with its own module, an inserted view
 * and an editor created directly in a container.
 */
describe('ng-mocks-change:dynamic listeners', () => {
  it('uses the listeners of a component loaded with its own module', () => {
    @Component({
      standalone: false,
      selector: 'lazy-editor',
      template: '<input persistentControl [formControl]="control" />',
    })
    class LazyEditorComponent {
      public readonly control = new FormControl('initial');
    }

    @NgModule({
      declarations: [LazyEditorComponent],
      imports: [ReactiveFormsModule, PersistentDirective],
    })
    class EditorModule {}

    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    const ngModuleRef = createNgModule(
      EditorModule,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const editor = host.componentInstance.container.createComponent(
        LazyEditorComponent,
        { ngModuleRef },
      );
      editor.changeDetectorRef.detectChanges();
      const input = ngMocks.find(host, 'input');
      const accessor = ngMocks.get(input, PersistentDirective);
      expect(ngMocks.get(input, NgControl).valueAccessor).toBe(
        accessor,
      );
      ngMocks.change(input, ' next ');
      expect(editor.instance.control.value).toBe('next');
      expect(input.nativeElement.value).toBe(' next ');
      expect(accessor.blurs).toBe(1);
      host.destroy();
    } finally {
      ngModuleRef.destroy();
    }
  });

  it('uses the listeners of a separately created view inserted into a container', () => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    const editor = createComponent(EditorComponent, {
      environmentInjector: TestBed.inject(EnvironmentInjector),
    });
    host.componentInstance.container.insert(editor.hostView);
    editor.changeDetectorRef.detectChanges();
    const input = ngMocks.find(host, 'input');
    const accessor = ngMocks.get(input, PersistentDirective);
    expect(ngMocks.get(input, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(input, ' next ');
    expect(editor.instance.control.value).toBe('next');
    expect(input.nativeElement.value).toBe(' next ');
    expect(accessor.blurs).toBe(1);
    ngMocks.touch(input);
    expect(accessor.blurs).toBe(2);
  });

  it('uses the input listener in a dynamically created editor', () => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    const editor =
      host.componentInstance.container.createComponent(
        EditorComponent,
      );
    editor.changeDetectorRef.detectChanges();
    const input = ngMocks.find(host, 'input');
    const accessor = ngMocks.get(input, PersistentDirective);
    expect(ngMocks.get(input, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(input, ' next ');

    expect(editor.instance.control.value).toBe('next');
    expect(input.nativeElement.value).toBe(' next ');
    expect(accessor.blurs).toBe(1);
  });

  it('uses the blur listener in a dynamically created editor', () => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    const editor =
      host.componentInstance.container.createComponent(
        EditorComponent,
      );
    editor.changeDetectorRef.detectChanges();
    const input = ngMocks.find(host, 'input');

    ngMocks.touch(input);

    expect(ngMocks.get(input, PersistentDirective).blurs).toBe(1);
    expect(editor.instance.control.touched).toBe(true);
    expect(editor.instance.control.pristine).toBe(true);
    expect(editor.instance.control.value).toBe('initial');
  });
});
