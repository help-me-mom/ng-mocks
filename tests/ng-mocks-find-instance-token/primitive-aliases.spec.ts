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
