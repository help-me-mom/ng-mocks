import { Component, Injectable, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'reset-flush-target',
  ['standalone' as never]: false,
  template: 'local',
})
class Target {}

@Injectable()
class Lifetime implements OnDestroy {
  public destroyed = 0;

  public ngOnDestroy(): void {
    this.destroyed += 1;
  }
}

/**
 * Angular reads a renderer from the outgoing module during teardown.
 * That read must not consume the next test's deferred reset and discard the compiled module.
 */
describe('ngMocks.faster:reset before flush', () => {
  ngMocks.faster();

  it('destroys the injector once and keeps the compilation', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .provide(Lifetime)
      .beforeCompileComponents(bed => {
        compilations += 1;
        bed.configureTestingModule({
          teardown: { destroyAfterEach: true },
        });
      });
    const first = await builder;
    const service = TestBed.inject(Lifetime);
    TestBed.resetTestingModule();
    ngMocks.flushTestBed();

    expect(service.destroyed).toBe(1);
    expect((await builder) === first).toBe(true);
    expect(compilations).toBe(1);
    const next = TestBed.inject(Lifetime);
    expect(next).not.toBe(service);
    expect(next.destroyed).toBe(0);
  });
});

describe('ngMocks.faster:reset before fixture teardown', () => {
  const observed: Array<Lifetime | null> = [];
  let service: Lifetime;

  // The inner suite destroys the fixture before it flushes the injector.
  afterEach(() => {
    expect(observed.length).toBe(1);
    expect(observed[0]).toBe(service);
    expect(service.destroyed).toBe(1);
  });

  describe('automatic cleanup', () => {
    ngMocks.faster();

    it('uses the outgoing injector in a fixture destroy callback', async () => {
      await MockBuilder(Target)
        .provide(Lifetime)
        .beforeCompileComponents(bed => {
          bed.configureTestingModule({
            teardown: { destroyAfterEach: true },
          });
        });
      const fixture = MockRender(Target);
      service = TestBed.inject(Lifetime);
      fixture.componentRef.onDestroy(() => {
        observed.push(TestBed.inject(Lifetime, null));
      });

      TestBed.resetTestingModule();
      expect(service.destroyed).toBe(0);
    });
  });
});
