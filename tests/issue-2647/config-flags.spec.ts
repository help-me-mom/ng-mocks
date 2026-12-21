import { Directive, Injectable, NgModule } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class MissingService {
  public value = 'real';
}

@Directive({
  selector: '[showOptions]',
  ['standalone' as never]: false,
})
class ShowDirective {}

@Directive({
  selector: '[showOptions]',
  ['standalone' as never]: false,
})
class OtherDirective {}

@NgModule({})
class EmptyModule {}

@NgModule({
  declarations: [ShowDirective],
  providers: [MissingService],
})
class FeatureModule {}

const missing = 'Error: MockBuilder has found a missing dependency: ';
const guidance =
  '. It means no module provides it. Please, use the "export" flag if you want to add it explicitly. ' +
  'https://ng-mocks.sudo.eu/api/MockBuilder#export-flag';

/**
 * Unrelated builder options could disable strict dependency checks or erase
 * configured defaults. Check explicit opt-outs, local overrides and rendering
 * of private declarations in strict and flexible chains.
 * @see https://github.com/help-me-mom/ng-mocks/issues/2647
 */
describe('issue-2647:configuration flags', () => {
  it('checks a missing service with empty keep options', () => {
    const builder = MockBuilder(undefined, EmptyModule).keep(
      MissingService,
      {},
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + MissingService.name + guidance),
    );
  });

  it('still checks a service when export is false', () => {
    const builder = MockBuilder(undefined, EmptyModule).keep(
      MissingService,
      { export: false },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + MissingService.name + guidance),
    );
  });

  it('checks a service when a forwarded dependency flag is undefined', () => {
    const builder = MockBuilder(undefined, EmptyModule).keep(
      MissingService,
      { dependency: undefined },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + MissingService.name + guidance),
    );
  });

  it('checks a missing service with a precise override', () => {
    const builder = MockBuilder(undefined, EmptyModule).mock(
      MissingService,
      { value: 'stub' },
      { precise: true },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + MissingService.name + guidance),
    );
  });

  it('checks a missing directive with render options', () => {
    const builder = MockBuilder(undefined, EmptyModule).mock(
      ShowDirective,
      { render: true },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + ShowDirective.name + guidance),
    );
  });

  it('checks a missing replacement with empty options', () => {
    const builder = MockBuilder(undefined, EmptyModule).replace(
      ShowDirective,
      OtherDirective,
      {},
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + ShowDirective.name + guidance),
    );
  });

  it('keeps the precise override of a registered dependency', async () => {
    const stub = { value: 'stub' };
    await MockBuilder(undefined, FeatureModule).mock(
      MissingService,
      stub,
      { precise: true },
    );

    expect(ngMocks.get(MissingService)).toBe(stub);
  });

  it('keeps an explicit root when setting precise on the chain', async () => {
    const stub = { value: 'stub' };
    await MockBuilder(undefined, [EmptyModule, MissingService]).mock(
      MissingService,
      stub,
      { precise: true },
    );

    expect(ngMocks.get(MissingService)).toBe(stub);
  });

  it('lets an explicit export add the service to the test', async () => {
    await MockBuilder(undefined, EmptyModule).keep(MissingService, {
      export: true,
    });
    expect(ngMocks.get(MissingService).value).toBe('real');
  });

  it('honors an explicit opt-out from dependency checking', async () => {
    await MockBuilder(undefined, EmptyModule).keep(MissingService, {
      dependency: false,
    });
    expect(ngMocks.get(MissingService).value).toBe('real');
  });

  it('exports private declarations after configuring the initial mock module', async () => {
    await MockBuilder(undefined, FeatureModule)
      .mock(FeatureModule, {})
      .mock(ShowDirective, { render: true });

    const fixture = MockRender('<span *showOptions>visible</span>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('exports a private directive with render options in flex mode', async () => {
    await MockBuilder()
      .mock(FeatureModule)
      .mock(ShowDirective, { render: true });

    const fixture = MockRender('<span *showOptions>visible</span>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });
});

describe('issue-2647:default flags', () => {
  afterEach(() => ngMocks.defaultConfig(ShowDirective));

  it('uses the default dependency flag with local render options', async () => {
    ngMocks.defaultConfig(ShowDirective, { dependency: false });
    await MockBuilder(undefined, EmptyModule).mock(ShowDirective, {
      render: true,
    });

    const fixture = MockRender('<span *showOptions>visible</span>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('uses the default export flag with local render options', async () => {
    ngMocks.defaultConfig(ShowDirective, { export: true });
    await MockBuilder(undefined, EmptyModule).mock(ShowDirective, {
      render: true,
    });

    const fixture = MockRender('<span *showOptions>visible</span>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('applies defaults when no local options are given', async () => {
    ngMocks.defaultConfig(ShowDirective, {
      export: true,
      render: true,
    });
    await MockBuilder(undefined, EmptyModule).mock(ShowDirective);

    const fixture = MockRender('<span *showOptions>visible</span>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('keeps a local dependency requirement over a default opt-out', () => {
    ngMocks.defaultConfig(ShowDirective, { dependency: false });
    const builder = MockBuilder(undefined, EmptyModule).mock(
      ShowDirective,
      { dependency: true },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + ShowDirective.name + guidance),
    );
  });

  it('keeps a local export flag over a default export', () => {
    ngMocks.defaultConfig(ShowDirective, { export: true });
    const builder = MockBuilder(undefined, EmptyModule).mock(
      ShowDirective,
      { export: false },
    );
    expect(() => builder.build()).toThrow(
      new Error(missing + ShowDirective.name + guidance),
    );
  });

  it('checks a missing dependency again after clearing the default', () => {
    const builder = MockBuilder(undefined, EmptyModule).mock(
      ShowDirective,
      { render: true },
    );
    ngMocks.defaultConfig(ShowDirective, { dependency: false });
    builder.build();
    ngMocks.defaultConfig(ShowDirective);
    expect(() => builder.build()).toThrow(
      new Error(missing + ShowDirective.name + guidance),
    );
  });
});
