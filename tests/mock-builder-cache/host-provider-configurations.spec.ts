import { Component, Directive, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

@Directive({ standalone: true, providers: [TargetService] })
class HostDirective {}

@Component({
  selector: 'target-with-host',
  standalone: true,
  template: '',
  hostDirectives: [HostDirective],
})
class TargetComponent {}

/**
 * A service on a globally kept host directive could bypass an explicit provider mock.
 * Check the element injector both on the first build and after restoring an excluded host.
 */
describe('MockBuilder:host provider configurations', () => {
  beforeEach(() => {
    ngMocks.globalKeep(HostDirective);
  });

  afterEach(() => {
    ngMocks.globalWipe(HostDirective);
  });

  it('mocks the local service of a kept host directive', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(TargetComponent)
        .mock(TargetService, { read: () => 'mocked' })
        .build(),
    );
    const node =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(node.injector.get(TargetService).read()).toBe('mocked');
  });

  it('mocks the local service after restoring an excluded host', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(TargetComponent)
        .exclude(HostDirective)
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(TargetComponent)
        .mock(TargetService, { read: () => 'mocked' })
        .build(),
    );
    const node =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(node.injector.get(TargetService).read()).toBe('mocked');
  });
});
