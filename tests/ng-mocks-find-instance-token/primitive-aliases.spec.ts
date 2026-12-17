import {
  Directive,
  forwardRef,
  InjectionToken,
  Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find-instance-token:primitive aliases', () => {
  it('excludes a local alias that resolves to an inherited primitive', () => {
    const theme = new InjectionToken<string>('theme');
    @Directive({
      selector: '[parentAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'source', useValue: 'dark' },
        { provide: theme, useExisting: 'source' },
      ],
    })
    class ParentAlias {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: theme, useExisting: 'source' }],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(theme)).toBe('dark');
    expect(ngMocks.get(child, theme, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, theme, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(fixture, theme)).toEqual(['dark']);
    expect(ngMocks.findInstances(child, theme)).toEqual([]);
  });

  it('excludes an inherited alias that replaces a value through a token getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Directive({
      selector: '[getterAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useValue: true },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
      ],
    })
    class GetterAlias {}

    TestBed.configureTestingModule({
      declarations: [GetterAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span getterAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    // Angular keeps one token for the two registrations on the child.
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('excludes a token getter alias beside a multi provider', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<string[]>('items');
    let reads = 0;
    @Directive({
      selector: '[multiAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: items, useValue: 'first', multi: true },
        { provide: items, useValue: 'second', multi: true },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
      ],
    })
    class MultiAlias {}

    TestBed.configureTestingModule({
      declarations: [MultiAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span multiAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // Both multi entries occupy one slot. Only the alias can provide the remaining token.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(compiledReads);
  });

  it('distinguishes a token getter alias from a forwarded value after a multi provider', () => {
    const items = new InjectionToken<string[]>('items');
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[multiKeys]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: items, useValue: 'first', multi: true },
        { provide: items, useValue: 'second', multi: true },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class MultiKeys {}

    TestBed.configureTestingModule({
      declarations: [MultiKeys],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    const fixture = MockRender('<span multiKeys></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    // Both keys follow the one slot occupied by the multi provider.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(false);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(compiledReads);
  });

  it('excludes an inherited alias beside forwarded multi keys', () => {
    const items = new InjectionToken<string[]>('items');
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[forwardedMultiKeys]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return items;
          }),
          useValue: 'first',
          multi: true,
        },
        {
          provide: forwardRef(() => items),
          useValue: 'second',
          multi: true,
        },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class ForwardedMultiKeys {}

    TestBed.configureTestingModule({
      declarations: [ForwardedMultiKeys],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    const fixture = MockRender('<span forwardedMultiKeys></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // Both references resolve to one multi slot before the two distinct keys.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(false);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(compiledReads);
  });

  it('keeps a local value beside a forwarded alias with a multi getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<boolean[]>('items');
    let reads = 0;
    @Directive({
      selector: '[forwardedMultiGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useValue: false },
        {
          provide: forwardRef(() => {
            reads += 1;
            return items;
          }),
          get multi() {
            reads += 1;
            return true;
          },
          useExisting: 'source',
        },
        { provide: items, multi: true, useValue: true },
      ],
    })
    class ForwardedMultiGetter {}

    TestBed.configureTestingModule({
      declarations: [ForwardedMultiGetter],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useValue: false },
      ],
    });
    const fixture = MockRender('<span forwardedMultiGetter></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // The alias belongs to the multi array even though its value equals the local token.
    expect(ngMocks.get(child, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstances(child, enabled)).toEqual([false]);
    expect(ngMocks.get(child, items)).toEqual([false, true]);
    expect(reads).toBe(compiledReads);
  });

  it('keeps a singleton alias when its multi getter returns false', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<string[]>('items');
    class LocalService {}
    let reads = 0;
    @Directive({
      selector: '[singletonAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        LocalService,
        { provide: items, multi: true, useValue: 'first' },
        { provide: items, multi: true, useValue: 'second' },
        {
          provide: enabled,
          get multi() {
            reads += 1;
            return false;
          },
          useExisting: 'source',
        },
      ],
    })
    class SingletonAlias {}

    TestBed.configureTestingModule({
      declarations: [SingletonAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span singletonAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, LocalService)).toBe(
      child.injector.get(LocalService),
    );
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(compiledReads);
  });

  it('excludes an inherited alias after a forwarded multi recipe', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<string[]>('items');
    let reads = 0;
    @Directive({
      selector: '[forwardedMultiRecipe]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: items, multi: true, useValue: 'first' },
        forwardRef(() => {
          reads += 1;
          return { provide: items, multi: true, useValue: 'second' };
        }),
        {
          provide: enabled,
          get multi() {
            reads += 1;
            return false;
          },
          useExisting: 'source',
        },
      ],
    })
    class ForwardedMultiRecipe {}

    TestBed.configureTestingModule({
      declarations: [ForwardedMultiRecipe],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span forwardedMultiRecipe></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // The forward reference supplies the second multi entry. The alias stays separate.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(compiledReads);
  });

  it('keeps a direct TestBed override of a replaced primitive alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    @Directive({
      selector: '[overriddenAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useValue: true },
        {
          get provide() {
            return enabled;
          },
          useExisting: 'source',
        },
      ],
    })
    class OverriddenAlias {}

    TestBed.configureTestingModule({
      declarations: [OverriddenAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    TestBed.overrideProvider(enabled, { useValue: false });
    const fixture = MockRender('<span overriddenAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([
      false,
      false,
    ]);
  });

  it('matches an overridden token getter by position beside an unrelated token', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    @Directive({
      selector: '[orderedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: '', useValue: true },
        {
          get provide() {
            return enabled;
          },
          useExisting: 'source',
        },
      ],
    })
    class OrderedAlias {}

    TestBed.configureTestingModule({
      declarations: [OrderedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    TestBed.overrideProvider(enabled, { useValue: false });
    const fixture = MockRender('<span orderedAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, enabled, undefined)).toBe(false);
    expect(ngMocks.get<boolean>(child, '')).toBe(true);
  });

  it('keeps a forwarded value when TestBed reorders a token getter alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const stable = new InjectionToken<boolean>('stable');
    let reads = 0;
    @Directive({
      selector: '[reorderedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: forwardRef(() => stable), useExisting: 'source' },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class ReorderedAlias {}

    TestBed.configureTestingModule({
      declarations: [ReorderedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: other, useValue: false },
        { provide: stable, useExisting: 'source' },
      ],
    });
    TestBed.overrideProvider(enabled, { useValue: false });
    const fixture = MockRender('<span reorderedAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(other)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(child, other, undefined)).toBe(false);
    expect(ngMocks.findInstances(child, other)).toEqual([false]);
    // The alias before the reordered entries still refers to the module value.
    expect(ngMocks.get(child, stable, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, stable)).toEqual([]);
    expect(reads).toBe(compiledReads);
  });

  it('keeps an inherited getter alias beside an overridden forwarded token', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[unchangedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class UnchangedAlias {}

    TestBed.configureTestingModule({
      declarations: [UnchangedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    TestBed.overrideProvider(other, { useValue: true });
    const fixture = MockRender('<span unchangedAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    // View Engine overrides the resolved token. Ivy sees the forward reference first.
    const expected = !('ɵdir' in UnchangedAlias);
    expect(child.injector.get(other)).toBe(expected);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(expected);
    expect(reads).toBe(compiledReads);
  });

  it('keeps an inherited alias when TestBed patches another directive on the same element', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const extra = new InjectionToken<boolean>('extra');
    let reads = 0;
    @Directive({
      selector: '[unpatched]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class Unpatched {}

    @Directive({
      selector: '[patched]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: extra, useExisting: 'source' }],
    })
    class Patched {}

    TestBed.configureTestingModule({
      declarations: [Unpatched, Patched],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    TestBed.overrideProvider(other, { useValue: true });
    TestBed.overrideProvider(extra, { useValue: true });
    const fixture = MockRender('<span unpatched patched></span>');
    const child = ngMocks.find(fixture, 'span');
    // The engines differ on the forwarded token. Both replace the direct alias.
    const forwarded = child.injector.get(other);
    expect(child.injector.get(extra)).toBe(true);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(forwarded);
    expect(ngMocks.get(child, extra, undefined)).toBe(true);
    expect(reads).toBe(compiledReads);
  });

  it('keeps an inherited alias when TestBed patches a different provider on the same directive', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const extra = new InjectionToken<boolean>('extra');
    let reads = 0;
    @Directive({
      selector: '[patchedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
        { provide: extra, useExisting: 'source' },
      ],
    })
    class PatchedAlias {}

    TestBed.configureTestingModule({
      declarations: [PatchedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    TestBed.overrideProvider(other, { useValue: false });
    TestBed.overrideProvider(extra, { useValue: true });
    const fixture = MockRender('<span patchedAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    // Ivy overrides the direct token before resolving the forwarded token.
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(false);
    expect(ngMocks.get(child, extra, undefined)).toBe(true);
    expect(reads).toBe(compiledReads);
  });

  it('preserves forwarded aliases when another directive reorders its static providers', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const extra = new InjectionToken<boolean>('extra');
    @Directive({
      selector: '[forwardedPair]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: forwardRef(() => enabled), useExisting: 'source' },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class ForwardedPair {}

    @Directive({
      selector: '[staticPair]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: extra, useValue: false },
        { provide: 'next', useValue: 'unchanged' },
      ],
    })
    class StaticPair {}

    TestBed.configureTestingModule({
      declarations: [ForwardedPair, StaticPair],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: false },
      ],
    });
    // TestBed moves the overridden provider after 'next' in Ivy.
    TestBed.overrideProvider(extra, { useValue: true });
    const fixture = MockRender(
      '<span forwardedPair staticPair></span>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.get(child, other, undefined)).toBe(false);
    expect(ngMocks.get(child, extra, undefined)).toBe(true);
    expect(ngMocks.get<string>(child, 'next')).toBe('unchanged');
  });

  it('keeps an equal local value that replaces an alias through a token getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Directive({
      selector: '[getterValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: 'source' },
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useValue: false,
        },
      ],
    })
    class GetterValue {}

    TestBed.configureTestingModule({
      declarations: [GetterValue],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span getterValue></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstance(child, enabled, undefined)).toBe(
      false,
    );
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([
      false,
      false,
    ]);
    expect(reads).toBe(compiledReads);
  });

  it('excludes a forwarded primitive alias through a link to the parent', () => {
    const theme = new InjectionToken<string>('theme');
    let reads = 0;
    @Directive({
      selector: '[parentAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'source', useValue: 'dark' },
        { provide: theme, useExisting: 'source' },
      ],
    })
    class ParentAlias {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'link', useExisting: 'source' },
        {
          provide: theme,
          useExisting: forwardRef(() => {
            reads += 1;
            return 'link';
          }),
        },
      ],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(theme)).toBe('dark');
    const resolved = reads;
    expect(ngMocks.get(child, theme, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, theme)).toEqual(['dark']);
    expect(reads).toBe(resolved);
  });

  it('keeps dynamic aliases inherited after an unrelated child provider returns the same primitive', () => {
    const theme = new InjectionToken<string>('theme');
    const alias = new InjectionToken<string>('alias');
    const other = new InjectionToken<string>('other');
    let reads = 0;
    @Directive({
      selector: '[parentAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'source', useValue: 'dark' },
        { provide: theme, useExisting: 'source' },
        { provide: alias, useExisting: 'source' },
      ],
    })
    class ParentAlias {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: other, useValue: 'dark' },
        {
          provide: alias,
          get useExisting() {
            reads += 1;
            return 'source';
          },
        },
        {
          provide: theme,
          useExisting: forwardRef(() => {
            reads += 1;
            return 'source';
          }),
        },
      ],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(theme)).toBe('dark');
    expect(child.injector.get(alias)).toBe('dark');
    const resolved = reads;
    expect(ngMocks.get(child, theme, undefined)).toBeUndefined();
    expect(ngMocks.get(child, alias, undefined)).toBeUndefined();

    // Resolving a different token must not change which node owns the alias target.
    expect(child.injector.get(other)).toBe('dark');
    expect(ngMocks.get(child, alias, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, alias)).toEqual(['dark']);
    expect(ngMocks.get(child, theme, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, theme, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, theme)).toEqual([]);
    expect(ngMocks.findInstances(fixture, theme)).toEqual(['dark']);
    expect(ngMocks.get(child, other)).toBe('dark');
    expect(reads).toBe(resolved);
  });

  it('keeps the only registration of an alias with an undefined value', () => {
    const theme = new InjectionToken<string | undefined>('theme');
    @Directive({
      selector: '[parentValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: 'source', useValue: undefined }],
    })
    class ParentValue {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: theme, useExisting: 'source' }],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentValue, ChildAlias],
    });
    const fixture = MockRender(
      '<div parentValue><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, theme, 'missing')).toBeUndefined();
    expect(ngMocks.findInstances(fixture, theme)).toEqual([
      undefined,
    ]);
  });

  it('excludes an inherited alias when the whole recipe is forwarded', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Directive({
      selector: '[forwardedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => {
          reads += 1;
          return { provide: enabled, useExisting: 'source' };
        }),
      ],
    })
    class ForwardedAlias {}

    TestBed.configureTestingModule({
      declarations: [ForwardedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span forwardedAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // Only the module supplies the target. Lookup must not run the reference again.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('keeps the first host value when the next host registers an alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let useAlias = false;
    let reads = 0;
    @Directive({
      selector: '[hostRecipe]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => {
          reads += 1;
          return useAlias
            ? { provide: enabled, useExisting: 'source' }
            : { provide: enabled, useValue: false };
        }),
      ],
    })
    class HostRecipe {
      public constructor() {
        useAlias = true;
      }
    }

    TestBed.configureTestingModule({
      declarations: [HostRecipe],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<span hostRecipe></span><span hostRecipe></span>',
    );
    const hosts = ngMocks.findAll(fixture, HostRecipe);
    expect(hosts[0].injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // View Engine compiles both providers before the first constructor runs.
    // Ivy registers the alias on the second host only.
    const second = 'ɵdir' in HostRecipe ? undefined : false;
    expect(ngMocks.get(hosts[0], enabled, undefined)).toBe(false);
    expect(ngMocks.get(hosts[1], enabled, undefined)).toBe(second);
    expect(ngMocks.findInstances(hosts[0], enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('keeps a forwarded alias separate from a multi provider in a group getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<boolean[]>('items');
    const providers: Provider[] = [];
    let reads = 0;
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return [
          { provide: items, multi: true, useValue: true },
          forwardRef(() => {
            reads += 1;
            return { provide: enabled, useExisting: 'source' };
          }),
          { provide: items, multi: true, useExisting: 'source' },
        ];
      },
    });
    @Directive({
      selector: '[groupGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class GroupGetter {}

    TestBed.configureTestingModule({
      declarations: [GroupGetter],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span groupGetter></span>');
    const child = ngMocks.find(fixture, 'span');
    const compiledReads = reads;

    // Only the multi array belongs to this node. Both aliases use the module value.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.get(child, items)).toEqual([true, false]);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('resolves an inherited alias supplied by a provider list getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const providers: Provider[] = [];
    let reads = 0;
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return {
          provide: enabled,
          useExisting: forwardRef(() => 'source'),
        };
      },
    });
    @Directive({
      selector: '[listGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class ListGetter {}

    TestBed.configureTestingModule({
      declarations: [ListGetter],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span listGetter></span>');
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(enabled)).toBe(false);
    const resolved = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('resolves a forwarded recipe supplied by a provider list getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const providers: Provider[] = [];
    Object.defineProperty(providers, 0, {
      get: () =>
        forwardRef(() => ({
          provide: enabled,
          useExisting: 'source',
        })),
    });
    @Directive({
      selector: '[forwardedEntry]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class ForwardedEntry {}

    TestBed.configureTestingModule({
      declarations: [ForwardedEntry],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span forwardedEntry></span>');
    const child = ngMocks.find(fixture, 'span');

    expect(child.providerTokens).toContain(enabled);
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
  });

  it('keeps an inherited alias to a forwarded empty string token', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    @Directive({
      selector: '[emptyKey]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: forwardRef(() => '') },
      ],
    })
    class EmptyKey {}

    TestBed.configureTestingModule({
      declarations: [EmptyKey],
      providers: [
        { provide: '', useValue: false },
        { provide: enabled, useValue: false },
      ],
    });
    const fixture = MockRender('<span emptyKey></span>');
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
  });

  it('uses the forwarded token inside a forwarded alias recipe', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Directive({
      selector: '[forwardedKey]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => ({
          provide: forwardRef(() => {
            reads += 1;
            return enabled;
          }),
          useExisting: 'source',
        })),
      ],
    })
    class ForwardedKey {}

    TestBed.configureTestingModule({
      declarations: [ForwardedKey],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span forwardedKey></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const resolved = reads;

    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('uses a token getter beside a forwarded provider without reading it again', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const local = new InjectionToken<boolean>('local');
    let reads = 0;
    @Directive({
      selector: '[getterKey]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        forwardRef(() => ({ provide: local, useValue: false })),
      ],
    })
    class GetterKey {}

    TestBed.configureTestingModule({
      declarations: [GetterKey],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span getterKey></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const resolved = reads;

    expect(ngMocks.get(child, local)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('keeps the first forwarded alias inherited before and after the second resolves', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const local = new InjectionToken<boolean>('local');
    let reads = 0;
    @Directive({
      selector: '[forwardedAliases]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => ({
          provide: enabled,
          get useExisting() {
            reads += 1;
            return 'source';
          },
        })),
        forwardRef(() => ({ provide: other, useExisting: 'source' })),
        { provide: local, useValue: false },
      ],
    })
    class ForwardedAliases {}

    TestBed.configureTestingModule({
      declarations: [ForwardedAliases],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span forwardedAliases></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const resolved = reads;

    // The local value matches both aliases. Only the module supplies their target.
    expect(ngMocks.get(child, local)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(child.injector.get(other)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.get(child, other, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('keeps an alias inherited before an unrelated forwarded provider', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    class Service {}
    @Directive({
      selector: '[plainAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: 'source' },
        forwardRef(() => Service),
      ],
    })
    class PlainAlias {}

    TestBed.configureTestingModule({
      declarations: [PlainAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span plainAlias></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(ngMocks.get(child, Service)).toBe(
      child.injector.get(Service),
    );
  });

  it('keeps equal local primitives from forwarded provider recipes', () => {
    const theme = new InjectionToken<string>('theme');
    @Directive({
      selector: '[localTheme]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => ({ provide: theme, useValue: 'dark' })),
      ],
    })
    class LocalTheme {}

    TestBed.configureTestingModule({ declarations: [LocalTheme] });
    const fixture = MockRender(
      '<div localTheme><span localTheme></span></div>',
    );
    expect(ngMocks.findInstances(fixture, theme)).toEqual([
      'dark',
      'dark',
    ]);
  });

  it('keeps equal primitive aliases with a local forwarded target', () => {
    const theme = new InjectionToken<string>('theme');
    @Directive({
      selector: '[localTheme]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'source', useValue: 'dark' },
        { provide: theme, useExisting: forwardRef(() => 'source') },
      ],
    })
    class LocalTheme {}

    TestBed.configureTestingModule({ declarations: [LocalTheme] });
    const fixture = MockRender(
      '<div localTheme><span localTheme></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, theme, undefined)).toBe('dark');
    expect(ngMocks.findInstances(fixture, theme)).toEqual([
      'dark',
      'dark',
    ]);
  });
});
