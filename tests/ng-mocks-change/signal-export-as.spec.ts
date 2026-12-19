import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField } from '@angular/forms/signals';

import {
  isMockOf,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'target-ng-mocks-change-signal-export-as',
  imports: [FormField],
  template: '<input [formField]="f.inputValue" />',
})
class TargetComponent {
  public readonly model = signal({ inputValue: 'Ada' });
  public readonly f = form(this.model);
}

describe('ng-mocks-change:signal-export-as', () => {
  beforeEach(() => {
    // A template reference can use a new name without changing the field binding.
    TestBed.overrideDirective(FormField, {
      set: { exportAs: 'editField' },
    });
    TestBed.configureTestingModule({ imports: [TargetComponent] });
  });

  it('changes the native field when its export is renamed', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input = ngMocks.find<HTMLInputElement>('input');
    // Angular can attach native listeners outside DebugElement.listeners.
    ngMocks.stubMember(input, 'listeners', () => [], 'get');

    ngMocks.change(input, 'Grace');

    expect(input.nativeElement.value).toBe('Grace');
    expect(component.model().inputValue).toBe('Grace');
    expect(component.f.inputValue().dirty()).toBe(true);
    expect(component.f.inputValue().touched()).toBe(true);
  });

  it('touches the renamed native field without editing it', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input = ngMocks.find<HTMLInputElement>('input');
    ngMocks.stubMember(input, 'listeners', () => [], 'get');

    ngMocks.touch(input);

    expect(input.nativeElement.value).toBe('Ada');
    expect(component.model().inputValue).toBe('Ada');
    expect(component.f.inputValue().dirty()).toBe(false);
    expect(component.f.inputValue().touched()).toBe(true);
  });

  it('updates the field supplied to a mock with the renamed export', () => {
    TestBed.overrideComponent(TargetComponent, {
      remove: { imports: [FormField] },
      add: { imports: [MockDirective(FormField)] },
    });
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input = ngMocks.find<HTMLInputElement>('input');
    expect(isMockOf(ngMocks.get(input, FormField), FormField)).toBe(
      true,
    );

    ngMocks.change(input, 'Grace');
    expect(component.model().inputValue).toBe('Grace');
    expect(component.f.inputValue().dirty()).toBe(true);
    expect(component.f.inputValue().touched()).toBe(false);

    ngMocks.touch(input);
    expect(component.f.inputValue().touched()).toBe(true);
    expect(input.nativeElement.value).toBe('');
  });
});
