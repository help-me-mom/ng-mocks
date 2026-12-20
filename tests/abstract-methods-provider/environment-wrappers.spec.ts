import {
  createEnvironmentInjector,
  EnvironmentInjector,
  ENVIRONMENT_INITIALIZER,
  importProvidersFrom,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule } from 'ng-mocks';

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
 * Flattening importProvidersFrom calls together could change which provider won.
 * Check module deduplication within one call and repeated registrations across calls.
 * The alias must follow the final class or value supplied by a module or its wrapper.
 */
describe('abstract-methods-provider:environment wrappers', () => {
  it('uses the providers of a mock module wrapper in a child injector', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class WrappedModule {}

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: WrappedModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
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

  it('lets the importing module replace the nested wrapper implementation', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    @NgModule({
      imports: [wrapped],
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    })
    class ParentModule {}

    TestBed.configureTestingModule({});
    const child = createEnvironmentInjector(
      [importProvidersFrom(ParentModule)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect(child.get(LoggerPort) instanceof ExtendedLogger).toBe(
        true,
      );
    } finally {
      child.destroy();
    }
  });

  it('lets a later import call replace the earlier wrapper provider', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    })
    class LaterModule {}

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [
        importProvidersFrom(wrapped),
        importProvidersFrom(MockModule(LaterModule)),
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect('flush' in child.get(LoggerPort)).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('applies the wrapper after all modules in one import call', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    })
    class SiblingModule {}

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped, MockModule(SiblingModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(false);
      expect('flush' in child.get(LoggerPort)).toBe(false);
      expect(child.get(PageLogger).log).toBeDefined();
    } finally {
      child.destroy();
    }
  });

  it('uses the implementation from a wrapper inside a generated module', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class NestedModule {}

    @NgModule({
      imports: [
        {
          ngModule: NestedModule,
          providers: [{ provide: LoggerPort, useClass: Logger }],
        },
      ],
    })
    class ImportingModule {}

    TestBed.configureTestingModule({});
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(ImportingModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort).log).not.toHaveBeenCalled();
    } finally {
      child.destroy();
    }
  });

  it('lets a second import call reapply the same module after its wrapper', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const child = createEnvironmentInjector(
      [
        importProvidersFrom(wrapped),
        importProvidersFrom(wrapped.ngModule),
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(false);
      expect('flush' in child.get(LoggerPort)).toBe(false);
      expect(child.get(PageLogger).log).toBeDefined();
    } finally {
      child.destroy();
    }
  });

  it('respects a shared provider bundle that follows a wrapper override', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const base = importProvidersFrom(wrapped.ngModule);
    const initialized: PageLogger[] = [];
    let factories = 0;
    const initializer = {
      provide: ENVIRONMENT_INITIALIZER,
      multi: true,
      useFactory: () => {
        factories += 1;
        return () => {
          initialized.push(inject(PageLogger));
        };
      },
    };
    const child = createEnvironmentInjector(
      [base, initializer, importProvidersFrom(wrapped), base],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(factories).toBe(1);
      expect(initialized.length).toBe(1);
      expect('flush' in child.get(PageLogger)).toBe(false);
      expect('flush' in child.get(LoggerPort)).toBe(false);
      expect(child.get(PageLogger).log).toBeDefined();
      expect(initialized[0]).toBe(child.get(PageLogger));
      expect(initialized.length).toBe(1);
      expect(factories).toBe(1);
    } finally {
      child.destroy();
    }
  });

  it('respects a shared provider bundle that follows another module', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    })
    class ExtraLoggingModule {}

    TestBed.configureTestingModule({});
    const base = importProvidersFrom(MockModule(LoggingModule));
    const child = createEnvironmentInjector(
      [base, importProvidersFrom(ExtraLoggingModule), base],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(false);
      expect('flush' in child.get(LoggerPort)).toBe(false);
      expect(child.get(PageLogger).log).toBeDefined();
    } finally {
      child.destroy();
    }
  });

  it('reapplies the same wrapper after each independent module import', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped), importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect('flush' in child.get(LoggerPort)).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('replays a wrapper after another wrapper for the same module', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({});
    const first = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const middle = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(first, middle, first)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect('flush' in child.get(LoggerPort)).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('does not import a module again when a registry provides its class as data', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    const modules = new InjectionToken<unknown[]>('modules');
    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const registration = {
      provide: modules,
      multi: true,
      useValue: wrapped.ngModule,
    };
    let runs = 0;
    const initializer = {
      provide: ENVIRONMENT_INITIALIZER,
      multi: true,
      useValue: () => {
        runs += 1;
      },
    };
    const child = createEnvironmentInjector(
      [
        registration,
        initializer,
        importProvidersFrom(wrapped),
        { ...registration },
        initializer,
      ],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(modules)).toEqual([
        wrapped.ngModule,
        wrapped.ngModule,
      ]);
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect('flush' in child.get(LoggerPort)).toBe(true);
      expect(runs).toBe(2);
    } finally {
      child.destroy();
    }
  });

  it('deduplicates the same module within one import call', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: ExtendedLogger }],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped, wrapped.ngModule)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(true);
      expect('flush' in child.get(LoggerPort)).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('lets a wrapper value hide an imported class', () => {
    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: LoggingModule,
      providers: [
        { provide: LoggerPort, useValue: { log: () => undefined } },
      ],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(PageLogger).log).toBeUndefined();
      // A mock of an abstract class does not copy the supplied value's own methods.
      expect(child.get(LoggerPort) instanceof LoggerPort).toBe(true);
      expect(child.get(LoggerPort).log).toBeUndefined();
    } finally {
      child.destroy();
    }
  });

  it('respects a bare wrapper class that replaces the module implementation', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: Logger },
        { provide: Logger, useClass: ExtendedLogger },
      ],
    })
    class ExtendedModule {}

    TestBed.configureTestingModule({});
    const wrapped = MockModule({
      ngModule: ExtendedModule,
      providers: [Logger],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect('flush' in child.get(PageLogger)).toBe(false);
      expect('flush' in child.get(Logger)).toBe(false);
    } finally {
      child.destroy();
    }
  });
});
