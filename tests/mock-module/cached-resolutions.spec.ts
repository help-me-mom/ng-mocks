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
  MockRender,
  NG_MOCKS,
  ngMocks,
} from 'ng-mocks';

@Pipe({
  name: 'cachedResolution',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

@NgModule({ imports: [LeafModule], exports: [LeafModule] })
class CachedModule {}

@NgModule({ imports: [CachedModule], exports: [LeafPipe] })
class ProbeModule {}

@NgModule({ imports: [LeafModule, CachedModule] })
class SiblingModule {}

@NgModule({ imports: [LeafModule], exports: [LeafPipe] })
class DirectProbeModule {}

@NgModule({ imports: [LeafModule], providers: [LeafPipe] })
class ProviderProbeModule {}

@NgModule({ imports: [LeafModule], providers: [LeafPipe] })
class SecondProviderProbeModule {}

@Component({
  selector: 'cached-resolutions-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: "{{ 'value' | cachedResolution }}",
})
class HostComponent {}

@NgModule({ declarations: [HostComponent], imports: [LeafModule] })
class HostModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('MockModule:cached resolutions', () => {
  afterEach(() => {
    ngMocks.globalWipe(LeafModule);
    ngMocks.globalWipe(LeafPipe);
  });

  it('resolves a shared import and re-export once in a direct MockModule call', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return LeafModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class ForwardedModule {}

    ngMocks.globalKeep(LeafModule);
    const mock = MockModule(ForwardedModule);
    expect(reads).toBe(1);
    expect(MockModule(ForwardedModule)).toBe(mock);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [mock] });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('resolves a reference shared by a direct wrapper and its provider token once', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return LeafModule;
    });

    const mock = MockModule({
      ngModule: dependency,
      providers: [{ provide: dependency, useValue: 'provided' }],
    });

    expect(reads).toBe(1);
    expect(mock.ngModule).toBe(MockModule(LeafModule));
    expect(mock.providers!.length).toBe(1);
  });

  it('re-exports a real pipe from a previously generated module mock', () => {
    ngMocks.globalKeep(LeafModule);
    const cached = MockModule(CachedModule);
    expect(cached).not.toBe(CachedModule);
    expect(MockModule(CachedModule)).toBe(cached);

    // The re-export must resolve to the same pipe as the cached import.
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('reuses a globally kept import on a direct lookup and a later import', () => {
    ngMocks.globalKeep(LeafModule);
    MockModule(CachedModule);

    expect(MockModule(LeafModule)).toBe(LeafModule);
    TestBed.configureTestingModule({
      imports: [MockModule(ProviderProbeModule)],
    });
    expect(ngMocks.get(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('re-exports a pipe when a sibling resolved its module first', () => {
    ngMocks.globalKeep(LeafModule);
    MockModule(SiblingModule);

    // CachedModule first saw LeafModule after its sibling import had already resolved it.
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('re-exports the pipe from a directly imported generated module', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);

    @NgModule({ imports: [retained], exports: [LeafPipe] })
    class ExplicitProbeModule {}

    TestBed.configureTestingModule({
      imports: [ExplicitProbeModule],
    });
    const original = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(original)).toBe('real:value');
    TestBed.resetTestingModule();

    // The declaration imports the generated class itself, not its source module.
    TestBed.configureTestingModule({
      imports: [MockModule(ExplicitProbeModule)],
    });
    const mocked = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(mocked)).toBe('real:value');
  });

  it('provides the original mock after a directly imported module loses its temporary override', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('real:value');
    ngMocks.globalWipe(LeafPipe);

    @NgModule({ imports: [retained], providers: [LeafPipe] })
    class ExplicitProviderModule {}

    const during = MockModule(ExplicitProviderModule);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [during] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
  });

  it('uses the same generated replacement before and after the first cache hit', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);
    ngMocks.globalReplace(LeafModule, retained);

    // Both probes provide the pipe declared by the selected replacement.
    const first = MockModule(ProviderProbeModule);
    const second = MockModule(SecondProviderProbeModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect(ngMocks.findInstance(LeafPipe).transform('value')).toBe(
      'real:value',
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [second] });
    expect(ngMocks.findInstance(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('keeps historical pipe choices from a foreign replacement out of both probes', () => {
    ngMocks.globalKeep(LeafPipe);
    const foreign = MockModule(CachedModule);
    ngMocks.globalWipe(LeafPipe);
    ngMocks.globalReplace(LeafModule, foreign);

    const first = MockModule(ProviderProbeModule);
    const second = MockModule(SecondProviderProbeModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [second] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
  });

  it('uses a retained module override only while its mixed TestBed is active', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(getMockedNgDefOf(LeafModule, 'm')).toBe(retained);
    expect(ngMocks.formatText(active)).toBe('real:value');

    // Drop the global rule. The active TestBed still uses its kept pipe.
    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);
    const during = MockModule(ProviderProbeModule);
    expect(MockModule(LeafModule)).toBe(retained);
    TestBed.resetTestingModule();

    // Both parents import the child with its original mocked pipe after reset.
    const after = MockModule(DirectProbeModule);
    TestBed.configureTestingModule({ imports: [during] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [after] });
    const restored = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(restored)).toBe('');
  });

  it('re-exports the pipe from a mock supplied through the NG_MOCKS token', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);

    // The fixture supplies the retained class directly. It still declares the real pipe.
    TestBed.configureTestingModule({
      imports: [retained],
      providers: [
        {
          provide: NG_MOCKS,
          useValue: new Map([[LeafModule, retained]]),
        },
      ],
    });
    MockRender('');
    expect(MockModule(LeafModule)).toBe(retained);
    const probe = MockModule(DirectProbeModule);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [probe] });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  describe('with a different module mock in the active fixture', () => {
    beforeEach(() => {
      const cached = MockModule(LeafModule);
      TestBed.configureTestingModule(
        MockBuilder().mock(LeafModule).keep(LeafPipe).build(),
      );
      MockRender('');
      expect(getMockedNgDefOf(LeafModule, 'm')).not.toBe(cached);
    });

    it('re-exports the real pipe used by the fixture', () => {
      const probe = MockModule(DirectProbeModule);
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({ imports: [probe] });
      const fixture = MockRender("{{ 'value' | cachedResolution }}");
      expect(ngMocks.formatText(fixture)).toBe('real:value');
    });

    it('re-exports the same pipe after another build mocks it', () => {
      const selected = getMockedNgDefOf(LeafModule, 'm');
      // Build another graph for the same source while the fixture stays active.
      MockBuilder().mock(LeafModule).build();
      expect(MockModule(LeafModule)).toBe(selected);
      const probe = MockModule(DirectProbeModule);
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({ imports: [probe] });
      const fixture = MockRender("{{ 'value' | cachedResolution }}");
      expect(ngMocks.formatText(fixture)).toBe('real:value');
    });
  });
});
