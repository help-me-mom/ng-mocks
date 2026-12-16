import { Directive, forwardRef, InjectionToken } from '@angular/core';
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
