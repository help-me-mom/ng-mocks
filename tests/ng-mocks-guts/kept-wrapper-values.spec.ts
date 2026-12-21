import {
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockModule, ngMocks } from 'ng-mocks';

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

@NgModule({})
class ConfigModule {}

/**
 * A configured module can supply a value before its declaration is available.
 * Check both import orders and preserve the original wrapper and shared value.
 */
describe('ng-mocks-guts:kept wrapper values', () => {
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
});
