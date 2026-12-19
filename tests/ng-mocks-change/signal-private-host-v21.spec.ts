import {
  Component,
  Directive,
  EventEmitter,
  Input,
  model,
  Output,
  reflectComponentType,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField } from '@angular/forms/signals';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({})
class EditorDirective {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
  @Output() public readonly touchedChange =
    new EventEmitter<boolean>();
}

@Component({
  selector: 'field-shell',
  hostDirectives: [EditorDirective],
  template: '',
})
class ShellComponent {}

@Component({
  imports: [FormField, ShellComponent],
  template: '<field-shell [formField]="fields.name" />',
})
class TargetComponent {
  public readonly data = model({ name: 'initial' });
  public readonly fields = form(this.data);
}

describe('ng-mocks-change:signal private host v21', () => {
  // Only the compiled Angular 21 suite selects a private host directive.
  if (!reflectComponentType(TargetComponent)?.outputs.length) {
    it('needs compiled model metadata', () => {
      expect(true).toBeTruthy();
    });

    return;
  }

  it('uses the editor selected by the field even without a public host alias', () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const target =
      MockRender(TargetComponent).point.componentInstance;
    const host = ngMocks.find(ShellComponent);
    const editor = ngMocks.get(host, EditorDirective);
    expect(editor.value).toBe('initial');
    editor.valueChange.emit('direct');
    expect(target.data().name).toBe('direct');

    ngMocks.change(host, 'next');
    expect(target.data().name).toBe('next');
    expect(target.fields.name().touched()).toBe(false);
    ngMocks.touch(host);
    expect(target.fields.name().touched()).toBe(true);
  });
});
