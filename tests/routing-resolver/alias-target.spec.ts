import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  importProvidersFrom,
  Injectable,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@Injectable()
class LoggerService implements LoggerPort {
  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

/**
 * The target of a mocked route alias can depend on which parent injector supplies it.
 * The tests resolve useExisting through imported modules, the current route and parent injectors.
 * Sibling routes that reuse children, aliases or provider lists must each see their own implementation.
 */
describe('routing-resolver:alias target', () => {
  it('resolves both mocked providers imported into the route', async () => {
    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: LoggerService },
      ],
    })
    class AliasedModule {}

    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [importProvidersFrom(MockModule(AliasedModule))],
      },
    ]);
    await MockBuilder(routes, []);
    const route = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort).log).not.toHaveBeenCalled();
      expect(TestBed.inject(LoggerPort, null)).toBeNull();
    } finally {
      child.destroy();
    }
  });

  it('finds an implementation imported from a mock module into a route', async () => {
    @NgModule({
      providers: [{ provide: LoggerPort, useClass: LoggerService }],
    })
    class LoggingModule {}

    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          importProvidersFrom(MockModule(LoggingModule)),
          { provide: PageLogger, useExisting: LoggerPort },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = injector.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(injector.get(LoggerPort).log).not.toHaveBeenCalled();
      expect(TestBed.inject(LoggerPort, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('uses the class registered in the same route as the mocked alias', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          { provide: PageLogger, useExisting: LoggerPort },
          { provide: LoggerPort, useClass: LoggerService },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const logger = injector.get(PageLogger);
      logger.log('test');
      expect(logger.log).toHaveBeenCalledWith('test');
      expect(injector.get(LoggerPort) instanceof LoggerService).toBe(
        true,
      );
      expect(TestBed.inject(LoggerPort, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('uses the parent injector implementation for a route alias', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [{ provide: PageLogger, useExisting: LoggerPort }],
      },
    ]);
    await MockBuilder(routes, [])
      .provide({ provide: LoggerPort, useClass: LoggerService })
      .mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const logger = injector.get(PageLogger);
      logger.log('test');
      expect(logger.log).toHaveBeenCalledWith('test');
      expect(injector.get(LoggerPort)).toBe(
        TestBed.inject(LoggerPort),
      );
      expect(injector.get(LoggerPort) instanceof LoggerService).toBe(
        true,
      );
    } finally {
      injector.destroy();
    }
  });

  it('uses the parent route provider for an alias on a child route', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'parent',
        providers: [{ provide: LoggerPort, useClass: LoggerService }],
        children: [
          {
            path: 'child',
            component: PageComponent,
            providers: [
              { provide: PageLogger, useExisting: LoggerPort },
            ],
          },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][0];
    const parent = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    const child = createEnvironmentInjector(
      route.children![0].providers!,
      parent,
    );
    try {
      const logger = child.get(PageLogger);
      logger.log('test');
      expect(logger.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort)).toBe(parent.get(LoggerPort));
      expect(TestBed.inject(LoggerPort, null)).toBeNull();
    } finally {
      child.destroy();
      parent.destroy();
    }
  });

  it('resolves shared children against each parent route', async () => {
    @Injectable()
    class OtherLogger extends LoggerService {
      public flush() {}
    }

    const children = [
      {
        path: 'details',
        component: PageComponent,
        providers: [{ provide: PageLogger, useExisting: LoggerPort }],
      },
    ];
    const routes = RouterModule.forChild([
      {
        path: 'one',
        providers: [{ provide: LoggerPort, useClass: LoggerService }],
        children,
      },
      {
        path: 'two',
        providers: [{ provide: LoggerPort, useClass: OtherLogger }],
        children,
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const pages = ngMocks.get(ROUTES)[0];
    const root = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector(
      pages[0].providers!,
      root,
    );
    const second = createEnvironmentInjector(
      pages[1].providers!,
      root,
    );
    const firstChild = createEnvironmentInjector(
      pages[0].children![0].providers!,
      first,
    );
    const secondChild = createEnvironmentInjector(
      pages[1].children![0].providers!,
      second,
    );
    try {
      expect('flush' in firstChild.get(PageLogger)).toBe(false);
      expect('flush' in secondChild.get(PageLogger)).toBe(true);
      expect(firstChild.get(LoggerPort)).toBe(first.get(LoggerPort));
      expect(secondChild.get(LoggerPort)).toBe(
        second.get(LoggerPort),
      );
    } finally {
      firstChild.destroy();
      secondChild.destroy();
      first.destroy();
      second.destroy();
    }
  });

  it('finds an implementation in a provider list reused by a sibling route', async () => {
    const logging = [
      { provide: LoggerPort, useClass: LoggerService },
    ];
    const routes = RouterModule.forChild([
      { path: 'one', component: PageComponent, providers: [logging] },
      {
        path: 'two',
        component: PageComponent,
        providers: [
          logging,
          { provide: PageLogger, useExisting: LoggerPort },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][1];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const logger = injector.get(PageLogger);
      logger.log('test');
      expect(logger.log).toHaveBeenCalledWith('test');
      expect(injector.get(LoggerPort) instanceof LoggerService).toBe(
        true,
      );
      expect(TestBed.inject(LoggerPort, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('resolves a shared alias against the provider of each route', async () => {
    @Injectable()
    class OtherLogger extends LoggerService {
      public flush() {}
    }

    const logging = [
      { provide: PageLogger, useExisting: LoggerPort },
    ];
    const routes = RouterModule.forChild([
      {
        path: 'one',
        component: PageComponent,
        providers: [
          logging,
          { provide: LoggerPort, useClass: LoggerService },
        ],
      },
      {
        path: 'two',
        component: PageComponent,
        providers: [
          logging,
          { provide: LoggerPort, useClass: OtherLogger },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(PageLogger);
    const pages = ngMocks.get(ROUTES)[0];
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector(
      pages[0].providers!,
      parent,
    );
    const second = createEnvironmentInjector(
      pages[1].providers!,
      parent,
    );
    try {
      expect('flush' in first.get(PageLogger)).toBe(false);
      expect('flush' in second.get(PageLogger)).toBe(true);
    } finally {
      first.destroy();
      second.destroy();
    }
  });
});
