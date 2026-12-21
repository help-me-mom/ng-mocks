import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

class First {
  public left() {}
}

class Second {
  public right() {}
}

@NgModule({})
class TargetModule {}

const TARGET = new InjectionToken<First | Second>('implementation');

/**
 * A previously resolved forward reference can hide a new alias target.
 * Check that a new build and a cached TestBed both inject the updated provider.
 */
describe('abstract-methods-provider:cached forward references', () => {
  it('uses the forwarded class in a fresh build', async () => {
    let current: typeof First | typeof Second = First;
    const module = {
      ngModule: TargetModule,
      providers: [
        { provide: TARGET, useClass: forwardRef(() => current) },
      ],
    };
    const builder = MockBuilder().mock(module);
    current = Second;
    await builder;

    expect(ngMocks.get(TARGET) instanceof Second).toBe(true);
  });

  it('uses the forwarded class in a repeat build', async () => {
    let current: typeof First | typeof Second = First;
    const module = {
      ngModule: TargetModule,
      providers: [
        { provide: TARGET, useClass: forwardRef(() => current) },
      ],
    };
    const builder = MockBuilder().mock(module);
    builder.build();
    current = Second;
    await builder;

    expect(ngMocks.get(TARGET) instanceof Second).toBe(true);
  });

  it('reuses the module when the forwarded class stays the same', () => {
    const builder = MockBuilder().mock({
      ngModule: TargetModule,
      providers: [
        { provide: TARGET, useClass: forwardRef(() => First) },
      ],
    });
    const first = builder.build();
    const second = builder.build();

    expect(second.imports![0]).toBe(first.imports![0]);
    TestBed.configureTestingModule(second);
    expect(ngMocks.get(TARGET) instanceof First).toBe(true);
  });

  describe('faster', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('updates a resolved alias when its forward reference changes', async () => {
      const first = new First();
      const second = new Second();
      let current: typeof First | typeof Second = First;
      const builder = MockBuilder()
        .provide({ provide: First, useValue: first })
        .provide({ provide: Second, useValue: second })
        .provide({
          provide: TARGET,
          useExisting: forwardRef(() => current),
        });
      const compiled = await builder;
      expect(ngMocks.get(TARGET)).toBe(first);
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(ngMocks.get(TARGET)).toBe(first);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      current = Second;
      await builder;
      expect(ngMocks.get(TARGET)).toBe(second);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(
        'ngMocks.faster has zero effect due to changes in testing module between runs',
      );
    });
  });
});
