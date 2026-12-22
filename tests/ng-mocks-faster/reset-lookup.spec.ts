import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'local-reset-target',
  ['standalone' as never]: false,
  template: 'local',
})
class Target {}

/**
 * A deferred reset must not make an implicit lookup return a local fixture
 * from the previous test. Explicit lookup still targets the given fixture.
 */
describe('ngMocks.faster:reset before lookup', () => {
  ngMocks.faster();

  it('leaves the local fixture out of the next implicit lookup', async () => {
    await MockBuilder(Target);
    const fixture = MockRender(Target);
    const target = fixture.point.componentInstance;
    expect(ngMocks.findInstance(Target)).toBe(target);
    TestBed.resetTestingModule();

    expect(ngMocks.findInstance(fixture, Target)).toBe(target);
    // Check the fixture before and after the fallback lookup reaches TestBed.
    expect(
      ngMocks.find('local-reset-target', undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstance(Target, undefined)).toBeUndefined();
    expect(
      ngMocks.find('local-reset-target', undefined),
    ).toBeUndefined();
  });
});

describe('ngMocks.faster:reset with a shared fixture', () => {
  ngMocks.faster();
  let shared: Target;

  beforeAll(() => MockBuilder(Target));
  beforeAll(() => {
    shared = MockRender(Target).point.componentInstance;
  });

  it('retains the shared fixture after a reset', () => {
    TestBed.resetTestingModule();
    expect(ngMocks.findInstance(Target)).toBe(shared);
    expect(ngMocks.find('local-reset-target').componentInstance).toBe(
      shared,
    );
  });
});

describe('ngMocks.faster:reset with a shared builder', () => {
  ngMocks.faster();

  beforeAll(() => MockBuilder(Target));

  it('keeps test-local fixtures separate from the shared setup', () => {
    const fixture = MockRender(Target);
    expect(ngMocks.findInstance(Target)).toBe(
      fixture.point.componentInstance,
    );
    TestBed.resetTestingModule();
    expect(
      ngMocks.find('local-reset-target', undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstance(Target, undefined)).toBeUndefined();
  });
});
