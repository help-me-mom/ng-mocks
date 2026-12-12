import { Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  NG_ASYNC_VALIDATORS,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import { MockDirective } from 'ng-mocks';

const calls: string[] = [];

@Directive({
  selector: '[inert]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class InertDirective {}

@Component({
  selector: 'target-ng-mocks-ancestor-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<div inert></div>',
  providers: [
    {
      provide: NG_VALIDATORS,
      multi: true,
      useFactory: () => {
        calls.push('validator');

        return () => null;
      },
    },
    {
      provide: NG_ASYNC_VALIDATORS,
      multi: true,
      useFactory: () => {
        calls.push('async validator');

        return () => Promise.resolve(null);
      },
    },
    {
      provide: NG_VALUE_ACCESSOR,
      multi: true,
      useFactory: () => {
        calls.push('accessor');

        return {};
      },
    },
  ],
})
class TargetComponent {}

describe('ng-mocks-change:ancestor-providers', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('keeps unused form providers lazy on a parent element', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, InertDirective],
    });
    TestBed.createComponent(TargetComponent).detectChanges();
    expect(calls).toEqual([]);
  });

  it('only connects a mock directive to local form providers', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(InertDirective)],
    });
    TestBed.createComponent(TargetComponent).detectChanges();
    expect(calls).toEqual([]);
  });
});
