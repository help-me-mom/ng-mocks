import {
  APP_INITIALIZER,
  createEnvironmentInjector,
  EnvironmentInjector,
  importProvidersFrom,
  Injectable,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@Injectable()
class Logger implements LoggerPort {
  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

@NgModule({
  providers: [
    { provide: PageLogger, useExisting: LoggerPort },
    { provide: LoggerPort, useClass: Logger },
  ],
})
class LoggingModule {}

/**
 * A mocked alias could select a class from the wrong injector during application startup.
 * Check parent lookup and registration order without constructing the target or calling its factory.
 */
describe('abstract-methods-provider:environment injector', () => {
  // @see https://github.com/help-me-mom/ng-mocks/issues/15940
  it('uses the class registered after the import without constructing it', () => {
    let constructions = 0;
    @Injectable()
    class ExtendedLogger extends Logger {
      public constructor() {
        super();
        constructions += 1;
      }

      public flush() {}
    }

    const child = createEnvironmentInjector(
      [
        importProvidersFrom(MockModule(LoggingModule)),
        { provide: LoggerPort, useClass: ExtendedLogger },
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      expect('flush' in alias).toBe(true);
      expect(constructions).toBe(0);
      expect(child.get(LoggerPort) instanceof ExtendedLogger).toBe(
        true,
      );
      expect(constructions).toBe(1);
    } finally {
      child.destroy();
    }
  });

  it('lets the imported class replace an earlier direct class', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    const child = createEnvironmentInjector(
      [
        { provide: LoggerPort, useClass: ExtendedLogger },
        importProvidersFrom(MockModule(LoggingModule)),
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      expect('flush' in alias).toBe(false);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort).log).not.toHaveBeenCalled();
    } finally {
      child.destroy();
    }
  });

  it('leaves a factory that replaced the imported class idle', () => {
    let calls = 0;
    const child = createEnvironmentInjector(
      [
        importProvidersFrom(MockModule(LoggingModule)),
        {
          provide: LoggerPort,
          useFactory: () => {
            calls += 1;
            return new Logger();
          },
        },
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(PageLogger).log).toBeUndefined();
      expect(calls).toBe(0);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
      expect(calls).toBe(1);
    } finally {
      child.destroy();
    }
  });

  it('isolates a child created before the testing module finishes initialization', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: ExtendedLogger },
      ],
    })
    class ChildLoggingModule {}

    const providers = importProvidersFrom(
      MockModule(ChildLoggingModule),
    );
    let childHasFlush = false;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: APP_INITIALIZER,
          multi: true,
          deps: [EnvironmentInjector],
          useFactory: (parent: EnvironmentInjector) => () => {
            const child = createEnvironmentInjector(
              [providers],
              parent,
            );
            try {
              childHasFlush = 'flush' in child.get(PageLogger);
            } finally {
              child.destroy();
            }
          },
        },
      ],
    });

    const alias = ngMocks.get(PageLogger);
    expect(childHasFlush).toBe(true);
    expect('flush' in alias).toBe(false);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
  });

  it('resolves an alias from a child through its parent during application initialization', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildAliasModule {}

    const providers = importProvidersFrom(
      MockModule(ChildAliasModule),
    );
    let childHasLog = false;
    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: Logger },
        {
          provide: APP_INITIALIZER,
          multi: true,
          deps: [EnvironmentInjector],
          useFactory: (parent: EnvironmentInjector) => () => {
            const child = createEnvironmentInjector(
              [providers],
              parent,
            );
            try {
              childHasLog =
                typeof child.get(PageLogger).log === 'function';
            } finally {
              child.destroy();
            }
          },
        },
      ],
    });

    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(childHasLog).toBe(true);
  });

  it('uses the mocked module in the child environment injector', () => {
    TestBed.configureTestingModule({});
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(LoggingModule))],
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

  it('resolves an imported alias through its parent environment', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class PageModule {}

    TestBed.configureTestingModule({});
    const parent = createEnvironmentInjector(
      [importProvidersFrom(MockModule(LoggingModule))],
      TestBed.inject(EnvironmentInjector),
    );
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(PageModule))],
      parent,
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(parent.get(PageLogger).log).not.toHaveBeenCalled();
      expect(child.get(LoggerPort)).toBe(parent.get(LoggerPort));
      expect(parent.get(LoggerPort).log).not.toHaveBeenCalled();
    } finally {
      child.destroy();
      parent.destroy();
    }
  });

  it('lets a direct value hide the implementation of an imported alias target', () => {
    TestBed.configureTestingModule({});
    const value = { log: () => undefined };
    const child = createEnvironmentInjector(
      [
        importProvidersFrom(MockModule(LoggingModule)),
        { provide: LoggerPort, useValue: value },
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(PageLogger).log).toBeUndefined();
      expect(child.get(LoggerPort)).toBe(value);
    } finally {
      child.destroy();
    }
  });

  it('lets the imported module replace a direct value for its alias target', () => {
    TestBed.configureTestingModule({});
    const value = { log: () => undefined };
    const child = createEnvironmentInjector(
      [
        { provide: LoggerPort, useValue: value },
        importProvidersFrom(MockModule(LoggingModule)),
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort)).not.toBe(value);
      expect(child.get(LoggerPort).log).not.toHaveBeenCalled();
    } finally {
      child.destroy();
    }
  });
});
