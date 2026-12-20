import { Directive, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockModule, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[sharedTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SharedDirective {}

@Directive({
  selector: '[privateTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PrivateDirective {}

@Directive({
  selector: '[realTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RealDirective {
  public read(): string {
    return 'real';
  }
}

@NgModule({
  declarations: [SharedDirective, PrivateDirective, RealDirective],
  exports: [RealDirective],
})
class OwnerModule {}

@NgModule({ imports: [OwnerModule] })
class MiddleModule {}

/**
 * Requesting a declaration from a nested module could declare it twice or expose its private siblings.
 * The tests check visibility through kept parents, copied wrappers and cached modules.
 * Only the requested declaration and the original exports should be visible after a TestBed rebuild.
 */
describe('ng-mocks-guts:declaration owner', () => {
  it('exposes the requested declaration and the original exports only', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, [SharedDirective, MiddleModule]),
    );
    const fixture = MockRender(
      '<div sharedTarget privateTarget realTarget></div>',
    );
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, SharedDirective),
        SharedDirective,
      ),
    ).toBe(true);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, RealDirective),
        RealDirective,
      ),
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
  });

  it('keeps the original exports on a cached owner', () => {
    const cached = MockModule(OwnerModule);
    TestBed.configureTestingModule(
      ngMocks.guts(null, [MiddleModule, SharedDirective]),
    );
    const fixture = MockRender(
      '<div sharedTarget privateTarget></div>',
    );
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, SharedDirective),
        SharedDirective,
      ),
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();
    expect(MockModule(OwnerModule)).toBe(cached);
    TestBed.configureTestingModule({ imports: [cached] });
    const next = MockRender(
      '<div sharedTarget privateTarget realTarget></div>',
    );
    expect(
      ngMocks.findInstance(next, SharedDirective, undefined),
    ).toBeUndefined();
    expect(
      ngMocks.findInstance(next, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(
      isMockOf(
        ngMocks.findInstance(next, RealDirective),
        RealDirective,
      ),
    ).toBe(true);
  });

  it('uses the exported declaration of a kept module without declaring it twice', () => {
    const metadata = ngMocks.guts([RealDirective, OwnerModule]);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div realTarget></div>');
    expect(ngMocks.findInstance(fixture, RealDirective).read()).toBe(
      'real',
    );
    expect(metadata.declarations).not.toContain(RealDirective);
  });

  it('exposes an exported declaration through a retained parent without a re-export', () => {
    const metadata = ngMocks.guts([RealDirective, MiddleModule]);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<div realTarget privateTarget></div>',
    );
    expect(ngMocks.findInstance(fixture, RealDirective).read()).toBe(
      'real',
    );
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(metadata.declarations).not.toContain(RealDirective);
  });

  it('keeps a globally retained owner local to its parent', () => {
    ngMocks.globalKeep(OwnerModule);
    try {
      const metadata = ngMocks.guts([RealDirective, MiddleModule]);
      TestBed.configureTestingModule(metadata);
      const fixture = MockRender(
        '<div realTarget privateTarget></div>',
      );
      expect(
        ngMocks.findInstance(fixture, RealDirective).read(),
      ).toBe('real');
      expect(
        ngMocks.findInstance(fixture, PrivateDirective, undefined),
      ).toBeUndefined();
      expect(metadata.declarations).not.toContain(RealDirective);
    } finally {
      ngMocks.globalWipe(OwnerModule);
    }
  });

  it('exposes only the requested private declaration through a retained parent', () => {
    const metadata = ngMocks.guts([SharedDirective, MiddleModule]);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<div sharedTarget privateTarget></div>',
    );
    expect(
      ngMocks.findInstance(fixture, SharedDirective) instanceof
        SharedDirective,
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(metadata.declarations).not.toContain(SharedDirective);
  });

  it('keeps the private export on a copied wrapper import only for that request', () => {
    const wrapper = { ngModule: OwnerModule };
    const metadata = ngMocks.guts(
      [SharedDirective, OwnerModule],
      wrapper,
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    const fixture = MockRender(
      '<div sharedTarget privateTarget></div>',
    );
    expect(
      ngMocks.findInstance(fixture, SharedDirective) instanceof
        SharedDirective,
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [wrapper] });
    const next = MockRender('<div sharedTarget realTarget></div>');
    expect(
      ngMocks.findInstance(next, SharedDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstance(next, RealDirective).read()).toBe(
      'real',
    );
  });

  it('exposes an explicitly kept private declaration without leaking its sibling', () => {
    const metadata = ngMocks.guts(
      [SharedDirective, OwnerModule],
      MiddleModule,
    );
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<div sharedTarget privateTarget realTarget></div>',
    );
    expect(
      ngMocks.findInstance(fixture, SharedDirective) instanceof
        SharedDirective,
    ).toBe(true);
    expect(ngMocks.findInstance(fixture, RealDirective).read()).toBe(
      'real',
    );
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(metadata.declarations).not.toContain(SharedDirective);
  });

  it('keeps the original exports when a real import triggers a TestBed rebuild', () => {
    @NgModule({})
    class RealModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(RealModule, [MiddleModule, SharedDirective]),
    );
    const fixture = MockRender(
      '<div sharedTarget privateTarget realTarget></div>',
    );
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, SharedDirective),
        SharedDirective,
      ),
    ).toBe(true);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, RealDirective),
        RealDirective,
      ),
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
  });
});
