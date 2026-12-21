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
 * An earlier build can retain the class selected by a forward reference.
 * Check fresh builds, repeated builds and reuse with an unchanged class.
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
});
