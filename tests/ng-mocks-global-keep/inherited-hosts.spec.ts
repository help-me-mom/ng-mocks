import { Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class InheritedHost {}

@Directive({ standalone: true })
class LocalHost {}

@Directive({ standalone: true, hostDirectives: [InheritedHost] })
class BaseDirective {}

@Directive({
  selector: '[derivedHost]',
  standalone: true,
  hostDirectives: [LocalHost],
})
class DerivedDirective extends BaseDirective {}

@Component({
  standalone: true,
  hostDirectives: [InheritedHost],
  template: '',
})
class BaseComponent {}

@Component({
  selector: 'derived-host',
  standalone: true,
  template: '',
})
class DerivedComponent extends BaseComponent {}

describe('ng-mocks-global-keep:inherited hosts', () => {
  afterEach(() => {
    ngMocks.globalWipe(DerivedComponent, true);
    ngMocks.globalWipe(DerivedDirective, true);
  });

  it('keeps the host inherited from a base component', () => {
    ngMocks.globalKeep(DerivedComponent, true);
    TestBed.configureTestingModule({
      imports: [MockComponent(DerivedComponent)],
    });
    const point = MockRender('<derived-host></derived-host>').point;
    expect(
      isMockOf(ngMocks.get(point, InheritedHost), InheritedHost),
    ).toBe(false);
  });

  it('keeps both inherited and local hosts recursively', () => {
    ngMocks.globalKeep(DerivedDirective, true);
    TestBed.configureTestingModule({
      imports: [MockDirective(DerivedDirective)],
    });
    const point = MockRender('<div derivedHost></div>').point;
    expect(
      isMockOf(ngMocks.get(point, InheritedHost), InheritedHost),
    ).toBe(false);
    expect(isMockOf(ngMocks.get(point, LocalHost), LocalHost)).toBe(
      false,
    );
  });

  it('clears the original hosts when a local override hides them', () => {
    ngMocks.globalKeep(DerivedDirective, true);
    TestBed.overrideDirective(DerivedDirective, {
      set: { hostDirectives: [] },
    });
    ngMocks.globalWipe(DerivedDirective, true);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [MockDirective(DerivedDirective)],
    });
    const point = MockRender('<div derivedHost></div>').point;
    expect(isMockOf(ngMocks.get(point, LocalHost), LocalHost)).toBe(
      true,
    );
  });

  it('clears the inherited host after rendering with a local exclusion', async () => {
    ngMocks.globalKeep(DerivedDirective, true);
    await MockBuilder(DerivedDirective).exclude(InheritedHost);
    const first = MockRender('<div derivedHost></div>').point;
    expect(
      ngMocks.get(first, InheritedHost, undefined),
    ).toBeUndefined();

    ngMocks.globalWipe(DerivedDirective, true);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockDirective(DerivedDirective)],
    });
    const point = MockRender('<div derivedHost></div>').point;
    expect(
      isMockOf(ngMocks.get(point, InheritedHost), InheritedHost),
    ).toBe(true);
  });

  it('clears a separate keep on the inherited host recursively', () => {
    ngMocks.globalKeep(InheritedHost);
    ngMocks.globalWipe(DerivedDirective, true);
    TestBed.configureTestingModule({
      imports: [MockDirective(DerivedDirective)],
    });
    const point = MockRender('<div derivedHost></div>').point;
    expect(
      isMockOf(ngMocks.get(point, InheritedHost), InheritedHost),
    ).toBe(true);
    expect(isMockOf(ngMocks.get(point, LocalHost), LocalHost)).toBe(
      true,
    );
  });
});
