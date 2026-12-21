import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

/**
 * A module can register a kept service through a forward reference that resolves only after configuration.
 * A premature fallback could hide the imported value or construct the service unnecessarily.
 * The tests combine copied imports and nested provider lists, repeat registrations around overrides
 * and check that a missing module still leaves a usable service fallback.
 */
describe('ng-mocks-guts:late module providers', () => {
  it('lets Angular register the late token of a direct import', () => {
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class DirectModule {}

    TestBed.configureTestingModule({ imports: [DirectModule] });
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
  });

  it('keeps a module with a late provider token', () => {
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class KeptModule {}

    TestBed.configureTestingModule(ngMocks.guts(KeptModule));
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
  });

  it('supplies a kept service beside an unrelated late provider token', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class IndependentModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([IndependentModule, Service]),
    );
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('uses the imported recipe when a late token resolves to the kept service', () => {
    class Service {}
    const instance = new Service();
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: instance },
      ],
    })
    class ProvidedModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([ProvidedModule, Service]),
    );
    const late = Service;
    expect(ngMocks.get(Service)).toBe(instance);
  });

  it('keeps a late token in a nested provider group', () => {
    @NgModule({
      providers: [
        [{ provide: forwardRef(() => late), useValue: 'module' }],
      ],
    })
    class GroupModule {}

    TestBed.configureTestingModule(ngMocks.guts(GroupModule));
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
  });

  it('keeps a later bare class after a value provider in the same request', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class OrderedModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([
        OrderedModule,
        Service,
        { provide: Service, useValue: 'middle' },
        Service,
      ]),
    );
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('retains the last class after prepending TestBed providers', () => {
    class Service {}
    const locale = new InjectionToken<string>('locale');
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class PrependedModule {}

    const request = ngMocks.guts([
      PrependedModule,
      Service,
      { provide: Service, useValue: 'middle' },
      Service,
    ]);
    TestBed.configureTestingModule({
      ...request,
      providers: [
        { provide: locale, useValue: 'en' },
        ...request.providers!,
      ],
    });
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(locale)).toBe('en');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('preserves both class and recipe order when combining separate provider lists', () => {
    class FirstService {}
    class SecondService {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => first), useValue: 'first' },
      ],
    })
    class FirstModule {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => second), useValue: 'second' },
      ],
    })
    class SecondModule {}

    const left = ngMocks.guts([
      FirstModule,
      FirstService,
      { provide: FirstService, useValue: 'left' },
    ]);
    const right = ngMocks.guts([
      SecondModule,
      { provide: SecondService, useValue: 'right' },
      SecondService,
    ]);
    TestBed.configureTestingModule({
      imports: [...left.imports!, ...right.imports!],
      providers: [...left.providers!, ...right.providers!],
    });
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    expect(ngMocks.get(FirstService)).toBe('left');
    expect(ngMocks.get(SecondService) instanceof SecondService).toBe(
      true,
    );
  });

  it('applies each occurrence of a shared service in combined requests', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => first), useValue: 'first' },
      ],
    })
    class PrimaryModule {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => second), useValue: 'second' },
      ],
    })
    class SecondaryModule {}

    const left = ngMocks.guts([
      PrimaryModule,
      Service,
      { provide: Service, useValue: 'left' },
    ]);
    const right = ngMocks.guts([
      SecondaryModule,
      { provide: Service, useValue: 'right' },
      Service,
    ]);
    TestBed.configureTestingModule({
      imports: [...left.imports!, ...right.imports!],
      providers: [...left.providers!, ...right.providers!],
    });
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('retains a late imported instance beside a TestBed value', () => {
    class Service {}
    const instance = new Service();
    const option = new InjectionToken<string>('option');
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: instance },
      ],
    })
    class ServiceModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([
        ServiceModule,
        Service,
        { provide: option, useValue: 'configured' },
      ]),
    );
    const late = Service;
    expect(ngMocks.get(Service)).toBe(instance);
    expect(ngMocks.get(option)).toBe('configured');
  });

  it('applies the same recipe again after an intervening class', () => {
    class Service {}
    const supplied = new Service();
    const recipe = { provide: Service, useValue: supplied };
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class RepeatedModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([RepeatedModule, recipe, Service, recipe]),
    );
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(Service)).toBe(supplied);
  });

  it('preserves the position of a kept class inside a nested provider list', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class NestedModule {}

    const request = ngMocks.guts([
      NestedModule,
      { provide: Service, useValue: 'middle' },
      Service,
    ]);
    TestBed.configureTestingModule({
      imports: request.imports,
      providers: [request.providers!],
    });
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('leaves construction to the imported value registration', () => {
    class Settings {
      public constructor(public readonly label: string) {}
    }
    const settings = new Settings('supplied');
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: settings },
      ],
    })
    class ValueModule {}

    TestBed.configureTestingModule(
      ngMocks.guts([ValueModule, Settings]),
    );
    const late = Settings;
    expect(ngMocks.get(Settings)).toBe(settings);
  });

  it('keeps both service fallbacks when combining copied imports', () => {
    class FirstService {}
    class SecondService {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => first), useValue: 'first' },
      ],
    })
    class LeftModule {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => second), useValue: 'second' },
      ],
    })
    class RightModule {}

    const left = ngMocks.guts([LeftModule, FirstService]);
    const right = ngMocks.guts([RightModule, SecondService]);
    TestBed.configureTestingModule({
      imports: [...left.imports!, ...right.imports!],
    });
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    expect(ngMocks.get(first)).toBe('first');
    expect(ngMocks.get(second)).toBe('second');
    expect(ngMocks.get(FirstService) instanceof FirstService).toBe(
      true,
    );
    expect(ngMocks.get(SecondService) instanceof SecondService).toBe(
      true,
    );
  });

  it('uses the service fallback when the caller omits its module', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => Service), useValue: 'module' },
      ],
    })
    class OptionalModule {}

    const { providers } = ngMocks.guts([OptionalModule, Service]);
    TestBed.configureTestingModule({ providers });
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('keeps a configured module with a late provider token', () => {
    const option = new InjectionToken<string>('option');
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class ConfiguredModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(ConfiguredModule, {
        ngModule: ConfiguredModule,
        providers: [{ provide: option, useValue: 'wrapper' }],
      }),
    );
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
    expect(ngMocks.get(option)).toBe('wrapper');
  });
});
