import { TestBed } from '@angular/core/testing';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { MatRipple } from '@angular/material/core';
import {
  getMockedNgDefOf,
  isMockOf,
  MockDirective,
  ngMocks,
} from 'ng-mocks';

/**
 * A compiled Material button imports its own ripple directive.
 * Lookup must recognize that real dependency before and after the button renders.
 */
describe('mat-button-toggle:compiled imports', () => {
  afterEach(() => ngMocks.reset());

  it('rejects an earlier ripple mock before the first view', () => {
    const earlier = MockDirective(MatRipple);
    TestBed.configureTestingModule({ imports: [MatButtonToggle] });

    expect(() => getMockedNgDefOf(earlier, 'd')).toThrow(
      new Error(`There is no mock for ${MatRipple.name}`),
    );

    const fixture = TestBed.createComponent(MatButtonToggle);
    fixture.detectChanges();
    const ripple = ngMocks.findInstance(fixture, MatRipple);
    expect(isMockOf(ripple, MatRipple)).toBe(false);
    expect(() => getMockedNgDefOf(earlier, 'd')).toThrow(
      new Error(`There is no mock for ${MatRipple.name}`),
    );
  });
});
