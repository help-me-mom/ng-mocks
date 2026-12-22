import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, getTestBed } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';

type Fixture = (ComponentFixture<unknown> | { debugElement: DebugElement; hostRef: ComponentRef<unknown> }) & {
  ngMocksStackId?: { shared?: boolean };
};

const previous = getGlobalState('bullet:fixtures', () => new WeakMap<Fixture, boolean>());

export const getTestBedFixtures = () =>
  (getTestBed() as ReturnType<typeof getTestBed> & { _activeFixtures: Fixture[] })._activeFixtures;

// A deferred reset leaves the fixtures alive for explicit lookups. Only beforeAll
// fixtures remain available to implicit searches in the next test.
export const resetFixtureSearch = () => {
  for (const fixture of getTestBedFixtures()) {
    if (!fixture.ngMocksStackId?.shared) {
      previous.set(fixture, true);
    }
  }
};

// TestBed retains destroyed fixtures until teardown. Directive fixtures expose their host via hostRef.
export const isActiveFixture = (fixture: Fixture) =>
  !('componentRef' in fixture ? fixture.componentRef : fixture.hostRef).hostView.destroyed;

export default () => {
  const fixtures = getTestBedFixtures();
  for (let index = fixtures.length - 1; index >= 0; index -= 1) {
    const fixture = fixtures[index];
    if (!previous.has(fixture) && isActiveFixture(fixture)) {
      return fixture;
    }
  }
  return undefined;
};
