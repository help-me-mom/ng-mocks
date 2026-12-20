import {
  forwardRef,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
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
  providers: [
    { provide: LoggerInterface, useExisting: LoggerPort },
    { provide: LoggerPort, useExisting: Logger },
    Logger,
  ],
})
class AliasModule {}

@NgModule({ providers: [{ provide: LoggerPort, useClass: Logger }] })
class LoggerModule {}

@NgModule({
  imports: [LoggerModule],
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class ConsumerModule {}

@NgModule({
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * Abstract methods disappeared when an alias pointed to another token.
 * Follow the registered class through alias chains, module imports and wrapper providers.
 * Check overrides and TestBed flushes without constructing targets or calling factories.
 * Each mocked alias needs its own spies.
 */
describe('abstract-methods-provider:alias target', () => {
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

  it('uses the implementation behind the alias without constructing it', async () => {
    await MockBuilder().mock(TargetModule);
    const alias = ngMocks.get(LoggerInterface);

    expect(alias instanceof LoggerInterface).toBe(true);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('narrows an injectable mock to its abstract service type', async () => {
    await MockBuilder().mock(TargetModule);
    const candidate: object = ngMocks.get(LoggerPort);

    if (!isMockOf(candidate, LoggerPort, 'i')) {
      throw new Error('Expected the mocked injectable');
    }
    candidate.log('test');
    expect(candidate.log).toHaveBeenCalledWith('test');
    expect(isMockOf(candidate, LoggerInterface, 'i')).toBe(false);
  });

  it('narrows a mocked abstract alias without a declaration flag', async () => {
    await MockBuilder().mock(TargetModule);
    const candidate: object = ngMocks.get(LoggerInterface);

    if (!isMockOf(candidate, LoggerInterface)) {
      throw new Error('Expected the mocked alias');
    }
    candidate.log('test');
    expect(candidate.log).toHaveBeenCalledWith('test');
    expect(isMockOf(candidate, LoggerPort)).toBe(false);
  });

  it('follows a second alias registered after the first one', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(AliasModule)],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(ngMocks.get(Logger).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('does not instantiate the real implementation of a mocked alias', async () => {
    await MockBuilder(TargetModule).mock(LoggerInterface);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('uses the class registered for an injection token', async () => {
    const port = new InjectionToken<LoggerPort>('port');
    @NgModule({
      providers: [
        { provide: LoggerInterface, useExisting: port },
        { provide: port, useClass: Logger },
      ],
    })
    class TokenModule {}

    await MockBuilder().mock(TokenModule);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(port).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('finds the implementation in an imported module', async () => {
    await MockBuilder().mock(ConsumerModule);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('finds the implementation when MockModule mocks the importing module', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ConsumerModule)],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('finds the implementation when the module is only re-exported', async () => {
    @NgModule({
      exports: [LoggerModule],
      providers: [
        { provide: LoggerInterface, useExisting: LoggerPort },
      ],
    })
    class ReexportModule {}

    await MockBuilder().mock(ReexportModule);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the importing module override after the original implementation was cached', () => {
    @Injectable()
    class OtherLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      imports: [LoggerModule],
      providers: [
        { provide: LoggerInterface, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: OtherLogger },
      ],
    })
    class OverrideModule {}

    MockModule(LoggerModule);
    TestBed.configureTestingModule({
      imports: [MockModule(OverrideModule)],
    });
    const alias = ngMocks.get(LoggerInterface);
    expect('flush' in alias).toBe(true);
    expect(constructions).toBe(0);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [MockModule(ConsumerModule)],
    });
    const original = ngMocks.get(LoggerInterface);
    original.log('test');
    expect(original.log).toHaveBeenCalledWith('test');
    expect('flush' in original).toBe(false);
    expect(constructions).toBe(0);
  });

  it('keeps target factories idle when the alias is mocked', async () => {
    let calls = 0;
    @NgModule({
      providers: [
        { provide: LoggerInterface, useExisting: Logger },
        {
          provide: Logger,
          useFactory: () => {
            calls += 1;
            return new Logger();
          },
        },
      ],
    })
    class FactoryModule {}

    await MockBuilder(FactoryModule).mock(LoggerInterface);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(calls).toBe(0);
    expect(constructions).toBe(0);
  });

  it('uses the declared implementation in the providers supplied to guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [
        { provide: LoggerInterface, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: Logger },
      ]),
    );
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('resolves an alias through the module imports in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [ConsumerModule]),
    );
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the later TestBed provider after guts supplies the alias', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule(
      ngMocks.guts(undefined, TargetModule),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const alias = ngMocks.get(LoggerInterface);
    expect('flush' in alias).toBe(true);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('uses the class supplied by a wrapper provider getter', () => {
    const providers = [{ provide: LoggerPort, useClass: Logger }];
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: MockModule(LoggingModule),
          get providers() {
            return providers;
          },
        },
      ],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
  });

  it('finds the implementation in the module returned by a wrapper getter', () => {
    const module = MockModule(TargetModule);
    TestBed.configureTestingModule({
      imports: [
        {
          get ngModule() {
            return module;
          },
        },
      ],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the implementation supplied by the module wrapper', () => {
    TestBed.configureTestingModule({
      imports: [
        MockModule({
          ngModule: LoggingModule,
          providers: [{ provide: LoggerPort, useClass: Logger }],
        }),
      ],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the implementation supplied by the parent module', async () => {
    @NgModule({
      imports: [LoggingModule],
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class ParentModule {}

    await MockBuilder().mock(ParentModule);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses a wrapper implementation selected by MockBuilder', async () => {
    await MockBuilder().mock({
      ngModule: LoggingModule,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses a supplied class without constructing it for a mocked alias', async () => {
    await MockBuilder()
      .mock(LoggingModule)
      .provide({ provide: LoggerPort, useClass: Logger });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('resolves a chain inside a mock imported by a real module', () => {
    @NgModule({
      imports: [MockModule(AliasModule)],
    })
    class HostModule {}

    TestBed.configureTestingModule({
      imports: [{ ngModule: HostModule }],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(ngMocks.get(Logger).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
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

  it('uses the real importing module to find the alias target without instantiating it', () => {
    @NgModule({
      imports: [MockModule(LoggingModule)],
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class LoggingHostModule {}

    TestBed.configureTestingModule({
      imports: [{ ngModule: LoggingHostModule }],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('follows an explicitly mocked wrapper target', async () => {
    await MockBuilder()
      .mock({
        ngModule: LoggingModule,
        providers: [{ provide: LoggerPort, useClass: Logger }],
      })
      .mock(LoggerPort);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('respects a bare TestBed class that replaces the imported implementation', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [
        { provide: LoggerInterface, useExisting: Logger },
        { provide: Logger, useClass: ExtendedLogger },
      ],
    })
    class ExtendedModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(ExtendedModule)],
      providers: [Logger],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect('flush' in alias).toBe(false);
    expect(constructions).toBe(0);
    expect(ngMocks.get(Logger) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('respects a TestBed value override of an imported implementation', () => {
    const provided = { log: () => undefined };
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    TestBed.overrideProvider(LoggerPort, { useValue: provided });

    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    expect(ngMocks.get(LoggerPort)).toBe(provided);
    expect(constructions).toBe(0);
  });

  it('does not call an overriding factory to find the alias methods', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    TestBed.overrideProvider(LoggerPort, {
      useFactory: () => new Logger(),
      deps: [],
    });

    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('uses the current implementation after flushing TestBed', () => {
    @Injectable()
    class ReplacementLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    const original = ngMocks.get(LoggerInterface);
    original.log('first');
    expect('flush' in original).toBe(false);
    ngMocks.flushTestBed();

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ReplacementLogger },
      ],
    });
    const updated = ngMocks.get(LoggerInterface);
    expect('flush' in updated).toBe(true);
    expect(updated.log).not.toHaveBeenCalled();
    expect(original.log).toHaveBeenCalledWith('first');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ReplacementLogger).toBe(
      true,
    );
  });

  it('uses a newly supplied implementation after flushing TestBed', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
    });
    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    ngMocks.flushTestBed();

    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const updated = ngMocks.get(LoggerInterface);
    updated.log('next');
    expect(updated.log).toHaveBeenCalledWith('next');
    expect(constructions).toBe(0);
  });

  it('keeps the real target when the first module is imported again', () => {
    @Injectable()
    class LastLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [{ provide: LoggerPort, useClass: LastLogger }],
    })
    class LastModule {}

    TestBed.configureTestingModule({
      imports: [
        MockModule(LoggingModule),
        LoggerModule,
        LastModule,
        LoggerModule,
      ],
    });
    expect(constructions).toBe(0);
    const alias = ngMocks.get(LoggerInterface);
    expect('flush' in alias).toBe(true);
    expect(alias).toBe(ngMocks.get(LoggerPort));
    expect(ngMocks.get(LoggerPort) instanceof LastLogger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('keeps a later implementation when two mocked imports share a dependency', () => {
    @Injectable()
    class SelectedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [{ provide: LoggerPort, useClass: SelectedLogger }],
    })
    class SelectedModule {}

    @NgModule({
      imports: [LoggerModule, SelectedModule, LoggerModule],
      providers: [
        { provide: LoggerInterface, useExisting: LoggerPort },
      ],
    })
    class RepeatedModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(RepeatedModule)],
    });
    const alias = ngMocks.get(LoggerInterface);
    expect('flush' in alias).toBe(true);
    alias.log('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });
});
