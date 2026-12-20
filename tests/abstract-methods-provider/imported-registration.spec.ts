import {
  APP_INITIALIZER,
  Compiler,
  forwardRef,
  Injectable,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract flush(): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@NgModule({
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * TestBed's provider could hide the class that an imported alias needs in the active module.
 * Check local registrations and parent fallback during module construction and application startup.
 * A flush must expose the new registration without resolving unrelated provider keys.
 */
describe('abstract-methods-provider:imported registration', () => {
  it('uses the providers of a compiled module when TestBed already has its own injector', () => {
    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    @NgModule({
      imports: [LoggingModule],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class FeatureModule {}

    const moduleType = MockModule(FeatureModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const ref = factory.create(ngMocks.get(Injector));
    try {
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
      expect(
        ref.injector.get(LoggerPort).flush,
      ).not.toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('uses the parent injector when a compiled module supplies only the alias', () => {
    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const moduleType = MockModule(LoggingModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const ref = factory.create(ngMocks.get(Injector));
    try {
      const alias = ref.injector.get(PageLogger);
      expect(ref.injector.get(LoggerPort)).toBe(
        ngMocks.get(LoggerPort),
      );
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('respects a forwarded value token that replaces an imported class', () => {
    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    @NgModule({
      imports: [LoggingModule],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class DefaultLoggingModule {}

    // View Engine copies plain objects when compiling a value provider.
    const provided = new ApplicationLogger();
    let reads = 0;
    let selected: typeof LoggerPort = LoggerPort;
    TestBed.configureTestingModule({
      imports: [MockModule(DefaultLoggingModule)],
      providers: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return selected;
          }),
          useValue: provided,
        },
      ],
    });
    ngMocks.get(Injector);
    const registered = reads;
    selected = ApplicationLogger;
    const alias = ngMocks.get(PageLogger);

    expect(alias.flush).toBeUndefined();
    expect(reads).toBe(registered);
    expect(ngMocks.get(LoggerPort)).toBe(provided);
  });

  it('does not resolve unrelated factory and alias keys to find an implementation', () => {
    @Injectable()
    class Config {}
    @Injectable()
    class OtherConfig {}

    let reads = 0;
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return Config;
          }),
          useFactory: () => {
            calls += 1;
            return new Config();
          },
        },
        {
          provide: forwardRef(() => {
            reads += 1;
            return OtherConfig;
          }),
          useExisting: Config,
        },
      ],
    });
    ngMocks.get(Injector);
    const registered = reads;
    expect(ngMocks.get(PageLogger).flush).toBeUndefined();
    expect(reads).toBe(registered);
    expect(calls).toBe(0);
    expect(ngMocks.get(OtherConfig)).toBe(ngMocks.get(Config));
    expect(calls).toBe(1);
  });

  it('uses the class registered by a real importing module without resolving it again', () => {
    let reads = 0;
    let constructions = 0;
    @NgModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: LoggerPort,
          useClass: forwardRef(() => {
            reads += 1;
            return ApplicationLogger;
          }),
        },
      ],
    })
    class LoggingHostModule {}

    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public constructor() {
        super();
        constructions += 1;
      }

      public flush() {}
    }

    TestBed.configureTestingModule({ imports: [LoggingHostModule] });
    ngMocks.get(Injector);
    const registered = reads;
    const alias = ngMocks.get(PageLogger);
    alias.flush();

    expect(alias.flush).toHaveBeenCalled();
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
    expect(constructions).toBe(1);
  });

  it('uses the registered class during module construction', () => {
    let reads = 0;
    let registered = 0;
    @NgModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: LoggerPort,
          useClass: forwardRef(() => {
            reads += 1;
            return ApplicationLogger;
          }),
        },
      ],
    })
    class EarlyModule {
      public constructor(injector: Injector) {
        registered = reads;
        injector.get(PageLogger).flush();
      }
    }

    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    TestBed.configureTestingModule({ imports: [EarlyModule] });
    const alias = ngMocks.get(PageLogger);
    expect(alias.flush).toHaveBeenCalled();
    expect(reads).toBe(registered);
  });

  it('uses the replacement in a module constructor after a flush', () => {
    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    @Injectable()
    class ReplacementLogger extends ApplicationLogger {
      public reload() {}
    }

    const registrations: PageLogger[] = [];
    @NgModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class RebuiltModule {
      public constructor(injector: Injector) {
        registrations.push(injector.get(PageLogger));
      }
    }

    TestBed.configureTestingModule({ imports: [RebuiltModule] });
    const first = ngMocks.get(PageLogger);
    expect(registrations[0]).toBe(first);
    expect('reload' in first).toBe(false);
    ngMocks.flushTestBed();

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ReplacementLogger },
      ],
    });
    const second = ngMocks.get(PageLogger);
    expect(registrations[1]).toBe(second);
    expect('reload' in second).toBe(true);
    expect(second).not.toBe(first);
  });

  it('uses the registered class during application initialization', () => {
    let reads = 0;
    let registered = 0;
    @Injectable()
    class ApplicationLogger extends LoggerPort {
      public flush() {}
    }

    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: LoggerPort,
          useClass: forwardRef(() => {
            reads += 1;
            return ApplicationLogger;
          }),
        },
        {
          provide: APP_INITIALIZER,
          multi: true,
          deps: [Injector],
          useFactory: (injector: Injector) => () => {
            registered = reads;
            injector.get(PageLogger).flush();
          },
        },
      ],
    });

    const alias = ngMocks.get(PageLogger);
    expect(alias.flush).toHaveBeenCalled();
    expect(reads).toBe(registered);
  });
});
