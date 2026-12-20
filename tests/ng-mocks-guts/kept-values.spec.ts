import {
  forwardRef,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockModule,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'leaf', ['standalone' as never]: false })
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

const TOKEN = new InjectionToken<{ pipe: typeof LeafPipe }>('pipe');
// Keep identity assertions meaningful when View Engine copies plain objects.
class PipeReference {
  public pipe = LeafPipe;
}

const value = new PipeReference();
const provider = { provide: TOKEN, useValue: value };

@NgModule({ imports: [LeafModule], providers: [provider] })
class ParentModule {}

@NgModule({ imports: [ParentModule] })
class OuterModule {}

@NgModule({})
class ConfigModule {}

@NgModule({ providers: [provider] })
class SettingsModule {}

/**
 * A kept settings value could point to the wrong pipe when a sibling module changed or loaded later.
 * These cases change import order and reuse cached modules with the pipe kept, mocked or absent.
 * Shared values, multi providers and wrappers must retain their links.
 * Remapping must leave the source intact and avoid reading getters early.
 */
describe('ng-mocks-guts:kept values', () => {
  it('uses the pipe from a later mocked module in a kept builder module', async () => {
    await MockBuilder().keep(SettingsModule).mock(LeafModule);
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses the pipe from a later sibling in a mocked parent module', () => {
    @NgModule({
      imports: [SettingsModule, LeafModule],
      exports: [LeafModule],
    })
    class SettingsOwnerModule {}

    ngMocks.globalKeep(TOKEN);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(SettingsOwnerModule)],
      });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      expect(selected).not.toBe(LeafPipe);
      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('uses a sibling added after its settings module was cached', () => {
    @NgModule({ imports: [SettingsModule] })
    class SettingsBeforeModule {}

    @NgModule({
      imports: [SettingsModule, LeafModule],
      exports: [LeafModule],
    })
    class SettingsAfterModule {}

    ngMocks.globalKeep(TOKEN);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(SettingsBeforeModule)],
      });
      expect(ngMocks.get(TOKEN)).toBe(value);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(SettingsAfterModule)],
      });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      expect(selected).not.toBe(LeafPipe);
      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('forgets a sibling removed after its settings module was cached', () => {
    @NgModule({
      imports: [SettingsModule, LeafModule],
      exports: [LeafModule],
    })
    class WithSettingsPageModule {}

    @NgModule({ imports: [SettingsModule] })
    class WithoutSettingsPageModule {}

    ngMocks.globalKeep(TOKEN);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(WithSettingsPageModule)],
      });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      expect(selected).not.toBe(LeafPipe);
      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(WithoutSettingsPageModule)],
      });
      expect(ngMocks.get(TOKEN)).toBe(value);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('forgets an earlier sibling when the next parent omits it', () => {
    @NgModule({
      imports: [LeafModule, SettingsModule],
      exports: [LeafModule],
    })
    class EarlierLeafModule {}

    @NgModule({ imports: [SettingsModule] })
    class RemovedLeafModule {}

    ngMocks.globalKeep(TOKEN);
    try {
      const current = MockModule(EarlierLeafModule);
      expect(MockModule(EarlierLeafModule)).toBe(current);
      TestBed.configureTestingModule({ imports: [current] });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      expect(selected).not.toBe(LeafPipe);
      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(RemovedLeafModule)],
      });
      expect(ngMocks.get(TOKEN)).toBe(value);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('updates a shared feature when the next parent supplies a sibling', () => {
    @NgModule({ imports: [SettingsModule] })
    class SharedSettingsModule {}

    @NgModule({ imports: [SharedSettingsModule] })
    class SettingsWithoutPipeModule {}

    @NgModule({
      imports: [SharedSettingsModule, LeafModule],
      exports: [LeafModule],
    })
    class SettingsWithPipeModule {}

    ngMocks.globalKeep(TOKEN);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(SettingsWithoutPipeModule)],
      });
      expect(ngMocks.get(TOKEN)).toBe(value);
      TestBed.resetTestingModule();
      const current = MockModule(SettingsWithPipeModule);
      expect(MockModule(SettingsWithPipeModule)).toBe(current);
      TestBed.configureTestingModule({ imports: [current] });
      const selected = getMockedNgDefOf(LeafPipe, 'p');
      expect(selected).not.toBe(LeafPipe);
      expect(ngMocks.get(TOKEN).pipe).toBe(selected);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('keeps a pipe when the parent directly re-exports it from a kept module', () => {
    @NgModule({
      imports: [SettingsModule, LeafModule],
      exports: [LeafPipe],
    })
    class SettingsReexportModule {}

    ngMocks.globalKeep(TOKEN);
    ngMocks.globalKeep(LeafModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(SettingsReexportModule)],
      });
      expect(ngMocks.get(TOKEN)).toBe(value);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(LeafModule);
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('leaves a declaration alone if the sibling owner is absent on reuse', () => {
    @NgModule({ imports: [SettingsModule, LeafModule] })
    class SettingsWithLeafModule {}

    @NgModule({ imports: [SettingsModule] })
    class SettingsOnlyModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, SettingsWithLeafModule),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, SettingsOnlyModule),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
  });

  it('leaves a configured module value alone without a matching declaration', () => {
    ngMocks.globalKeep(TOKEN);
    try {
      const configured = MockModule({
        ngModule: ConfigModule,
        providers: [provider],
      });
      TestBed.configureTestingModule({ imports: [configured] });
      expect(ngMocks.get(TOKEN)).toBe(value);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(TOKEN);
    }
  });

  it('uses the pipe mock in a value from the unpacked module', () => {
    TestBed.configureTestingModule(ngMocks.guts(TOKEN, ParentModule));
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses the pipe mock in a value from a nested module', () => {
    TestBed.configureTestingModule(ngMocks.guts(TOKEN, OuterModule));
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses the pipe mock even when the value comes before its declaration', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [provider, LeafPipe]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('keeps the original class after the earlier pipe mock was cached', () => {
    TestBed.configureTestingModule(ngMocks.guts(TOKEN, ParentModule));
    expect(getMockedNgDefOf(LeafPipe, 'p')).not.toBe(LeafPipe);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, LeafPipe], ParentModule),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('shares the remapped value across tokens without changing the source', () => {
    const other = new InjectionToken<typeof value>('other');
    TestBed.configureTestingModule(
      ngMocks.guts(
        [TOKEN, other],
        [ParentModule, { provide: other, useValue: value }],
      ),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(ngMocks.get(other)).toBe(ngMocks.get(TOKEN));
    expect(value.pipe).toBe(LeafPipe);
  });

  it('preserves repeated multi entries and remaps the shared value once', () => {
    const multi = new InjectionToken<Array<typeof value>>('pipes');
    const recipe = { provide: multi, useValue: value, multi: true };
    TestBed.configureTestingModule(
      ngMocks.guts(multi, [LeafPipe, recipe, recipe]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    const entries = ngMocks.get(multi);
    expect(entries.length).toBe(2);
    expect(entries[0].pipe).toBe(selected);
    expect(entries[1]).toBe(entries[0]);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('leaves a kept value getter to Angular', () => {
    let reads = 0;
    const recipe = {
      provide: TOKEN,
      get useValue() {
        reads += 1;
        return value;
      },
    };
    const metadata = ngMocks.guts(TOKEN, recipe);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TOKEN)).toBe(value);
    expect(reads).toBeGreaterThan(0);
  });

  it('does not read a multi getter for an unchanged kept value', () => {
    let reads = 0;
    const recipe = {
      provide: TOKEN,
      useValue: value,
      get multi() {
        reads += 1;
        return false;
      },
    };
    const metadata = ngMocks.guts(TOKEN, recipe);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TOKEN)).toBe(value);
  });

  it('uses the pipe mock for a forwarded provider token', () => {
    const recipe = {
      provide: forwardRef(() => TOKEN),
      useValue: value,
    };
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [recipe, LeafPipe]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(recipe.useValue.pipe).toBe(LeafPipe);
  });

  it('remaps inherited data without changing the prototype recipe', () => {
    const parent = { useValue: value };
    const recipe: typeof provider = Object.create(parent);
    recipe.provide = TOKEN;
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [recipe, LeafPipe]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(parent.useValue.pipe).toBe(LeafPipe);
  });

  it('keeps a pipe selected directly after caching its module', () => {
    MockModule(LeafModule);
    expect(getMockedNgDefOf(LeafPipe, 'p')).not.toBe(LeafPipe);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, LeafPipe], provider),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
  });

  it('keeps a pipe exported by a module after caching its mock', () => {
    MockModule(LeafModule);
    expect(getMockedNgDefOf(LeafPipe, 'p')).not.toBe(LeafPipe);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, LeafModule], provider),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
  });

  it('uses a declaration after a configured module without editing the wrapper', () => {
    const wrapper = { ngModule: ConfigModule, providers: [provider] };
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [wrapper, LeafPipe]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(wrapper.providers[0]).toBe(provider);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses a declaration before a configured module without editing the wrapper', () => {
    const wrapper = { ngModule: ConfigModule, providers: [provider] };
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [LeafPipe, wrapper]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(wrapper.providers[0]).toBe(provider);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses the pipe from a later module in a configured module', () => {
    const wrapper = { ngModule: ConfigModule, providers: [provider] };
    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, [wrapper, LeafModule]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(wrapper.providers[0]).toBe(provider);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('shares a kept value between a configured module and a later module', () => {
    const other = new InjectionToken<typeof value>('other');
    const wrapper = {
      ngModule: ConfigModule,
      providers: [{ provide: other, useValue: value }],
    };
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, other], [wrapper, ParentModule]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(other).pipe).toBe(selected);
    expect(ngMocks.get(other)).toBe(ngMocks.get(TOKEN));
    expect(value.pipe).toBe(LeafPipe);
  });

  it('shares a kept value between a module and a later configured module', () => {
    const other = new InjectionToken<typeof value>('other');
    const wrapper = {
      ngModule: ConfigModule,
      providers: [{ provide: other, useValue: value }],
    };
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, other], [ParentModule, wrapper]),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(other).pipe).toBe(selected);
    expect(ngMocks.get(other)).toBe(ngMocks.get(TOKEN));
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses a declaration from a later sibling import', () => {
    @NgModule({ imports: [SettingsModule, LeafModule] })
    class SettingsFirstModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, SettingsFirstModule),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('refreshes sibling providers when the declaration is later kept', () => {
    @NgModule({ imports: [SettingsModule, LeafModule] })
    class SettingsPolicyModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, SettingsPolicyModule),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, LeafModule], SettingsPolicyModule),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('uses a declaration from an earlier sibling import', () => {
    @NgModule({ imports: [LeafModule, SettingsModule] })
    class SettingsLastModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(TOKEN, SettingsLastModule),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('remaps the providers of a nested kept configured module', () => {
    const wrapper = { ngModule: ConfigModule, providers: [provider] };
    @NgModule({ imports: [wrapper, LeafModule] })
    class ConfiguredSettingsModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, ConfigModule], ConfiguredSettingsModule),
    );
    const selected = getMockedNgDefOf(LeafPipe, 'p');
    expect(selected).not.toBe(LeafPipe);
    expect(ngMocks.get(TOKEN).pipe).toBe(selected);
    expect(wrapper.providers[0]).toBe(provider);
    expect(value.pipe).toBe(LeafPipe);
  });

  it('leaves unrelated provider getters on a kept module to Angular', () => {
    const other = new InjectionToken<string>('other');
    let reads = 0;
    const recipe = {
      get provide() {
        reads += 1;
        return other;
      },
      useValue: 'other',
    };

    @NgModule({ providers: [recipe] })
    class KeptModule {}

    const metadata = ngMocks.guts([TOKEN, KeptModule], provider);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(other)).toBe('other');
    expect(ngMocks.get(TOKEN)).toBe(value);
  });

  it('keeps the original value when the pipe is also kept', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([TOKEN, LeafPipe], ParentModule),
    );
    expect(ngMocks.get(TOKEN)).toBe(value);
    expect(value.pipe).toBe(LeafPipe);
  });
});
