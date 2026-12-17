import {
  ClassProvider,
  Component,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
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

@Pipe({
  name: 'activeResolution',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

@NgModule({
  imports: [LeafModule],
  providers: [LeafPipe],
  exports: [LeafPipe],
})
class DirectProbeModule {}

@Component({
  selector: 'active-resolution-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: "{{ 'value' | activeResolution }}",
})
class HostComponent {}

@NgModule({ declarations: [HostComponent], imports: [LeafModule] })
class HostModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764', () => {
  afterEach(() => ngMocks.globalWipe(LeafPipe));

  it('isolates a generated pipe provider from edits to an earlier build', async () => {
    const wrapper = { ngModule: LeafModule, providers: [LeafPipe] };
    const builder = MockBuilder().mock(wrapper);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);
    const provider: ClassProvider = first.providers[0];
    expect(provider.useClass).not.toBe(LeafPipe);
    provider.useClass = LeafPipe;

    await MockBuilder().mock(wrapper);

    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
    expect(provider.useClass).toBe(LeafPipe);
  });

  describe('kept provider values', () => {
    const TOKEN = new InjectionToken<{ pipe: typeof LeafPipe }>(
      'pipe',
    );
    afterEach(() => ngMocks.globalWipe(TOKEN));

    it('uses the imported pipe class inside a kept provider value', () => {
      const retained = MockModule(LeafModule);
      TestBed.configureTestingModule({ imports: [retained] });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      TestBed.resetTestingModule();

      const value = { pipe: LeafPipe };
      ngMocks.globalKeep(TOKEN);
      @NgModule({
        imports: [retained],
        exports: [LeafPipe],
        providers: [LeafPipe, { provide: TOKEN, useValue: value }],
      })
      class ParentModule {}

      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });

      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      expect(isMockOf(ngMocks.get(LeafPipe), LeafPipe)).toBe(true);
      expect(
        ngMocks.get(LeafPipe).transform('value'),
      ).toBeUndefined();
      expect(value.pipe).toBe(LeafPipe);
    });
  });

  it('keeps the pipe declaration mocked when a real wrapper supplies its value', () => {
    @NgModule({})
    class WrapperModule {}
    const supplied = new LeafPipe();

    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: WrapperModule,
          providers: [{ provide: LeafPipe, useValue: supplied }],
        },
        MockModule(LeafModule),
      ],
    });

    // The wrapper uses the pipe only as a token. The mock module owns the template pipe.
    const fixture = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.get(LeafPipe)).toBe(supplied);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('keeps the pipe declaration mocked when a real module supplies its value', () => {
    const supplied = new LeafPipe();
    @NgModule({
      providers: [{ provide: LeafPipe, useValue: supplied }],
    })
    class ValueModule {}

    TestBed.configureTestingModule({
      imports: [ValueModule, MockModule(LeafModule)],
    });

    // The module provider must keep its value when the sibling selects a mock pipe.
    const fixture = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.get(LeafPipe)).toBe(supplied);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('mocks a separate pipe value when the import keeps the real pipe', async () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);
    @NgModule({
      imports: [retained],
      providers: [
        {
          provide: LeafPipe,
          useValue: { transform: () => 'custom' },
        },
      ],
    })
    class RecipeModule {}

    await MockBuilder().mock(RecipeModule).mock(LeafPipe);

    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
  });

  it('re-exports and provides the restored mock after reset', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(getMockedNgDefOf(LeafModule, 'm')).toBe(retained);
    expect(ngMocks.formatText(active)).toBe('real:value');

    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);
    const parent = MockModule(DirectProbeModule);
    expect(MockModule(LeafModule)).toBe(retained);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [parent] });
    const restored = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(restored)).toBe('');
    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();

    // Reusing the parent must not change the child when imported on its own.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [retained] });
    const child = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(child)).toBe('');
  });

  it('re-exports and provides a kept pipe after a temporary mock', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalMock(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('');

    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);
    const parent = MockModule(DirectProbeModule);
    expect(MockModule(LeafModule)).toBe(retained);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [parent] });
    const restored = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(restored)).toBe('real:value');
    expect(ngMocks.get(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('uses the pipe from an explicitly imported mock even after a later global keep', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);

    @NgModule({
      imports: [retained],
      providers: [LeafPipe],
      exports: [LeafPipe],
    })
    class ExplicitModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(ExplicitModule)],
    });
    const fixture = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
  });

  it('uses the imported mock for a bare provider when the builder keeps the pipe', async () => {
    const retained = MockModule(LeafModule);

    @NgModule({
      imports: [retained],
      providers: [LeafPipe],
      exports: [LeafPipe],
    })
    class ExplicitModule {}

    await MockBuilder().mock(ExplicitModule).keep(LeafPipe);

    const fixture = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
  });

  it('uses the mocked import for a kept parent', async () => {
    await MockBuilder().keep(DirectProbeModule).mock(LeafModule);

    const fixture = MockRender("{{ 'value' | activeResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
  });

  it('updates a kept parent when only its bare provider changes', async () => {
    const retained = MockModule(LeafModule);

    @NgModule({ imports: [retained], providers: [LeafPipe] })
    class KeptModule {}

    await MockBuilder().keep(KeptModule);

    expect(ngMocks.get(LeafPipe).transform('value')).toBeUndefined();
  });
});
