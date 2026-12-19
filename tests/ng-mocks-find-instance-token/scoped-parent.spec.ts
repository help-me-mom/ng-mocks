import { Directive, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');

describe('ng-mocks-find-instance-token:scoped parent', () => {
  let calls = 0;

  @Directive({
    selector: '[lazyParent]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      {
        provide: VALUE,
        useFactory: () => {
          calls += 1;
          return 'parent';
        },
      },
    ],
  })
  class LazyParent {}

  @Directive({
    selector: '[localChild]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [{ provide: VALUE, useValue: 'child' }],
  })
  class LocalChild {}

  beforeEach(() => {
    calls = 0;
    TestBed.configureTestingModule({
      declarations: [LazyParent, LocalChild],
    });
  });

  it('leaves the parent lazy when the wrapper has no provider', () => {
    MockRender('<div lazyParent><section></section></div>');
    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('finds the first local value without creating the parent', () => {
    MockRender(
      '<div lazyParent><section><span localChild></span></section></div>',
    );
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(calls).toBe(0);
  });

  it('only creates the parent when the search includes it', () => {
    MockRender(
      '<div lazyParent><section><span localChild></span></section></div>',
    );
    expect(ngMocks.findInstances('section', VALUE)).toEqual([
      'child',
    ]);
    expect(calls).toBe(0);
    expect(ngMocks.findInstances('div', VALUE)).toEqual([
      'parent',
      'child',
    ]);
    expect(calls).toBe(1);
  });

  it('leaves the module provider lazy until the fixture root is searched', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return 'module';
          },
        },
      ],
    });
    const fixture = MockRender(
      '<section><span localChild></span></section>',
    );

    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(calls).toBe(0);
    expect(ngMocks.findInstance(fixture, VALUE)).toBe('module');
    expect(calls).toBe(1);
  });
});
