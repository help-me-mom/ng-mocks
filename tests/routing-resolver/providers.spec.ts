import {
  HTTP_INTERCEPTORS,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  forwardRef,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  CanActivateFn,
  ResolveFn,
  RouterModule,
  ROUTES,
} from '@angular/router';

import {
  MockBuilder,
  NG_MOCKS_INTERCEPTORS,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

@Injectable()
class AuditInterceptor implements HttpInterceptor {
  public intercept(request: HttpRequest<unknown>, next: HttpHandler) {
    return next.handle(request);
  }
}

@Injectable()
class KeptInterceptor extends AuditInterceptor {}

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
class LoggerService implements PageLogger {
  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

describe('routing-resolver:providers', () => {
  it('uses the implementation to supply abstract methods on the route mock', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [{ provide: PageLogger, useClass: LoggerService }],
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
      expect(TestBed.inject(PageLogger, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('keeps the mocked route alias separate from its real target', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          LoggerService,
          { provide: PageLogger, useExisting: LoggerService },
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
      expect(injector.get(LoggerService).lastMessage).toBe('');
      expect(TestBed.inject(PageLogger, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('restores a route provider when its forwarded token changes', async () => {
    const removed = new InjectionToken<string>('removed');
    const current = new InjectionToken<string>('current');
    let target = removed;
    const provider = {
      provide: forwardRef(() => target),
      useValue: 'label',
    };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [provider],
      },
    ]);
    const builder = MockBuilder().keep(routes).exclude(removed);
    builder.build();

    target = current;
    await builder;
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.providers).toEqual([provider]);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(current)).toBe('label');
      expect(injector.get(removed, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('removes a nested forwarded recipe when it switches to an excluded provider', async () => {
    const removed = new InjectionToken<string>('removed');
    const current = new InjectionToken<string>('current');
    let recipe = { provide: current, useValue: 'first' };
    const providers = [[forwardRef(() => recipe)]];
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers },
    ]);
    const builder = MockBuilder().keep(routes).exclude(removed);
    builder.build();

    recipe = { provide: removed, useValue: 'excluded' };
    await builder;
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(removed, null)).toBeNull();
      expect(providers[0].length).toBe(1);
    } finally {
      injector.destroy();
    }
  });

  it('keeps only the selected HTTP interceptor on the route', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          {
            provide: HTTP_INTERCEPTORS,
            useClass: AuditInterceptor,
            multi: true,
          },
          {
            provide: HTTP_INTERCEPTORS,
            useClass: KeptInterceptor,
            multi: true,
          },
        ],
      },
    ]);
    await MockBuilder()
      .keep(routes)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(KeptInterceptor);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const interceptors = injector.get(HTTP_INTERCEPTORS);
      expect(interceptors.length).toBe(1);
      expect(interceptors[0] instanceof KeptInterceptor).toBe(true);
      expect(TestBed.inject(HTTP_INTERCEPTORS, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('uses the mock for a root guard referenced in a kept route', async () => {
    const guard = new InjectionToken<CanActivateFn>('guard', {
      providedIn: 'root',
      factory: () => () => false,
    });
    const allow: CanActivateFn = () => true;
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        canActivate: [guard],
      },
    ]);
    await MockBuilder([routes, NG_MOCKS_ROOT_PROVIDERS], []).mock(
      guard,
      allow,
    );
    expect(ngMocks.get(ROUTES)[0][0].canActivate).toEqual([guard]);
    expect(TestBed.inject(guard)).toBe(allow);
  });

  it('uses the mock for a root resolver referenced in a kept route', async () => {
    const token = new InjectionToken<ResolveFn<string>>('title', {
      providedIn: 'root',
      factory: () => () => 'real',
    });
    const resolve: ResolveFn<string> = () => 'mock';
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        resolve: { title: token },
      },
    ]);
    await MockBuilder([routes, NG_MOCKS_ROOT_PROVIDERS], []).mock(
      token,
      resolve,
    );
    expect(ngMocks.get(ROUTES)[0][0].resolve).toEqual({
      title: token,
    });
    expect(TestBed.inject(token)).toBe(resolve);
  });
});
