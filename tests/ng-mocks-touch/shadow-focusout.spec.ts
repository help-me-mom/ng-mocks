import {
  Component,
  ElementRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorComponent,
      multi: true,
    },
  ],
  selector: 'shadow-editor',
  ['standalone' as never]: false,
  encapsulation: ViewEncapsulation.ShadowDom,
  host: {
    '(focus)': 'editor.nativeElement.focus()',
    '(focusout)': 'onTouched()',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" />',
})
class EditorComponent implements ControlValueAccessor {
  @ViewChild('editor', { static: false }) public editor?: ElementRef;
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.value = value;
  }
}

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: PlainEditorComponent,
      multi: true,
    },
  ],
  selector: 'composite-editor',
  ['standalone' as never]: false,
  host: {
    '(focus)': 'focusEditor()',
    '(focusout)': 'onTouched()',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" />',
})
class PlainEditorComponent implements ControlValueAccessor {
  @ViewChild('editor', { static: false }) public editor?: ElementRef;
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public focusEditor(): void {
    this.editor!.nativeElement.focus();
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.value = value;
  }
}

@Component({
  selector: 'shadow-parent',
  ['standalone' as never]: false,
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <div (focusout)="events.push($event.type)">
      <composite-editor
        [formControl]="control"
        (blur)="events.push($event.type)"
      ></composite-editor>
    </div>
    <input id="next" />
  `,
})
class ParentComponent {
  public readonly control = new FormControl('initial');
  public readonly events: string[] = [];
}

/**
 * The document reports the host while the shadow root reports the input.
 * A touch must release the input and send one focusout across the boundary.
 */
describe('ng-mocks-touch:shadow focusout', () => {
  it('releases the inner editor before focus moves to another control', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<div (focusout)="events.push($event.type)">
        <shadow-editor [formControl]="control"
          (blur)="events.push($event.type)"></shadow-editor>
      </div>
      <input id="next" />`,
      { control, events },
    );
    const host: HTMLElement =
      ngMocks.find(EditorComponent).nativeElement;
    const root = host.shadowRoot!;
    const input = root.querySelector('input')!;
    input.focus();
    expect(document.activeElement === host).toBe(true);
    expect(root.activeElement === input).toBe(true);

    ngMocks.touch(EditorComponent);
    expect(control.touched).toBe(true);
    expect(document.activeElement === host).toBe(false);
    expect(root.activeElement).toBeNull();
    expect(events).toEqual(['blur', 'focusout']);

    control.markAsUntouched();
    ngMocks.find('#next').nativeElement.focus();
    expect(control.untouched).toBe(true);
    expect(events).toEqual(['blur', 'focusout']);
  });

  it('releases a plain editor inside a parent shadow root', () => {
    TestBed.configureTestingModule({
      declarations: [ParentComponent, PlainEditorComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(ParentComponent);
    const { control, events } = fixture.point.componentInstance;
    const host: HTMLElement = fixture.point.nativeElement;
    const root = host.shadowRoot!;
    const input = root.querySelector('input')!;
    input.addEventListener('focus', () => events.push('focus'));

    // The document sees the parent while focus is on the editor's input.
    ngMocks.touch(PlainEditorComponent);
    expect(control.touched).toBe(true);
    expect(root.activeElement).toBeNull();
    expect(events).toEqual(['focus', 'blur', 'focusout']);

    control.markAsUntouched();
    const next = root.querySelector<HTMLInputElement>('#next')!;
    next.focus();
    expect(root.activeElement === next).toBe(true);
    expect(control.untouched).toBe(true);
    expect(events).toEqual(['focus', 'blur', 'focusout']);
  });
});
