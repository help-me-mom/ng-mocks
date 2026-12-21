import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class InheritedHost {
  @Input() public value?: string;
}

@Component({
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: InheritedHost, inputs: ['value: shared'] },
  ],
})
class BaseComponent {}

@Component({
  selector: 'derived-host',
  standalone: true,
  template: '',
})
class DerivedComponent extends BaseComponent {}

/**
 * Excluding or mocking an inherited host directive could affect the next build of the subclass.
 * Restore the real host in both cases and bind its input through the alias on the base component.
 */
describe('MockBuilder:inherited host configurations', () => {
  afterEach(ngMocks.reset);

  it('restores a host excluded by an earlier compilation', async () => {
    await MockBuilder().keep(DerivedComponent).exclude(InheritedHost);
    await MockBuilder().keep(DerivedComponent).keep(InheritedHost);
    const fixture = TestBed.createComponent(DerivedComponent);
    fixture.componentRef.setInput('shared', 'next');
    fixture.detectChanges();
    const host = ngMocks.get(fixture.debugElement, InheritedHost);
    expect(host.value).toBe('next');
    expect(isMockOf(host, InheritedHost)).toBe(false);
  });

  it('restores the inherited host and its input alias', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(DerivedComponent)
        .mock(InheritedHost)
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(DerivedComponent)
        .keep(InheritedHost)
        .build(),
    );
    const fixture = TestBed.createComponent(DerivedComponent);
    fixture.componentRef.setInput('shared', 'next');
    fixture.detectChanges();
    const host = ngMocks.get(fixture.debugElement, InheritedHost);
    expect(host.value).toBe('next');
    expect(isMockOf(host, InheritedHost)).toBe(false);
  });
});
