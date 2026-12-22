import { Injectable, InjectionToken, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class Lifetime implements OnDestroy {
  public destroyCalls = 0;

  public ngOnDestroy(): void {
    this.destroyCalls += 1;
  }
}

/**
 * A late TestBed option survived a reset and disabled the builder's teardown.
 * Reuse the compiled module and restore its original injector lifetime.
 */
describe('ngMocks.faster:late teardown options', () => {
  ngMocks.faster();

  it('restores the compilation callback teardown after reset', async () => {
    const builder = MockBuilder()
      .provide(Lifetime)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          teardown: { destroyAfterEach: true },
        });
      });
    const first = await builder;
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: false },
    });
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(true);
    const current = TestBed.inject(Lifetime);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(1);
  });
});

describe('ngMocks.faster:per-test overrides with teardown options', () => {
  const mode = new InjectionToken<string>('mode', {
    providedIn: 'root',
    factory: () => 'default',
  });
  ngMocks.faster();

  beforeEach(() => {
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
    });
  });

  it('uses the override in the current test', () => {
    TestBed.overrideProvider(mode, { useValue: 'local' });
    expect(ngMocks.get(mode)).toBe('local');
  });

  it('restores the original provider even without another builder', () => {
    expect(ngMocks.get(mode)).toBe('default');
  });
});

describe('ngMocks.faster:equivalent teardown options', () => {
  ngMocks.faster();

  it('keeps the active injector when the teardown options agree', async () => {
    const builder = MockBuilder()
      .provide(Lifetime)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          teardown: { destroyAfterEach: true },
        });
      });
    const first = await builder;
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
    });
    const current = TestBed.inject(Lifetime);
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(true);
    expect(TestBed.inject(Lifetime)).toBe(current);
    expect(current.destroyCalls).toBe(0);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(1);
  });
});

describe('ngMocks.faster:shared teardown options', () => {
  ngMocks.faster();

  beforeAll(() => {
    TestBed.configureTestingModule({
      providers: [Lifetime],
      teardown: { destroyAfterEach: true },
    });
  });

  it('disables teardown for one test', () => {
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: false },
    });
    const current = TestBed.inject(Lifetime);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(0);
  });

  it('restores teardown on the shared module', () => {
    const current = TestBed.inject(Lifetime);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(1);
  });
});

describe('ngMocks.faster:teardown before each build', () => {
  let compilations = 0;
  const builder = MockBuilder()
    .provide(Lifetime)
    .beforeCompileComponents(bed => {
      compilations += 1;
      bed.configureTestingModule({
        teardown: { destroyAfterEach: true },
      });
    });

  ngMocks.faster();
  beforeEach(() => {
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: false },
    });
    return builder;
  });

  it('lets the compilation callback set the injector lifetime', () => {
    const current = TestBed.inject(Lifetime);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(1);
    expect(compilations).toBe(1);
  });

  it('uses the same teardown policy on a cache hit', () => {
    const current = TestBed.inject(Lifetime);
    ngMocks.flushTestBed();
    expect(current.destroyCalls).toBe(1);
    expect(compilations).toBe(1);
  });
});
