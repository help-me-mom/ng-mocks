import {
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
  public log(message: string) {
    void message;
  }
}

/**
 * A kept provider in a module wrapper could lose precedence over the module's implementation.
 * Check bare classes, nested provider lists and alias chains with keys supplied by getters.
 * Reuse the registered keys until TestBed resets the shared module.
 */
describe('abstract-methods-provider:kept-wrapper', () => {
  beforeEach(() => {
    ngMocks.globalMock(PageLogger);
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    ngMocks.globalWipe(PageLogger);
    ngMocks.globalWipe(Logger);
    ngMocks.globalWipe(LoggerPort);
  });

  it('uses the kept bare class in place of the module implementation', () => {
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

    ngMocks.globalKeep(Logger);
    const wrapped = MockModule({
      ngModule: ExtendedModule,
      providers: [Logger],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect('flush' in alias).toBe(false);
      expect(child.get(Logger) instanceof Logger).toBe(true);
      expect('flush' in child.get(Logger)).toBe(false);
      expect(alias).not.toBe(child.get(Logger));
    } finally {
      child.destroy();
    }
  });

  it('uses the kept implementation registered under a provider getter', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class WrappedModule {}

    ngMocks.globalKeep(LoggerPort);
    let reads = 0;
    const wrapped = MockModule({
      ngModule: WrappedModule,
      providers: [
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(reads).toBe(before);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
      expect(alias).not.toBe(child.get(LoggerPort));
    } finally {
      child.destroy();
    }
  });

  it('does not read the wrapped provider key again through a real parent module', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ImportedWrapperModule {}

    ngMocks.globalKeep(LoggerPort);
    let reads = 0;
    const wrapped = MockModule({
      ngModule: ImportedWrapperModule,
      providers: [
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    });
    @NgModule({ imports: [wrapped] })
    class ParentModule {}

    const child = createEnvironmentInjector(
      [importProvidersFrom(ParentModule)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(reads).toBe(before);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('does not read a kept provider key again on a generated module', () => {
    let reads = 0;
    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    })
    class LoggingModule {}

    ngMocks.globalKeep(LoggerPort);
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(LoggingModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(reads).toBe(before);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('keeps both dynamic keys in an alias chain', () => {
    let reads = 0;
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useExisting: Logger,
        },
        {
          get provide() {
            reads += 1;
            return Logger;
          },
          useClass: ExtendedLogger,
        },
      ],
    })
    class AliasChainModule {}

    ngMocks.globalKeep(LoggerPort);
    ngMocks.globalKeep(Logger);
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(AliasChainModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      expect('flush' in alias).toBe(true);
      expect(reads).toBe(before);
      expect(child.get(LoggerPort)).toBe(child.get(Logger));
      expect(child.get(Logger) instanceof ExtendedLogger).toBe(true);
      expect(alias).not.toBe(child.get(Logger));
    } finally {
      child.destroy();
    }
  });

  it('uses the registration of a shared module after a TestBed reset', () => {
    let reads = 0;
    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    })
    class SharedLoggingModule {}

    ngMocks.globalKeep(LoggerPort);
    const shared = importProvidersFrom(
      MockModule(SharedLoggingModule),
    );
    const first = createEnvironmentInjector(
      [shared],
      TestBed.inject(EnvironmentInjector),
    );
    const previous = first.get(PageLogger);
    first.destroy();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const child = createEnvironmentInjector(
      [shared],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias).not.toBe(previous);
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(previous.log).not.toHaveBeenCalled();
      expect(reads).toBe(before);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('does not read a nested wrapper key again on a generated module', () => {
    let reads = 0;
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildModule {}
    @NgModule({
      imports: [
        {
          ngModule: ChildModule,
          providers: [
            {
              get provide() {
                reads += 1;
                return LoggerPort;
              },
              useClass: Logger,
            },
          ],
        },
      ],
    })
    class NestedParentModule {}

    ngMocks.globalKeep(LoggerPort);
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(NestedParentModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const before = reads;
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(reads).toBe(before);
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
    } finally {
      child.destroy();
    }
  });

  it('uses a kept provider inside a nested wrapper list', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class NestedModule {}

    ngMocks.globalKeep(LoggerPort);
    const wrapped = MockModule({
      ngModule: NestedModule,
      providers: [[{ provide: LoggerPort, useClass: Logger }]],
    });
    const child = createEnvironmentInjector(
      [importProvidersFrom(wrapped)],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const alias = child.get(PageLogger);
      alias.log('test');

      expect(alias.log).toHaveBeenCalledWith('test');
      expect(child.get(LoggerPort) instanceof Logger).toBe(true);
      expect(alias).not.toBe(child.get(LoggerPort));
    } finally {
      child.destroy();
    }
  });
});
