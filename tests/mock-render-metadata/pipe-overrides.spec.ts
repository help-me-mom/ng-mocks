import { NgModule, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockPipe,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Pipe({
  name: 'originalName',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return 'pipe:' + value;
  }
}

describe('mock-render-metadata:pipe overrides', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [TargetPipe] });
  });

  it('uses the pipe name from the current TestBed override', () => {
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });

    const fixture = MockRender(TargetPipe, { $implicit: 'first' });
    expect(ngMocks.formatText(fixture)).toBe('pipe:first');
    expect(
      fixture.point.componentInstance instanceof TargetPipe,
    ).toBe(true);
  });

  it('keeps the name when a removal does not match it', () => {
    TestBed.overridePipe(TargetPipe, {
      remove: { name: 'unused', pure: true },
    });
    const fixture = MockRender(TargetPipe, { $implicit: 'original' });

    expect(ngMocks.formatText(fixture)).toBe('pipe:original');
  });

  it('refreshes an already registered factory after a rename', () => {
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });

    expect(ngMocks.formatText(render({ $implicit: 'changed' }))).toBe(
      'pipe:changed',
    );
  });

  it('updates all installed wrappers before TestBed compiles them', async () => {
    const first = MockRenderFactory(TargetPipe, ['$implicit']);
    const second = MockRenderFactory(TargetPipe, [
      '$implicit',
      'extra',
    ]);
    first.configureTestBed();
    second.configureTestBed();
    const original = first.declaration;
    expect(second.declaration).not.toBe(original);

    TestBed.overridePipe(TargetPipe, { add: { name: 'renamed' } });
    // Both wrappers must work even when TestBed compiles before the first render.
    await TestBed.compileComponents();
    expect(ngMocks.formatText(second({ $implicit: 'second' }))).toBe(
      'pipe:second',
    );
    expect(ngMocks.formatText(first({ $implicit: 'first' }))).toBe(
      'pipe:first',
    );
    expect(first.declaration).toBe(original);
  });

  it('refreshes a delayed factory after a rename and a TestBed reset', () => {
    const render = MockRenderFactory(TargetPipe, ['$implicit'], {
      configureTestBed: false,
    });
    const original = render.declaration;
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });

    expect(ngMocks.formatText(render({ $implicit: 'renamed' }))).toBe(
      'pipe:renamed',
    );
    expect(render.declaration).not.toBe(original);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ declarations: [TargetPipe] });
    expect(
      ngMocks.formatText(render({ $implicit: 'restored' })),
    ).toBe('pipe:restored');
  });
});

describe('mock-render-metadata:generated pipe overrides', () => {
  afterEach(ngMocks.reset);

  it('renders the generated pipe class directly without component bindings', () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });

    const fixture = MockRender(mock, { $implicit: 'input' });
    expect(ngMocks.formatText(fixture)).toBe('mock:input');
    expect(
      isMockOf(fixture.point.componentInstance, TargetPipe, 'p'),
    ).toBe(true);
  });

  it('uses the same name for a generated pipe and its wrapper', () => {
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });

    const fixture = MockRender(TargetPipe, { $implicit: 'first' });
    expect(ngMocks.formatText(fixture)).toBe('mock:first');
    expect(
      isMockOf(fixture.point.componentInstance, TargetPipe, 'p'),
    ).toBe(true);
  });

  it('keeps the registered mock name when only its source is renamed', () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overridePipe(TargetPipe, { set: { name: 'sourceOnly' } });

    const fixture = MockRender(TargetPipe, { $implicit: 'original' });
    expect(ngMocks.formatText(fixture)).toBe('mock:original');
    expect(
      isMockOf(fixture.point.componentInstance, TargetPipe, 'p'),
    ).toBe(true);
  });

  it('uses the mock exported by an imported module when only its source is renamed', () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    @NgModule({ declarations: [mock], exports: [mock] })
    class PipesModule {}

    @NgModule({ exports: [PipesModule] })
    class PublicModule {}

    TestBed.configureTestingModule({ imports: [PublicModule] });
    TestBed.overridePipe(TargetPipe, { set: { name: 'sourceOnly' } });

    const fixture = MockRender(TargetPipe, { $implicit: 'original' });
    expect(ngMocks.formatText(fixture)).toBe('mock:original');
  });

  it('uses a mock that TestBed adds to the module exports', () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    @NgModule({ declarations: [mock] })
    class AddedExportModule {}

    TestBed.overrideModule(AddedExportModule, {
      add: { exports: [mock] },
    });
    TestBed.configureTestingModule({ imports: [AddedExportModule] });
    // The exported mock keeps its original name when only the source is renamed.
    TestBed.overridePipe(TargetPipe, { set: { name: 'sourceOnly' } });

    const fixture = MockRender(TargetPipe, { $implicit: 'original' });
    expect(ngMocks.formatText(fixture)).toBe('mock:original');
  });

  it('refreshes an installed factory when TestBed removes the mock export', async () => {
    const mock = MockPipe(TargetPipe, () => 'private');
    @NgModule({ declarations: [mock], exports: [mock] })
    class RemovedExportModule {}

    TestBed.configureTestingModule({
      declarations: [TargetPipe],
      imports: [RemovedExportModule],
    });
    TestBed.overridePipe(TargetPipe, { set: { name: 'publicPipe' } });
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();

    // The installed wrapper must now use the public name of the real pipe.
    TestBed.overrideModule(RemovedExportModule, {
      remove: { exports: [mock] },
    });
    await TestBed.compileComponents();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'pipe:first',
    );
  });

  it('ignores a private mock in an imported module', () => {
    const mock = MockPipe(TargetPipe, () => 'private');
    @NgModule({ declarations: [mock] })
    class PrivateModule {}

    TestBed.configureTestingModule({
      declarations: [TargetPipe],
      imports: [PrivateModule],
    });
    TestBed.overridePipe(TargetPipe, { set: { name: 'publicPipe' } });

    const fixture = MockRender(TargetPipe, { $implicit: 'original' });
    expect(ngMocks.formatText(fixture)).toBe('pipe:original');
  });

  it('leaves an installed mock wrapper alone when its source is renamed', () => {
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overridePipe(TargetPipe, { set: { name: 'sourceOnly' } });

    expect(
      ngMocks.formatText(render({ $implicit: 'original' })),
    ).toBe('mock:original');
  });

  it('uses the name embedded in a retained mock after TestBed resets', () => {
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [mock] });

    const fixture = MockRender(TargetPipe, { $implicit: 'first' });
    expect(ngMocks.formatText(fixture)).toBe('mock:first');
  });

  it('updates an installed wrapper when a renamed mock is declared later', async () => {
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.overridePipe(mock, { set: { name: 'renamed' } });
    TestBed.configureTestingModule({ declarations: [mock] });

    await TestBed.compileComponents();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'mock:first',
    );
  });

  it('restores the mock name when its source was renamed before registration', async () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    TestBed.overridePipe(TargetPipe, { set: { name: 'sourceOnly' } });
    TestBed.configureTestingModule({ declarations: [mock] });

    await TestBed.compileComponents();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'mock:first',
    );
  });

  it('updates installed wrappers when an import exposes a renamed mock', async () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    @NgModule({ declarations: [mock], exports: [mock] })
    class RenamedPipesModule {}

    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    TestBed.overridePipe(mock, { set: { name: 'renamed' } });
    TestBed.configureTestingModule({ imports: [RenamedPipesModule] });

    await TestBed.compileComponents();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'mock:first',
    );
  });

  it('updates wrappers installed before the mock is declared', async () => {
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overridePipe(mock, { set: { name: 'renamed' } });

    await TestBed.compileComponents();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'mock:first',
    );
  });

  it('tracks a rename on the registered mock when rendering its source', () => {
    const mock = MockPipe(TargetPipe, value => `mock:${value}`);
    TestBed.configureTestingModule({ declarations: [mock] });
    const render = MockRenderFactory(TargetPipe, ['$implicit']);
    render.configureTestBed();
    TestBed.overridePipe(mock, { set: { name: 'mockOnly' } });

    // Both the installed wrapper and a new factory must use the active declaration.
    const second = MockRenderFactory(TargetPipe, [
      '$implicit',
      'extra',
    ]);
    second.configureTestBed();
    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'mock:first',
    );
    expect(ngMocks.formatText(second({ $implicit: 'second' }))).toBe(
      'mock:second',
    );
  });

  it('refreshes a cached pipe mock for the active name and restores it after reset', () => {
    const builder = MockBuilder().mock(
      TargetPipe,
      value => `mock:${value}`,
    );
    builder.build();
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });
    TestBed.configureTestingModule(builder.build());

    // A literal template checks the registered name independently of the generated wrapper.
    const first = MockRender('{{ "first" | renamed }}');
    expect(ngMocks.formatText(first)).toBe('mock:first');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(builder.build());
    const second = MockRender('{{ "second" | originalName }}');
    expect(ngMocks.formatText(second)).toBe('mock:second');
  });
});
