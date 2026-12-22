import { Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({ selector: '[registeredChild]', standalone: true })
class ChildDirective {}

@Component({
  selector: 'registered-host-directive',
  standalone: true,
  hostDirectives: [ChildDirective],
  template: '',
})
class HostComponent {}

/**
 * An earlier mock can remain cached when a standalone component uses the real host directive.
 * Check the active directive on both the fixture root and a child in a template.
 */
describe('getMockedNgDefOf:host directives', () => {
  it('rejects an earlier mock when the host is a child in a template', () => {
    const earlier = MockDirective(ChildDirective);
    TestBed.configureTestingModule({ imports: [HostComponent] });
    const fixture = MockRender(
      '<registered-host-directive></registered-host-directive>',
    );
    const host = ngMocks.find(fixture, HostComponent);

    expect(host.providerTokens).toContain(ChildDirective);
    expect(host.providerTokens).not.toContain(earlier);
    expect(() => getMockedNgDefOf(earlier, 'd')).toThrow(
      new Error(`There is no mock for ${ChildDirective.name}`),
    );
  });

  it('rejects an earlier mock when the host uses the real directive', () => {
    const earlier = MockDirective(ChildDirective);
    TestBed.configureTestingModule({ imports: [HostComponent] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(fixture.debugElement.providerTokens).toContain(
      ChildDirective,
    );
    expect(fixture.debugElement.providerTokens).not.toContain(
      earlier,
    );
    expect(() => getMockedNgDefOf(earlier, 'd')).toThrow(
      new Error(`There is no mock for ${ChildDirective.name}`),
    );
  });
});
