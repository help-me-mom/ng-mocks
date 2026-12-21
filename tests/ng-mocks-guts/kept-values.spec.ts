import {
  forwardRef,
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

@NgModule({ imports: [ParentModule] })
class OuterModule {}

/**
 * A kept provider can refer to a mocked pipe through its value.
 * Check remapping, shared references and lazy getters without changing the source.
 */
describe('ng-mocks-guts:kept values', () => {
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
