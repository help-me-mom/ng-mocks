import { Component, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockInstance,
  MockModule,
  MockRender,
  MockReset,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'target-mock-instance-member-reset',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  public global = '';
}

@Injectable()
class TargetService {
  public value = 'real';
}

@NgModule({ providers: [TargetService] })
class TargetModule {}

describe('mock-instance-member:reset', () => {
  MockInstance.scope();

  beforeEach(() =>
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    }),
  );

  it('does not fail', () => {
    MockInstance(TargetComponent, 'global', 'mock');
    const component =
      MockRender(TargetComponent).point.componentInstance;
    expect(component.global).toEqual('mock');
    // Because of this call it resets all overloads
    // and would proper handling can cause failures in reporter.
    MockReset();
  });

  it('restores a scope after a reset and a new module registration', () => {
    MockInstance.remember();
    try {
      MockInstance(TargetService, 'value', 'before');
      MockReset();
      // The module registers the service again without its old customizations.
      TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      });
    } finally {
      MockInstance.restore();
    }

    MockInstance(TargetService, 'value', 'after');
    expect(ngMocks.get(TargetService).value).toBe('after');
  });
});

describe('mock-instance-member:unscoped', () => {
  afterEach(() => MockInstance(TargetService));

  it('keeps unscoped customizations when no checkpoint remains', () => {
    MockInstance(TargetService, 'value', 'outer');
    MockInstance.remember();
    MockInstance(TargetService, 'value', 'inner');
    MockInstance.restore();

    // An extra restore cannot discard setup that predates every checkpoint.
    MockInstance.restore();
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    expect(ngMocks.get(TargetService).value).toBe('outer');
  });
});
