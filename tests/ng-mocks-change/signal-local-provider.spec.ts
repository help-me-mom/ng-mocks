import {
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField } from '@angular/forms/signals';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'local-provider-control',
  template: '{{ value }}',
})
class ValueControl {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
}

@Component({
  selector: 'target-local-provider',
  imports: [ValueControl, FormField],
  template:
    '<local-provider-control #actual [formField]="fields.name" />',
})
class Parent {
  public readonly model = signal({ name: 'initial' });
  public readonly fields = form(this.model);
}

describe('ng-mocks-change:signal-local-provider', () => {
  it('changes the bound control without resolving its token on the same node', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [Parent],
    }).overrideComponent(ValueControl, {
      add: {
        providers: [
          {
            provide: ValueControl,
            useFactory: () => {
              calls += 1;
              return new ValueControl();
            },
          },
        ],
      },
    });
    const fixture = MockRender(Parent);
    const child = ngMocks.find('local-provider-control');
    // The template reference identifies the instance that received the binding.
    const actual: ValueControl = child.references['actual'];
    const values: string[] = [];
    actual.valueChange.subscribe(value => values.push(value));
    expect(actual.value).toBe('initial');
    expect(calls).toBe(0);

    ngMocks.change(child, 'updated');
    fixture.detectChanges();

    expect(values).toEqual(['updated']);
    expect(fixture.point.componentInstance.model().name).toBe(
      'updated',
    );
    expect(actual.value).toBe('updated');
    expect(calls).toBe(0);
    expect(child.injector.get(ValueControl)).not.toBe(actual);
    expect(calls).toBe(1);
  });
});
