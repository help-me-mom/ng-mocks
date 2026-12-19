import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  FormsModule,
  NgModel,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[editor]' })
class EditorDirective {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
  @Output() public readonly touch = new EventEmitter<void>();
}

@Directive({ selector: '[plainEditor]' })
class PlainEditorDirective {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
}

describe('ng-mocks-change:container model', () => {
  it('dispatches the host blur when the editor has no touch output', () => {
    TestBed.configureTestingModule({
      imports: [PlainEditorDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const blurs: string[] = [];
    MockRender(
      `<div class="editor" tabindex="0" plainEditor [formControl]="control"
        (blur)="blurs.push('blur'); control.markAsTouched()"></div>`,
      { blurs, control },
    );

    ngMocks.touch('.editor');
    expect(blurs).toEqual(['blur']);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('lets Angular apply pending touches at form submission', () => {
    TestBed.configureTestingModule({
      imports: [PlainEditorDirective, ReactiveFormsModule],
    });
    const name = new FormControl('initial', { updateOn: 'submit' });
    const fixture = MockRender(
      '<form [formGroup]="form"><ng-container #group plainEditor formControlName="name"></ng-container></form>',
      { form: new FormGroup({ name }) },
    );
    const group = ngMocks.reveal(fixture, '#group');
    ngMocks.change(group, 'next');
    ngMocks.touch(group);
    expect(name.touched).toBe(false);
    expect(name.value).toBe('initial');

    ngMocks.trigger('form', 'submit');
    expect(name.touched).toBe(true);
    expect(name.value).toBe('next');
  });

  it('touches the named control when the editor has no touch output', () => {
    TestBed.configureTestingModule({
      imports: [PlainEditorDirective, ReactiveFormsModule],
    });
    const form = new FormGroup({ name: new FormControl('initial') });
    const fixture = MockRender(
      '<div [formGroup]="form"><ng-container #group plainEditor formControlName="name"></ng-container></div>',
      { form },
    );
    const group = ngMocks.reveal(fixture, '#group');
    ngMocks.change(group, 'next');
    expect(form.controls.name.value).toBe('next');
    expect(form.controls.name.touched).toBe(false);
    ngMocks.touch(group);
    expect(form.controls.name.touched).toBe(true);
    expect(form.controls.name.value).toBe('next');
  });

  it('touches the template-driven control without editing its value', async () => {
    TestBed.configureTestingModule({
      imports: [PlainEditorDirective, FormsModule],
    });
    const fixture = MockRender(
      '<ng-container #group plainEditor [(ngModel)]="name"></ng-container>',
      { name: 'initial' },
    );
    await fixture.whenStable();
    const group = ngMocks.reveal(fixture, '#group');
    const control = ngMocks.get(group, NgModel).control;
    ngMocks.touch(group);
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(false);
    expect(control.value).toBe('initial');
  });

  it('leaves an unrelated touchedChange output alone', () => {
    @Directive({ selector: '[legacyEditor]' })
    class LegacyEditorDirective extends PlainEditorDirective {
      @Output() public readonly touchedChange =
        new EventEmitter<boolean>();
    }

    TestBed.configureTestingModule({
      imports: [LegacyEditorDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<ng-container #group legacyEditor [formControl]="control"></ng-container>',
      { control },
    );
    const group = ngMocks.reveal(fixture, '#group');
    const touches: boolean[] = [];
    ngMocks
      .get(group, LegacyEditorDirective)
      .touchedChange.subscribe(value => touches.push(value));

    ngMocks.touch(group);
    expect(touches).toEqual([]);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('touches the control without looking for DOM listeners on a container', () => {
    TestBed.configureTestingModule({
      imports: [PlainEditorDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<ng-container #group plainEditor [formControl]="control"></ng-container>',
      { control },
    );
    const group = ngMocks.reveal(fixture, '#group');
    ngMocks.touch(group);
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(false);
    expect(control.value).toBe('initial');
  });

  it('commits the pending value through the touch output', () => {
    TestBed.configureTestingModule({
      imports: [EditorDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<ng-container #group editor [formControl]="control"></ng-container>',
      { control },
    );
    const group = ngMocks.reveal(fixture, '#group');
    const editor = ngMocks.get(group, EditorDirective);
    expect(editor.value).toBe('initial');

    ngMocks.change(group, 'next');
    expect(control.value).toBe('initial');
    expect(control.touched).toBe(false);
    ngMocks.touch(group);
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
  });
});
