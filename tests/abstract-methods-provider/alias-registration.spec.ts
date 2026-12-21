import {
  forwardRef,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@Injectable()
abstract class LoggerInterface {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends LoggerInterface {}

let constructions = 0;

@Injectable()
class Logger implements LoggerPort {
  public constructor() {
    constructions += 1;
  }

  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

@NgModule({
  providers: [
    { provide: LoggerPort, useClass: Logger },
    { provide: LoggerInterface, useExisting: LoggerPort },
  ],
})
class TargetModule {}

@NgModule({
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * Reading a getter or resolving a forward reference again could select a different class.
 * Use the registration from the active injector without constructing the alias target.
 */
describe('abstract-methods-provider:alias registration', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('uses the class registered by a MockProvider with a forwarded token', async () => {
    let reads = 0;
    await MockBuilder()
      .mock(LoggingModule)
      .provide(
        MockProvider(
          forwardRef(() => LoggerPort),
          forwardRef(() => {
            reads += 1;
            return Logger;
          }),
          'useClass',
        ),
      );
    ngMocks.get(Injector);
    const registered = reads;
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('keeps the selected alias of a MockProvider with a forwarded token', async () => {
    let reads = 0;
    await MockBuilder()
      .mock(LoggingModule)
      .provide(Logger)
      .provide(
        MockProvider(
          forwardRef(() => LoggerPort),
          forwardRef(() => {
            reads += 1;
            return Logger;
          }),
          'useExisting',
        ),
      );
    const target = ngMocks.get(LoggerPort);
    const registered = reads;
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(reads).toBe(registered);
    expect(target).toBe(ngMocks.get(Logger));
    expect(ngMocks.get(Logger).lastMessage).toBe('');
  });

  it('uses the intermediate alias that Angular already resolved for this injector', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    let current: typeof Logger = ExtendedLogger;
    let reads = 0;
    const alias = {
      provide: LoggerPort,
      useExisting: forwardRef(() => {
        reads += 1;
        return current;
      }),
    };
    const module = {
      imports: [MockModule(LoggingModule)],
      providers: [Logger, ExtendedLogger, alias],
    };
    TestBed.configureTestingModule(module);
    const port = ngMocks.get(LoggerPort);
    const registered = reads;
    current = Logger;

    expect('flush' in ngMocks.get(LoggerInterface)).toBe(true);
    expect(ngMocks.get(LoggerPort)).toBe(port);
    expect(port instanceof ExtendedLogger).toBe(true);
    expect(reads).toBe(registered);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(module);
    expect(ngMocks.get(LoggerPort) instanceof ExtendedLogger).toBe(
      false,
    );
    const refreshed = reads;
    expect('flush' in ngMocks.get(LoggerInterface)).toBe(false);
    expect(reads).toBe(refreshed);
  });

  it('uses the class registered under a TestBed provider getter', () => {
    let reads = 0;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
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
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(reads).toBeGreaterThan(0);
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
  });

  it('uses the forwarded TestBed key that Angular registered for the class', () => {
    @Injectable()
    class FallbackLogger {}

    let reads = 0;
    let selected: typeof LoggerPort = LoggerPort;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        { provide: LoggerPort, useClass: FallbackLogger },
        {
          provide: forwardRef(() => {
            reads += 1;
            return selected;
          }),
          useClass: Logger,
        },
      ],
    });

    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect(typeof alias.log).toBe('function');
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
  });

  it('uses the entire forwarded provider registered by a nested module wrapper', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    const provider = forwardRef(() => {
      reads += 1;
      return { provide: LoggerPort, useClass: selected };
    });
    const wrapper = Object.freeze({
      ngModule: MockModule(LoggingModule),
      providers: [[provider]],
    });
    TestBed.configureTestingModule({ imports: [[wrapper]] });
    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
    expect(wrapper.providers[0][0]).toBe(provider);
  });

  it('uses the forwarded class registered through a TestBed module wrapper', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    const provider = {
      provide: LoggerPort,
      useClass: forwardRef(() => {
        reads += 1;
        return selected;
      }),
    };
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: MockModule(LoggingModule),
          providers: [provider],
        },
      ],
    });
    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('uses the forwarded class registered by TestBed before the first alias request', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    const provider = {
      provide: LoggerPort,
      useClass: forwardRef(() => {
        reads += 1;
        return selected;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [[{ ...provider }]],
    });
    // Let Angular register the class before the reference changes.
    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('uses the class registered by TestBed when the entire provider is forwarded', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    const provider = {
      provide: LoggerPort,
      get useClass() {
        reads += 1;
        return selected;
      },
    };
    let resolutions = 0;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        forwardRef(() => {
          resolutions += 1;
          return provider;
        }),
      ],
    });
    ngMocks.get(Injector);
    const registered = reads;
    const resolved = resolutions;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(resolutions).toBe(resolved);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('uses the class returned by the TestBed provider getter at registration', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          provide: LoggerPort,
          get useClass() {
            reads += 1;
            return selected;
          },
        },
      ],
    });
    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('selects a changed class only after TestBed registers the provider again', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    const provider = { provide: LoggerPort, useClass: Logger };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    provider.useClass = ApplicationLogger;
    const original = ngMocks.get(LoggerInterface);

    expect('flush' in original).toBe(false);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      false,
    );

    ngMocks.flushTestBed();
    const updated = ngMocks.get(LoggerInterface);
    expect('flush' in updated).toBe(true);
    expect(constructions).toBe(1);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('does not read an unrelated provider getter during alias injection', () => {
    let reads = 0;
    const config = new InjectionToken<string>('config');
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
      providers: [
        {
          get provide() {
            reads += 1;
            return config;
          },
          useValue: 'configured',
        },
      ],
    });
    expect(ngMocks.get(config)).toBe('configured');
    const before = reads;
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(reads).toBe(before);
  });

  it('finds the implementation under a real module provider getter', () => {
    let reads = 0;
    @NgModule({
      imports: [MockModule(LoggingModule)],
      providers: [
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    })
    class GetterModule {}

    TestBed.configureTestingModule({ imports: [GetterModule] });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(reads).toBeGreaterThan(0);
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
  });
});
