import { Component, Input, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';
import { Subject } from 'rxjs';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'subject-control',
  template: '{{ value }}',
})
class SubjectControl {
  @Input() public value = '';
  @Output() public readonly valueChange = new Subject<string>();
  @Output() public readonly touch = new Subject<void>();
}

describe('ng-mocks-change:subject model', () => {
  it('uses the subscribed outputs and lets Angular commit the edit on touch', () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, SubjectControl],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<subject-control [formControl]="control" />',
      { control },
    );
    const child = ngMocks.find(SubjectControl);
    const values: string[] = [];
    let touches = 0;
    child.componentInstance.valueChange.subscribe(value =>
      values.push(value),
    );
    child.componentInstance.touch.subscribe(() => {
      touches += 1;
    });

    expect(ngMocks.get(child, NgControl).valueAccessor).toBeNull();
    expect(child.componentInstance.value).toBe('initial');
    ngMocks.change(child, 'updated');
    expect(values).toEqual(['updated']);
    expect(touches).toBe(0);
    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.touch(child);
    fixture.detectChanges();
    expect(touches).toBe(1);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);

    control.setValue('parent');
    fixture.detectChanges();
    expect(child.componentInstance.value).toBe('parent');
    expect(values).toEqual(['updated']);
  });
});
