import { Component, ElementRef, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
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
  selector: 'composite-editor',
  ['standalone' as never]: false,
  host: {
    '(focus)': 'editor.nativeElement.focus()',
    '(focusout)': 'onTouched()',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" />',
})
class EditorComponent implements ControlValueAccessor {
  @ViewChild('editor', {} as never) public editor?: ElementRef;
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
      useExisting: GroupComponent,
      multi: true,
    },
  ],
  selector: 'editor-group',
  ['standalone' as never]: false,
  host: {
    '(focusin)': 'inside = true',
    '(focusout)': 'leave()',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" />',
})
class GroupComponent implements ControlValueAccessor {
  public inside = false;
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public leave(): void {
    if (this.inside) {
      this.inside = false;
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
    this.value = value;
  }
}

/**
 * The host forwards focus to the inner editor. Only focusout bubbles back.
 * The accessor must receive one touch to commit a pending edit.
 */
describe('ng-mocks-touch:focusout', () => {
  const template = `
    <div (focusout)="events.push($event.type)">
      <composite-editor [formControl]="control"
        (focus)="events.push($event.type)"
        (blur)="events.push($event.type)">
      </composite-editor>
    </div>
  `;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent, GroupComponent],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a pending edit through the host focusout listener', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(EditorComponent);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      element.componentInstance,
    );
    const values: Array<string | null> = [];
    control.valueChanges.subscribe(value => values.push(value));

    ngMocks.change(EditorComponent, 'updated');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    expect(events).toEqual([]);

    ngMocks.touch(EditorComponent);

    expect(events).toEqual(['focus', 'blur', 'focusout']);
    expect(values).toEqual(['updated']);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('sends a named touch through the host without creating an edit', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const events: string[] = [];
    MockRender(template, { control, events });

    ngMocks.touch(EditorComponent, 'onTouched');

    expect(events).toEqual(['focus', 'blur', 'focusout']);
    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('releases an editor that was already focused without a second touch', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template + '<input id="next" />', { control, events });
    const editor = ngMocks.find(
      'composite-editor input',
    ).nativeElement;
    editor.focus();
    expect(document.activeElement === editor).toBe(true);

    ngMocks.touch(EditorComponent);
    expect(control.touched).toBe(true);
    expect(document.activeElement === editor).toBe(false);
    expect(events).toEqual(['focus', 'blur', 'focusout']);

    control.markAsUntouched();
    ngMocks.find('#next').nativeElement.focus();
    expect(control.untouched).toBe(true);
    expect(events).toEqual(['focus', 'blur', 'focusout']);
  });

  it('releases the first editor before touching its sibling', () => {
    const first = new FormControl('first');
    const second = new FormControl('second');
    const events: string[] = [];
    MockRender(
      `<div (focusout)="events.push($event.type)">
        <composite-editor [formControl]="first"></composite-editor>
        <composite-editor [formControl]="second"></composite-editor>
      </div>`,
      { first, second, events },
    );
    const editors = ngMocks.findAll(EditorComponent);
    const inputs = ngMocks.findAll('input');

    ngMocks.touch(editors[0]);
    expect(first.touched).toBe(true);
    expect(second.untouched).toBe(true);
    expect(events).toEqual(['focusout']);
    expect(document.activeElement === inputs[0].nativeElement).toBe(
      false,
    );

    // A delayed native focusout would touch the first control again.
    first.markAsUntouched();
    ngMocks.touch(editors[1]);
    expect(first.untouched).toBe(true);
    expect(second.touched).toBe(true);
    expect(events).toEqual(['focusout', 'focusout']);
    expect(document.activeElement === inputs[1].nativeElement).toBe(
      false,
    );
  });

  it('releases a focused group host with one blur and one focusout', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<div (focusout)="events.push($event.type)">
        <editor-group tabindex="0" [formControl]="control"
          (blur)="events.push($event.type)"></editor-group>
      </div>
      <input id="next" />`,
      { control, events },
    );
    const host: HTMLElement =
      ngMocks.find(GroupComponent).nativeElement;
    host.focus();
    expect(document.activeElement === host).toBe(true);

    ngMocks.touch(GroupComponent);
    expect(document.activeElement === host).toBe(false);
    expect(control.touched).toBe(true);
    expect(events).toEqual(['blur', 'focusout']);

    // Moving to the next control must not notify the parent again.
    control.markAsUntouched();
    ngMocks.find('#next').nativeElement.focus();
    expect(control.untouched).toBe(true);
    expect(events).toEqual(['blur', 'focusout']);
  });

  it('leaves focus outside the group alone', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<input #other (blur)="events.push($event.type)" />
       <editor-group [formControl]="control" (focus)="other.focus()"></editor-group>`,
      { control, events },
    );

    ngMocks.touch(GroupComponent);

    expect(events).toEqual([]);
    expect(control.touched).toBe(true);
  });

  it('enters a group before its focusout listener reports a touch', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const events: string[] = [];
    MockRender(
      `<div (focusin)="events.push($event.type)" (focusout)="events.push($event.type)">
        <editor-group [formControl]="control"></editor-group>
      </div>`,
      { control, events },
    );

    ngMocks.change(GroupComponent, 'updated');
    ngMocks.touch(GroupComponent);

    expect(events).toEqual(['focusin', 'focusout']);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('keeps the events sent by an inner input on focus and blur', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<div (focusin)="events.push($event.type)" (focusout)="events.push($event.type)">
        <editor-group [formControl]="control"></editor-group>
      </div>`,
      { control, events },
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const host: HTMLElement =
      ngMocks.find(GroupComponent).nativeElement;
    host.addEventListener('focus', () => input.focus());
    host.addEventListener('blur', () => input.blur());

    ngMocks.touch(GroupComponent);

    expect(events).toEqual(['focusin', 'focusout']);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('keeps focus and blur for an input with an unrelated focusout observer', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<input [formControl]="control"
        (focus)="events.push($event.type)"
        (blur)="events.push($event.type)"
        (focusout)="events.push($event.type)" />`,
      { control, events },
    );

    ngMocks.touch('input');

    expect(events).toEqual(['focus', 'blur']);
    expect(control.touched).toBe(true);
  });
});
