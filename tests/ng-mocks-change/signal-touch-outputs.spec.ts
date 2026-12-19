import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import {
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'shared-editor',
  template: '{{ value }}',
})
class EditorComponent {
  @Input() public value = '';
  @Input() public touched = false;
  @Output() public readonly valueChange = new EventEmitter<string>();
  // The control supports both forms of the signal forms touch notification.
  @Output() public readonly touch = new EventEmitter<void>();
  @Output() public readonly touchedChange =
    new EventEmitter<boolean>();
}

@Component({
  imports: [FormField, EditorComponent],
  template: '<shared-editor [formField]="fields.name" />',
})
class TargetComponent {
  public readonly data = signal({ name: 'initial' });
  public readonly fields = form(this.data);
}

@Directive({ selector: '[editor]' })
class EditorDirective {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
  @Output() public readonly touch = new EventEmitter<void>();
  @Output() public readonly touchedChange =
    new EventEmitter<boolean>();
}

@Directive({ selector: '[valueOnly]' })
class ValueDirective {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
}

@Component({
  imports: [FormField, ValueDirective],
  template:
    '<ng-container #group valueOnly [formField]="fields.name"></ng-container>',
})
class ValueComponent {
  public readonly data = signal({ name: 'initial' });
  public readonly fields = form(this.data);
}

describe('ng-mocks-change:signal container without a touch output', () => {
  beforeEach(() =>
    MockBuilder(ValueComponent)
      .keep(FormField)
      .keep(ValueDirective)
      .keep(NG_MOCKS_ROOT_PROVIDERS),
  );

  it('reports the missing accessor without querying DOM listeners', () => {
    const fixture = MockRender(ValueComponent);
    const target = fixture.point.componentInstance;
    const group = ngMocks.reveal(fixture, '#group');
    ngMocks.change(group, 'next');
    expect(target.data().name).toBe('next');
    expect(() => ngMocks.touch(group)).toThrow(
      new Error(
        [
          'Cannot find ControlValueAccessor on the element.',
          'If it is a mock input with [formControlName],',
          'you need either to avoid mocking ReactiveFormsModule',
          'or to avoid accessing the control in such a way,',
          'because this tests ReactiveFormsModule instead of own implementation.',
        ].join(' '),
      ),
    );
    expect(target.fields.name().touched()).toBe(false);
  });
});

@Component({
  imports: [FormField, EditorDirective],
  template: `<ng-container
    #group
    editor
    [formField]="fields.name"
    (valueChange)="value = $event"
    (touchedChange)="touched = $event"
  ></ng-container>`,
})
class ContainerComponent {
  public readonly data = signal({ name: 'initial' });
  public readonly fields = form(this.data);
  public value = '';
  public touched = false;
}

describe('ng-mocks-change:signal touch on a container', () => {
  beforeEach(() =>
    MockBuilder(ContainerComponent)
      .keep(FormField)
      .keep(EditorDirective)
      .keep(NG_MOCKS_ROOT_PROVIDERS),
  );

  it('distinguishes the form subscription from container output listeners', () => {
    const fixture = MockRender(ContainerComponent);
    const target = fixture.point.componentInstance;
    ngMocks.touch(ngMocks.reveal(fixture, '#group'));

    expect(target.fields.name().touched()).toBe(true);
    expect(target.value).toBe('');
  });
});

@Component({
  imports: [FormField, EditorComponent],
  template: `<shared-editor
    [formField]="fields.name"
    (valueChange)="value = $event"
    (touchedChange)="touched = $event"
  />`,
})
class ListeningComponent {
  public readonly data = signal({ name: 'initial' });
  public readonly fields = form(this.data);
  public value = '';
  public touched = false;
}

describe('ng-mocks-change:signal touch with listeners', () => {
  beforeEach(() =>
    MockBuilder(ListeningComponent)
      .keep(FormField)
      .keep(EditorComponent)
      .keep(NG_MOCKS_ROOT_PROVIDERS),
  );

  it('uses the field subscription when the template also listens to outputs', () => {
    const target = MockRender(ListeningComponent).point
      .componentInstance;
    ngMocks.touch('shared-editor');

    expect(target.fields.name().touched()).toBe(true);
    expect(target.value).toBe('');
  });
});

describe('ng-mocks-change:signal touch outputs', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent)
      .keep(FormField)
      .keep(EditorComponent)
      .keep(NG_MOCKS_ROOT_PROVIDERS),
  );

  it('emits only the touch output connected to the field', () => {
    const fixture = MockRender(TargetComponent);
    const target = fixture.point.componentInstance;
    const editor = ngMocks.findInstance(EditorComponent);
    let touches = 0;
    editor.touch.subscribe(() => (touches += 1));
    editor.touchedChange.subscribe(() => (touches += 1));

    ngMocks.touch('shared-editor');
    fixture.detectChanges();

    expect(target.fields.name().touched()).toBe(true);
    expect(target.fields.name().dirty()).toBe(false);
    expect(target.data().name).toBe('initial');
    expect(touches).toBe(1);
  });
});
