import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, getTestBed } from '@angular/core/testing';

export default () => {
  type Fixture = ComponentFixture<unknown> | { debugElement: DebugElement; hostRef: ComponentRef<unknown> };
  const fixtures = (getTestBed() as ReturnType<typeof getTestBed> & { _activeFixtures: Fixture[] })._activeFixtures;

  // TestBed retains destroyed fixtures until teardown. Directive fixtures expose their host via hostRef.
  for (let index = fixtures.length - 1; index >= 0; index -= 1) {
    const fixture = fixtures[index];
    const ref = 'componentRef' in fixture ? fixture.componentRef : fixture.hostRef;
    if (!ref.hostView.destroyed) {
      return fixture;
    }
  }
  return undefined;
};
