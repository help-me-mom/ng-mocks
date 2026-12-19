import { Component, Directive, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockProvider, ngMocks } from 'ng-mocks';

@Injectable()
@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@Injectable()
@Component({
  selector: 'target-component',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {}

describe('isMockOf:provider', () => {
  it('does not promise directive render methods on a service mock', () => {
    TestBed.configureTestingModule({
      providers: [MockProvider(TargetDirective)],
    });
    const instance = ngMocks.get(TargetDirective);
    expect(isMockOf(instance, TargetDirective)).toBe(true);
    expect(isMockOf(instance, TargetDirective, 'i')).toBe(true);
    expect(isMockOf(instance, TargetDirective, 'd')).toBe(false);
  });

  it('does not promise component render methods on a service mock', () => {
    TestBed.configureTestingModule({
      providers: [MockProvider(TargetComponent)],
    });
    const instance = ngMocks.get(TargetComponent);
    expect(isMockOf(instance, TargetComponent)).toBe(true);
    expect(isMockOf(instance, TargetComponent, 'i')).toBe(true);
    expect(isMockOf(instance, TargetComponent, 'c')).toBe(false);
  });
});
