import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockBuilder, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[targetCacheReset]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

describe('MockBuilder:cache reset', () => {
  beforeEach(ngMocks.reset);
  afterEach(ngMocks.reset);

  it('creates a new mock after resetting the cache', () => {
    const builder = MockBuilder().mock(TargetDirective);
    const first = builder.build().declarations![0];
    expect(builder.build().declarations![0]).toBe(first);

    ngMocks.reset();
    const current = builder.build();
    TestBed.configureTestingModule(current);

    expect(current.declarations![0]).not.toBe(first);
    expect(getMockedNgDefOf(TargetDirective, 'd')).toBe(
      current.declarations![0],
    );
  });
});
