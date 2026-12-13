import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const ORDER = new InjectionToken<string[]>('order');

@NgModule({
  providers: [{ provide: ORDER, useValue: 'outer', multi: true }],
})
class OuterModule {}

@NgModule({
  providers: [{ provide: ORDER, useValue: 'child', multi: true }],
})
class ChildModule {}

@Component({
  selector: 'target-15000-order',
  standalone: true,
  imports: [ChildModule],
  template: '',
})
class TargetComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:standalone guts', () => {
  it('registers an explicitly listed standalone import after the module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [ORDER, TargetComponent],
        [OuterModule, TargetComponent],
      ),
    );
    expect(ngMocks.get(ORDER)).toEqual(['outer', 'child']);
  });

  it('retains the explicitly requested module providers over additional kept imports', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([ORDER, TargetComponent], OuterModule),
    );
    expect(ngMocks.get(ORDER)).toEqual(['child', 'outer']);
  });
});
