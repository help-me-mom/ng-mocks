import { Directive, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

// Ivy selects a value before an alias. View Engine selects the alias first.
describe('ng-mocks-find-instance-token:provider precedence', () => {
  it('keeps an inherited alias when a factory is unset', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const factory = { provide: enabled, useFactory: () => true };
    @Directive({
      selector: '[unsetFactory]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { ...factory, useFactory: undefined, useExisting: 'source' },
      ],
    })
    class UnsetFactory {}

    TestBed.configureTestingModule({
      declarations: [UnsetFactory],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span unsetFactory></span>');
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
  });

  it('uses the alias selected after reading an unset factory getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    const recipe = {
      provide: enabled,
      get useFactory() {
        reads += 1;
        return undefined;
      },
      useExisting: 'source',
    };
    @Directive({
      selector: '[factoryGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class FactoryGetter {}

    TestBed.configureTestingModule({
      declarations: [FactoryGetter],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<span factoryGetter></span>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const resolved = reads;

    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('retains the class and its dependencies when the alias getter is unset', () => {
    class Service {
      public constructor(public readonly name: string) {}
    }
    const token = new InjectionToken<Service>('service');
    const recipe = {
      provide: token,
      get useExisting() {
        return undefined;
      },
      useClass: Service,
      deps: ['name'],
    };
    @Directive({
      selector: '[classFallback]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class ClassFallback {}

    let parentCalls = 0;
    TestBed.configureTestingModule({
      declarations: [ClassFallback],
      providers: [
        { provide: 'name', useValue: 'local' },
        {
          provide: token,
          useFactory: () => {
            parentCalls += 1;
            return new Service('parent');
          },
        },
      ],
    });
    const fixture = MockRender('<span classFallback></span>');
    const child = ngMocks.find(fixture, 'span');

    const service = child.injector.get(token);
    expect(service.name).toBe('local');
    expect(ngMocks.get(child, token)).toBe(service);
    expect(parentCalls).toBe(0);
  });

  it('keeps a local class getter lazy during lookup when the alias is unset', () => {
    class Service {}
    const token = new InjectionToken<Service>('service');
    let reads = 0;
    let parentCalls = 0;
    const recipe = {
      provide: token,
      get useExisting() {
        return undefined;
      },
      get useClass() {
        reads += 1;
        return Service;
      },
    };
    @Directive({
      selector: '[classGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class ClassGetter {}

    TestBed.configureTestingModule({
      declarations: [ClassGetter],
      providers: [
        {
          provide: token,
          useFactory: () => {
            parentCalls += 1;
            return new Service();
          },
        },
      ],
    });
    const fixture = MockRender('<span classGetter></span>');
    const child = ngMocks.find(fixture, 'span');
    const service = child.injector.get(token);
    const resolved = reads;

    expect(ngMocks.get(child, token)).toBe(service);
    expect(ngMocks.findInstance(child, token)).toBe(service);
    expect(reads).toBe(resolved);
    expect(parentCalls).toBe(0);
  });

  it('uses the constructor token when the alias getter is unset', () => {
    class Service {}
    let parentCalls = 0;
    const recipe = {
      provide: Service,
      get useExisting() {
        return undefined;
      },
      deps: [],
    };
    @Directive({
      selector: '[constructorFallback]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class ConstructorFallback {}

    TestBed.configureTestingModule({
      declarations: [ConstructorFallback],
      providers: [
        {
          provide: Service,
          useFactory: () => {
            parentCalls += 1;
            return new Service();
          },
        },
      ],
    });
    const fixture = MockRender('<span constructorFallback></span>');
    const child = ngMocks.find(fixture, 'span');
    const service = child.injector.get(Service);

    expect(ngMocks.get(child, Service)).toBe(service);
    expect(parentCalls).toBe(0);
  });

  it('keeps value and factory overrides of an alias recipe', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const alias = { provide: enabled, useExisting: 'source' };
    let calls = 0;
    @Directive({
      selector: '[overriddenAliases]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: 'source', useValue: true },
        { ...alias, useValue: false },
        {
          ...alias,
          provide: other,
          useExisting: undefined,
          useFactory: () => {
            calls += 1;
            return false;
          },
        },
      ],
    })
    class OverriddenAliases {}

    TestBed.configureTestingModule({
      declarations: [OverriddenAliases],
    });
    const fixture = MockRender('<span overriddenAliases></span>');
    const child = ngMocks.find(fixture, 'span');

    const expected = !('ɵdir' in OverriddenAliases);
    expect(child.injector.get(enabled)).toBe(expected);
    expect(child.injector.get(other)).toBe(false);
    expect(ngMocks.get(child, enabled)).toBe(expected);
    expect(ngMocks.get(child, other)).toBe(false);
    expect(calls).toBe(1);
  });
});
