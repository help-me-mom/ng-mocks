import {
  Component,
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
  NgControl,
  NgModel,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'forms-model-control',
  template: '{{ value }}',
})
class ValueControl {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
  @Output() public readonly touch = new EventEmitter<void>();
}

@Directive({})
class PrivateControl {
  @Input() public value = 'private';
  @Output() public readonly valueChange = new EventEmitter<string>();
  @Output() public readonly touch = new EventEmitter<void>();
}

@Directive({})
class HostedControl {
  @Input() public inner = '';
  @Output() public readonly innerChange = new EventEmitter<string>();
  @Output() public readonly notify = new EventEmitter<void>();
}

@Component({
  selector: 'hosted-model-control',
  template: '',
  hostDirectives: [
    {
      directive: HostedControl,
      inputs: ['inner: value'],
      outputs: ['innerChange: valueChange', 'notify: touch'],
    },
  ],
})
class HostedComponent {}

@Component({
  selector: 'hosted-value-control',
  template: '',
  hostDirectives: [
    {
      directive: HostedControl,
      inputs: ['inner: value'],
      outputs: ['innerChange: valueChange'],
    },
  ],
})
class HostedValueComponent {
  @Output() public readonly touch = new EventEmitter<void>();
}

@Component({
  selector: 'hosted-touch-control',
  template: '',
  hostDirectives: [
    { directive: HostedControl, outputs: ['notify: touch'] },
  ],
})
class HostedTouchComponent {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
}

@Directive({})
class CheckboxControl {
  @Input() public checked = false;
  @Output() public readonly checkedChange =
    new EventEmitter<boolean>();
}

describe('ng-mocks-change:forms-model-controls', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ValueControl, FormsModule, ReactiveFormsModule],
    }),
  );

  it('commits a pending reactive edit through the touch output', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<forms-model-control [formControl]="control" />',
      { control },
    );
    const child = ngMocks.find(ValueControl);
    const values: string[] = [];
    const touches: unknown[] = [];
    child.componentInstance.valueChange.subscribe(value =>
      values.push(value),
    );
    child.componentInstance.touch.subscribe(value =>
      touches.push(value),
    );

    // Angular connects the model outputs without a ControlValueAccessor.
    expect(ngMocks.get(child, NgControl).valueAccessor).toBeNull();
    expect(child.componentInstance.value).toBe('initial');
    ngMocks.change(child, 'updated');
    expect(values).toEqual(['updated']);
    expect(touches).toEqual([]);
    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    fixture.detectChanges();
    expect(touches).toEqual([undefined]);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);

    control.setValue('parent');
    fixture.detectChanges();
    expect(child.componentInstance.value).toBe('parent');
    expect(values).toEqual(['updated']);
  });

  it('uses the connected model outputs when the control shadows its constructor', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<forms-model-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(ValueControl);
    expect(child.componentInstance.value).toBe('initial');
    let reads = 0;
    Object.defineProperty(child.componentInstance, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    // A direct write to the FormControl would bypass the pending edit.
    ngMocks.change(child, 'updated');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(reads).toBe(0);
  });

  it('ignores a private host with the same model outputs', () => {
    TestBed.overrideComponent(ValueControl, {
      add: { hostDirectives: [PrivateControl] },
    });
    const control = new FormControl('initial');
    MockRender('<forms-model-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(ValueControl);
    const host = ngMocks.get(child, PrivateControl);
    const events: string[] = [];
    host.valueChange.subscribe(value => events.push(value));
    host.touch.subscribe(() => events.push('touch'));

    // The host directive precedes the component but exposes none of its bindings.
    expect(child.componentInstance.value).toBe('initial');
    expect(host.value).toBe('private');
    ngMocks.change(child, 'updated');
    expect(control.value).toBe('updated');
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);
  });

  it('uses the public aliases of an exposed host model', () => {
    TestBed.configureTestingModule({ imports: [HostedComponent] });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<hosted-model-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(HostedComponent);
    const host = ngMocks.get(child, HostedControl);
    const values: string[] = [];
    host.innerChange.subscribe(value => values.push(value));

    expect(host.inner).toBe('initial');
    ngMocks.change(child, 'updated');
    expect(values).toEqual(['updated']);
    expect(control.value).toBe('initial');

    ngMocks.touch(child);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('commits a hosted edit through the component touch output', () => {
    TestBed.configureTestingModule({
      imports: [HostedValueComponent],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<hosted-value-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(HostedValueComponent);
    const host = ngMocks.get(child, HostedControl);
    const events: string[] = [];
    host.innerChange.subscribe(value => events.push(value));
    host.notify.subscribe(() => events.push('private'));
    child.componentInstance.touch.subscribe(() =>
      events.push('touch'),
    );

    expect(host.inner).toBe('initial');
    ngMocks.change(child, 'updated');
    expect(events).toEqual(['updated']);
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    expect(events).toEqual(['updated', 'touch']);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('commits a component edit through the exposed host touch output', () => {
    TestBed.configureTestingModule({
      imports: [HostedTouchComponent],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<hosted-touch-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(HostedTouchComponent);
    const host = ngMocks.get(child, HostedControl);
    const events: string[] = [];
    child.componentInstance.valueChange.subscribe(value =>
      events.push(value),
    );
    host.notify.subscribe(() => events.push('touch'));

    expect(child.componentInstance.value).toBe('initial');
    ngMocks.change(child, 'updated');
    expect(events).toEqual(['updated']);
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    expect(events).toEqual(['updated', 'touch']);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('prefers the component value over an exposed host checkbox', () => {
    TestBed.overrideComponent(ValueControl, {
      add: {
        hostDirectives: [
          {
            directive: CheckboxControl,
            inputs: ['checked'],
            outputs: ['checkedChange'],
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender('<forms-model-control [formControl]="control" />', {
      control,
    });
    const child = ngMocks.find(ValueControl);
    const host = ngMocks.get(child, CheckboxControl);
    const values: string[] = [];
    const checks: boolean[] = [];
    child.componentInstance.valueChange.subscribe(value =>
      values.push(value),
    );
    host.checkedChange.subscribe(value => checks.push(value));

    // Angular selects the component's model before checking exposed hosts.
    expect(child.componentInstance.value).toBe('initial');
    ngMocks.change(child, 'updated');

    expect(values).toEqual(['updated']);
    expect(checks).toEqual([]);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
  });

  it('updates both ngModel and its underlying control', async () => {
    const fixture = MockRender(
      '<forms-model-control [(ngModel)]="name" />',
      { name: 'initial' },
    );
    await fixture.whenStable();
    fixture.detectChanges();
    const child = ngMocks.find(ValueControl);
    const model = ngMocks.get(child, NgModel);
    expect(model.control.value).toBe('initial');

    // Emitting ngModelChange alone would leave the control pristine.
    ngMocks.change(child, 'updated');
    expect(fixture.componentInstance.name).toBe('updated');
    expect(model.control.value).toBe('updated');
    expect(model.control.dirty).toBe(true);
    expect(model.control.untouched).toBe(true);

    ngMocks.touch(child);
    expect(model.control.touched).toBe(true);
  });

  it('updates only the named control in a reactive group', () => {
    const form = new FormGroup({
      name: new FormControl('initial'),
      sibling: new FormControl('other'),
    });
    MockRender(
      `<form [formGroup]="form">
        <forms-model-control formControlName="name" />
        <forms-model-control formControlName="sibling" />
      </form>`,
      { form },
    );
    const child = ngMocks.find('[formControlName="name"]');

    ngMocks.change(child, 'updated');
    ngMocks.touch(child);

    expect(form.value).toEqual({ name: 'updated', sibling: 'other' });
    expect(form.controls.name.dirty).toBe(true);
    expect(form.controls.name.touched).toBe(true);
    expect(form.controls.sibling.pristine).toBe(true);
    expect(form.controls.sibling.untouched).toBe(true);
  });
});
