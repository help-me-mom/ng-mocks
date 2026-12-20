import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { disabled, form, FormField } from '@angular/forms/signals';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'disabled-signal-editor',
  standalone: true,
  imports: [FormField],
  template: '<input [formField]="fields.name" />',
})
class EditorComponent {
  public readonly model = signal({ name: 'initial' });
  public readonly locked = signal(true);
  public readonly fields = form(this.model, path => {
    disabled(path.name, () => this.locked());
  });
}

/**
 * A mocked FormField can leave the host enabled while the field is disabled.
 * Check that change and touch preserve the value and state for real and mocked bindings.
 * After the field is enabled, both operations must reach it through the mock.
 */
describe('ng-mocks-change:disabled signal field', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ imports: [EditorComponent] }),
  );

  it('leaves a disabled real field unchanged', () => {
    const editor =
      MockRender(EditorComponent).point.componentInstance;
    expect(
      ngMocks.find<HTMLInputElement>('input').nativeElement.disabled,
    ).toBe(true);

    ngMocks.change('input', 'ignored');
    ngMocks.touch('input');
    expect(editor.model().name).toBe('initial');
    expect(editor.fields.name().dirty()).toBe(false);
    expect(editor.fields.name().touched()).toBe(false);
  });

  it('honors the current disabled state when FormField is mocked', () => {
    TestBed.overrideComponent(EditorComponent, {
      remove: { imports: [FormField] },
      add: { imports: [MockDirective(FormField)] },
    });
    const editor =
      MockRender(EditorComponent).point.componentInstance;
    expect(editor.fields.name().disabled()).toBe(true);

    ngMocks.change('input', 'ignored');
    ngMocks.touch('input');
    expect(editor.model().name).toBe('initial');
    expect(editor.fields.name().dirty()).toBe(false);
    expect(editor.fields.name().touched()).toBe(false);

    editor.locked.set(false);
    ngMocks.change('input', 'accepted');
    ngMocks.touch('input');
    expect(editor.model().name).toBe('accepted');
    expect(editor.fields.name().dirty()).toBe(true);
    expect(editor.fields.name().touched()).toBe(true);
  });
});
