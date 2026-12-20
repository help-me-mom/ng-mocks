import {
  Component,
  forwardRef,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockModule,
  MockPipe,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'registered', ['standalone' as never]: false })
class RegisteredPipe implements PipeTransform {
  public transform(value: string) {
    return value;
  }
}

@NgModule({
  declarations: [RegisteredPipe],
  exports: [RegisteredPipe],
})
class PipesModule {}

@Component({
  selector: 'private-consumer',
  ['standalone' as never]: false,
  template: '{{ "input" | registered }}',
})
class Consumer {}

/**
 * TestBed can change the active declaration after the builder finishes.
 * Check late imports, exports and overrides. Prefer the public registration
 * and limit private lookups to declarations in the active scope.
 */
describe('getMockedNgDefOf:late declaration', () => {
  it('uses the active pipe in a new mock module even without a builder', () => {
    @NgModule({
      declarations: [RegisteredPipe],
      exports: [RegisteredPipe],
    })
    class ProbeModule {}

    MockModule(PipesModule);
    const active = MockPipe(RegisteredPipe, () => 'active');
    TestBed.configureTestingModule({ declarations: [active] });
    const fixture = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(fixture)).toBe('active');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);

    const probe = MockModule(ProbeModule);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [probe] });
    const next = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(next)).toBe('active');
  });

  it('finds an explicit mock added after excluding the original pipe', () => {
    TestBed.configureTestingModule(
      MockBuilder().mock(PipesModule).exclude(RegisteredPipe).build(),
    );
    const active = MockPipe(RegisteredPipe, () => 'late');
    TestBed.configureTestingModule({ declarations: [active] });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('late');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
    expect(getMockedNgDefOf(RegisteredPipe)).toBe(active);
  });

  it('finds the exported mock when a later import supplies the excluded module', () => {
    TestBed.configureTestingModule(
      MockBuilder().exclude(PipesModule).build(),
    );
    const active = MockModule(PipesModule);
    TestBed.configureTestingModule({ imports: [active] });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('');
    expect(getMockedNgDefOf(PipesModule, 'm')).toBe(active);
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBeDefined();
  });

  it('finds a pipe exported by a TestBed override of the generated module', () => {
    const setup = MockBuilder()
      .mock(PipesModule)
      .exclude(RegisteredPipe)
      .build();
    TestBed.configureTestingModule(setup);
    const active = MockPipe(RegisteredPipe, () => 'late');
    TestBed.overrideModule(setup.imports![0], {
      add: { declarations: [active], exports: [active] },
    });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('late');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('finds the active export when TestBed replaces a generated mock', () => {
    const setup = MockBuilder().mock(PipesModule).build();
    TestBed.configureTestingModule(setup);
    const active = MockPipe(RegisteredPipe, () => 'replacement');
    TestBed.overrideModule(setup.imports![0], {
      set: { declarations: [active], exports: [active] },
    });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('finds an overridden export through a generated parent module', () => {
    @NgModule({ imports: [PipesModule], exports: [PipesModule] })
    class PublicModule {}

    TestBed.configureTestingModule(
      MockBuilder()
        .mock(PublicModule)
        .keep(PipesModule, { dependency: true })
        .build(),
    );
    const active = MockPipe(RegisteredPipe, () => 'nested');
    TestBed.overrideModule(PipesModule, {
      set: { declarations: [active], exports: [active] },
    });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('nested');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('finds an override forwarded from a kept module to its generated subclass', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(PipesModule).exclude(RegisteredPipe).build(),
    );
    const active = MockPipe(RegisteredPipe, () => 'forwarded');
    TestBed.overrideModule(PipesModule, {
      set: { declarations: [active], exports: [active] },
    });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('forwarded');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('rejects the old mock when TestBed restores the real export', () => {
    const setup = MockBuilder().mock(PipesModule).build();
    TestBed.configureTestingModule(setup);
    TestBed.overrideModule(setup.imports![0], {
      set: {
        declarations: [RegisteredPipe],
        exports: [RegisteredPipe],
      },
    });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('input');
    expect(() => getMockedNgDefOf(RegisteredPipe, 'p')).toThrow(
      new Error(`There is no mock for ${RegisteredPipe.name}`),
    );
  });

  it('does not use a previous declaration after reset and exclusion', () => {
    const earlier = MockPipe(RegisteredPipe, () => 'earlier');
    TestBed.configureTestingModule({ declarations: [earlier] });
    expect(getMockedNgDefOf(RegisteredPipe)).toBe(earlier);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      MockBuilder().mock(PipesModule).exclude(RegisteredPipe).build(),
    );
    expect(() => getMockedNgDefOf(RegisteredPipe)).toThrow(
      new Error(`There is no mock for ${RegisteredPipe.name}`),
    );
  });

  it('finds the active private pipe after a module override', () => {
    const setup = MockBuilder().mock(PipesModule).build();
    TestBed.configureTestingModule(setup);
    const active = MockPipe(RegisteredPipe, () => 'replacement');
    TestBed.overrideModule(setup.imports![0], {
      set: { declarations: [Consumer, active], exports: [Consumer] },
    });

    const fixture = MockRender(
      '<private-consumer></private-consumer>',
    );
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('rejects the old mock when the private pipe is real', () => {
    const setup = MockBuilder().mock(PipesModule).build();
    TestBed.configureTestingModule(setup);
    TestBed.overrideModule(setup.imports![0], {
      set: {
        declarations: [Consumer, RegisteredPipe],
        exports: [Consumer],
      },
    });

    const fixture = MockRender(
      '<private-consumer></private-consumer>',
    );
    expect(ngMocks.formatText(fixture)).toBe('input');
    expect(() => getMockedNgDefOf(RegisteredPipe, 'p')).toThrow(
      new Error(`There is no mock for ${RegisteredPipe.name}`),
    );
  });

  it('keeps the registered export without resolving its forward reference again', () => {
    const active = MockPipe(RegisteredPipe, () => 'active');
    let selected: typeof RegisteredPipe = active;
    let reads = 0;
    @NgModule({
      declarations: [active],
      exports: [
        forwardRef(() => {
          reads += 1;
          return selected;
        }),
      ],
    })
    class ForwardedPipesModule {}
    TestBed.configureTestingModule({
      imports: [ForwardedPipesModule],
    });
    const fixture = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(fixture)).toBe('active');

    const registered = reads;
    selected = RegisteredPipe;
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
    expect(reads).toBe(registered);
  });
});
