import {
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

@NgModule({ providers: [provider] })
class SettingsModule {}

/**
 * The pipe referenced by a kept value may belong to a sibling module.
 * Check both import orders and reuse after adding or removing the sibling.
 */
describe('ng-mocks-guts:kept sibling values', () => {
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
});
