import {
  Component,
  createComponent,
  createEnvironmentInjector,
  EnvironmentInjector,
  Injectable,
  ViewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  RouterModule,
  RouterOutlet,
  ROUTES,
} from '@angular/router';

import { MockBuilder, MockComponent, ngMocks } from 'ng-mocks';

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
 * A mocked useExisting alias on a page could pick up a module class hidden by a closer provider.
 * The tests follow the alias through a router outlet, componentless parent routes and nested components.
 * A nearer value, class or factory must hide the outer implementation without starting the factory.
 */
describe('routing-resolver:page aliases', () => {
  it('uses the shell provider visible through a router outlet', async () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class RoutedPage {}

    @Component({
      standalone: true,
      imports: [RouterOutlet],
      template: '<router-outlet></router-outlet>',
      providers: [{ provide: LoggerPort, useClass: LoggerService }],
    })
    class ShellComponent {
      public shellComponentPageAliases() {}
    }

    TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideRouter([
          { path: 'page', component: MockComponent(RoutedPage) },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/page');
    fixture.detectChanges();
    const page = ngMocks.find(fixture, RoutedPage);
    const alias = page.injector.get(PageLogger);
    expect(page.injector.get(LoggerPort)).toBe(
      fixture.debugElement.injector.get(LoggerPort),
    );
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
  });

  it('respects a bare provider on a componentless parent route', async () => {
    @Injectable()
    class ExtendedLogger extends LoggerService {
      public flush() {}
    }

    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerService },
      ],
    })
    class GroupPage {}

    const routes = RouterModule.forChild([
      {
        path: 'group',
        providers: [LoggerService],
        children: [{ path: 'page', component: GroupPage }],
      },
    ]);
    await MockBuilder([GroupPage, routes], [])
      .mock(PageLogger)
      .provide({ provide: LoggerService, useClass: ExtendedLogger });
    const route = ngMocks.get(ROUTES)[0][0];
    const parent = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(GroupPage, {
        environmentInjector: parent,
      });
      try {
        expect('flush' in page.injector.get(PageLogger)).toBe(false);
        expect('flush' in page.injector.get(LoggerService)).toBe(
          false,
        );
        expect('flush' in TestBed.inject(LoggerService)).toBe(true);
      } finally {
        page.destroy();
      }
    } finally {
      parent.destroy();
    }
  });

  it('uses the route implementation for an alias on a nested component', async () => {
    @Component({
      standalone: true,
      selector: 'child-log',
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildLog {
      constructor(public readonly logger: PageLogger) {}
    }

    @Component({
      standalone: true,
      imports: [ChildLog],
      template: '<child-log></child-log>',
    })
    class ParentPage {
      @ViewChild(ChildLog) public child!: ChildLog;
    }

    const routes = RouterModule.forChild([
      {
        path: 'parent',
        component: ParentPage,
        providers: [{ provide: LoggerPort, useClass: LoggerService }],
      },
    ]);
    await MockBuilder([ParentPage, ChildLog, routes], []).mock(
      PageLogger,
    );
    const route = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(ParentPage, {
        environmentInjector: child,
      });
      try {
        page.changeDetectorRef.detectChanges();
        const logger = page.instance.child.logger;
        logger.log('test');
        expect(logger.log).toHaveBeenCalledWith('test');
        expect(child.get(LoggerPort) instanceof LoggerService).toBe(
          true,
        );
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('lets a bare route provider hide a more specific module implementation', async () => {
    @Injectable()
    class ApplicationLogger extends LoggerService {
      public flush() {}
    }

    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerService },
      ],
    })
    class LocalPage {}

    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: LocalPage,
        providers: [LoggerService],
      },
    ]);
    await MockBuilder([LocalPage, routes], [])
      .mock(PageLogger)
      .provide({
        provide: LoggerService,
        useClass: ApplicationLogger,
      });
    const route = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(LocalPage, {
        environmentInjector: child,
      });
      try {
        const logger = page.injector.get(PageLogger);
        logger.log('test');
        expect(logger.log).toHaveBeenCalledWith('test');
        expect('flush' in logger).toBe(false);
        expect('flush' in page.injector.get(LoggerService)).toBe(
          false,
        );
        expect('flush' in TestBed.inject(LoggerService)).toBe(true);
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('respects a route value that hides a module class for a private alias', async () => {
    @Component({
      standalone: true,
      template: '',
      providers: [LoggerService],
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
      ],
    })
    class PrivatePage {}

    const port = new LoggerService();
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PrivatePage,
        providers: [{ provide: LoggerPort, useValue: port }],
      },
    ]);
    await MockBuilder([PrivatePage, routes], [])
      .mock(PageLogger)
      .provide({ provide: LoggerPort, useClass: LoggerService });
    const route = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(PrivatePage, {
        environmentInjector: child,
      });
      try {
        expect(page.injector.get(PageLogger).log).toBeUndefined();
        expect(page.injector.get(LoggerPort)).toBe(port);
        expect(TestBed.inject(LoggerPort)).not.toBe(port);
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('keeps a child route factory idle and hides the parent implementation', async () => {
    let calls = 0;
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class FactoryPage {}

    const routes = RouterModule.forChild([
      {
        path: 'parent',
        providers: [{ provide: LoggerPort, useClass: LoggerService }],
        children: [
          {
            path: 'page',
            component: FactoryPage,
            providers: [
              {
                provide: LoggerPort,
                useFactory: () => {
                  calls += 1;
                  return new LoggerService();
                },
              },
            ],
          },
        ],
      },
    ]);
    await MockBuilder([FactoryPage, routes], []).mock(PageLogger);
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
      const page = createComponent(FactoryPage, {
        environmentInjector: child,
      });
      try {
        expect(page.injector.get(PageLogger).log).toBeUndefined();
        expect(calls).toBe(0);
        expect(page.injector.get(LoggerPort)).not.toBe(
          parent.get(LoggerPort),
        );
        expect(calls).toBe(1);
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
      parent.destroy();
    }
  });

  it('uses the route implementation for an alias on the page component', async () => {
    let constructors = 0;
    @Injectable()
    class RouteLogger extends LoggerService {
      constructor() {
        super();
        constructors += 1;
      }
    }

    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class LoggingPage {}

    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: LoggingPage,
        providers: [{ provide: LoggerPort, useClass: RouteLogger }],
      },
    ]);
    await MockBuilder([LoggingPage, routes], []).mock(PageLogger);
    const route = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(LoggingPage, {
        environmentInjector: child,
      });
      try {
        const logger = page.injector.get(PageLogger);
        logger.log('test');
        expect(logger.log).toHaveBeenCalledWith('test');
        expect(constructors).toBe(0);
        expect(
          page.injector.get(LoggerPort) instanceof RouteLogger,
        ).toBe(true);
        expect(constructors).toBe(1);
        expect(TestBed.inject(LoggerPort, null)).toBeNull();
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });
});
