import { CommonModule } from '@angular/common';
import {
  Directive,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const MULTI = new InjectionToken<string[]>('multi');

@Directive({
  selector: '[sharedTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SharedDirective {
  public read(): string {
    return 'real';
  }
}

@NgModule({
  declarations: [SharedDirective],
  providers: [{ provide: MULTI, multi: true, useValue: 'shared' }],
})
class SharedModule {}

@NgModule({
  imports: [SharedModule],
  providers: [{ provide: MULTI, multi: true, useValue: 'middle' }],
})
class MiddleModule {}

@NgModule({
  imports: [MiddleModule],
  providers: [{ provide: MULTI, multi: true, useValue: 'outer' }],
})
class OuterModule {}

/**
 * Importing a module directly and through another dependency could register its providers twice.
 * The cases vary import order, wrappers, overrides, replacements and exclusions. Each wrapper
 * keeps its own providers. A private export must leave the cached module and active fixture intact.
 */
describe('ng-mocks-guts:shared import', () => {
  it('exposes an explicit declaration owned by a nested mock module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [SharedDirective, MiddleModule]),
    );
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle']);
  });

  it('preserves a declaration from a deeper import when its owner was cached', () => {
    const cached = MockModule(SharedModule);
    MockModule(MiddleModule);
    const metadata = ngMocks.guts(MULTI, [
      OuterModule,
      SharedDirective,
    ]);
    expect(MockModule(SharedModule)).toBe(cached);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle', 'outer']);
    // TestBed can select its own exporting module while the fixture is active.
    TestBed.resetTestingModule();
    expect(MockModule(SharedModule)).toBe(cached);
  });

  it('exposes an explicit declaration owned by a configured module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [
        SharedDirective,
        { ngModule: SharedModule },
      ]),
    );
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('registers a direct module only once when another import also needs it', () => {
    const imports = [SharedModule, OuterModule];
    TestBed.configureTestingModule({ imports });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(MULTI, imports));
    expect(ngMocks.get(MULTI)).toEqual(native);
  });

  it('preserves provider order when the transitive import comes first', () => {
    const imports = [OuterModule, SharedModule];
    TestBed.configureTestingModule({ imports });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(MULTI, imports));
    expect(ngMocks.get(MULTI)).toEqual(native);
  });

  it('exposes a private mock without changing the cached module', () => {
    const cached = MockModule(SharedModule);
    MockModule(MiddleModule);
    const metadata = ngMocks.guts(MULTI, [OuterModule, SharedModule]);
    expect(MockModule(SharedModule)).toBe(cached);

    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle', 'outer']);
  });

  it('shares an import added to a nested dependency of a kept module', () => {
    @NgModule({})
    class IntermediateModule {}
    @NgModule({ imports: [IntermediateModule] })
    class KeptModule {}

    TestBed.overrideModule(IntermediateModule, {
      add: { imports: [SharedModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, KeptModule], SharedModule),
    );

    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('still registers the bare module after its nested import was removed', () => {
    @NgModule({ imports: [SharedModule] })
    class NestedModule {}
    @NgModule({ imports: [NestedModule] })
    class RetainedModule {}

    TestBed.overrideModule(NestedModule, {
      remove: { imports: [SharedModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, RetainedModule], SharedModule),
    );

    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('exposes private declarations independently of a mock used in the active fixture', () => {
    ngMocks.reset();
    TestBed.configureTestingModule(
      MockBuilder().mock(SharedModule).build(),
    );
    MockRender('');
    const active = MockModule(SharedModule);
    expect(active).toBe(getMockedNgDefOf(SharedModule, 'm'));
    const metadata = ngMocks.guts(MULTI, [
      MiddleModule,
      SharedModule,
    ]);
    expect(MockModule(SharedModule)).toBe(active);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div sharedTarget></div>');
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, SharedDirective),
        SharedDirective,
      ),
    ).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle']);
  });

  it('exposes private declarations when an immediate import comes first', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [MiddleModule, SharedModule]),
    );
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle']);
  });

  it('exposes the bare module after its wrapper without losing wrapper providers', () => {
    const wrapper = {
      ngModule: SharedModule,
      providers: [
        { provide: MULTI, multi: true, useValue: 'configured' },
      ],
    };
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [wrapper, SharedModule]),
    );
    const fixture = MockRender('<div sharedTarget></div>');
    const directive = ngMocks.findInstance(fixture, SharedDirective);
    expect(isMockOf(directive, SharedDirective)).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'configured']);
  });

  it('finds the shared module in a global replacement', () => {
    @NgModule({})
    class OriginalModule {}
    @NgModule({ imports: [OriginalModule] })
    class ReplacedParentModule {}

    ngMocks.globalReplace(OriginalModule, MiddleModule);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(MULTI, [SharedModule, ReplacedParentModule]),
      );
      expect(ngMocks.get(MULTI)).toEqual(['shared', 'middle']);
    } finally {
      ngMocks.globalWipe(OriginalModule);
    }
  });

  it('leaves out providers from an excluded branch of a shared import', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [SharedModule, OuterModule], MiddleModule),
    );
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'outer']);
  });

  it('exposes a kept private directive through a shared re-export', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return SharedModule;
    });
    @NgModule({ exports: [dependency] })
    class ReexportModule {}
    @NgModule({ imports: [ReexportModule] })
    class ParentModule {}

    const metadata = ngMocks.guts(
      [MULTI, SharedDirective],
      [SharedModule, ParentModule],
    );
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div sharedTarget></div>');
    expect(
      ngMocks.findInstance(fixture, SharedDirective).read(),
    ).toBe('real');
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('registers each wrapper but reads the shared module and provider list once', () => {
    let modules = 0;
    let reads = 0;
    const wrapper = {
      get ngModule() {
        modules += 1;
        return SharedModule;
      },
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, multi: true, useValue: 'configured' },
        ];
      },
    };
    @NgModule({ imports: [wrapper] })
    class ConfiguredModule {}
    @NgModule({ imports: [ConfiguredModule] })
    class ConfiguredParentModule {}

    const metadata = ngMocks.guts(MULTI, [
      SharedModule,
      ConfiguredParentModule,
      wrapper,
    ]);
    expect(modules).toBe(1);
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual([
      'shared',
      'configured',
      'configured',
    ]);
  });

  it('skips an excluded module and its nested wrapper providers', () => {
    let reads = 0;
    const wrapper = {
      ngModule: SharedModule,
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, multi: true, useValue: 'excluded' },
        ];
      },
    };
    @NgModule({ imports: [wrapper] })
    class ExcludedModule {}
    @NgModule({ imports: [ExcludedModule] })
    class ExcludedParentModule {}

    const metadata = ngMocks.guts(
      MULTI,
      [SharedModule, ExcludedParentModule],
      SharedModule,
    );
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('reuses a shared framework module without changing its exports', () => {
    @NgModule({ imports: [CommonModule] })
    class ChildModule {}
    @NgModule({ imports: [ChildModule] })
    class FrameworkParentModule {}

    const metadata = ngMocks.guts(null, [
      CommonModule,
      FrameworkParentModule,
    ]);
    expect(metadata.imports).toContain(CommonModule);
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div *ngIf="true">visible</div>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });
});
