import {
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgControl } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-15034-value',
  template: '{{ value }}',
})
class ValueControl {
  @Input() public value = '';
  @Output() public readonly valueChange = new EventEmitter<string>();
}

@Component({
  selector: 'target-15034-parent',
  imports: [ValueControl, FormField],
  template:
    '<target-15034-value class="value" [formField]="fields.name" />',
})
class Parent {
  public readonly model = signal({ name: 'initial' });
  public readonly fields = form(this.model);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15034
describe('ng-mocks-change:signal-parent-control', () => {
  it('uses the bound field without resolving an ancestor NgControl', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [Parent],
    }).overrideComponent(Parent, {
      add: {
        providers: [
          {
            provide: NgControl,
            useFactory: () => {
              calls += 1;
              return { valueAccessor: null };
            },
          },
        ],
      },
    });
    const fixture = MockRender(Parent);
    expect(calls).toBe(0);

    ngMocks.change('.value', 'updated');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.model().name).toBe(
      'updated',
    );
    expect(calls).toBe(0);

    // The parent provider remains available for an explicit lookup.
    expect(
      fixture.point.injector.get(NgControl).valueAccessor,
    ).toBeNull();
    expect(calls).toBe(1);
  });
});
