import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const NUMBER = new InjectionToken<number>('number');

describe('MockBuilder:cache numeric values', () => {
  afterEach(ngMocks.reset);

  it('uses the replacement recipe when the sign of zero changes', () => {
    MockBuilder().provide({ provide: NUMBER, useValue: 0 }).build();
    const replacement = { provide: NUMBER, useValue: -0 };
    const current = MockBuilder().provide(replacement).build();
    expect(current.providers!.indexOf(replacement)).not.toBe(-1);

    // View Engine converts a literal -0 to 0. Compare with a native value provider.
    const native = new InjectionToken<number>('native');
    TestBed.configureTestingModule(current);
    TestBed.configureTestingModule({
      providers: [{ provide: native, useValue: -0 }],
    });
    expect(1 / ngMocks.get(NUMBER)).toBe(1 / ngMocks.get(native));
  });

  it('keeps the sign of a replacement token mock', async () => {
    MockBuilder().mock(NUMBER, 0).build();
    await MockBuilder().mock(NUMBER, -0);

    expect(1 / ngMocks.get(NUMBER)).toBe(-Infinity);
  });

  it('reuses an unchanged NaN value provider', () => {
    const first = MockBuilder()
      .provide({ provide: NUMBER, useValue: NaN })
      .build();
    const second = MockBuilder()
      .provide({ provide: NUMBER, useValue: NaN })
      .build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('reuses an unchanged NaN token mock', () => {
    const first = MockBuilder().mock(NUMBER, NaN).build();
    const second = MockBuilder().mock(NUMBER, NaN).build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });
});
