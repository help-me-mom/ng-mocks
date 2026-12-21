import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockModule, ngMocks } from 'ng-mocks';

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
 * Each mocked alias needs its own spies.
 */
describe('abstract-methods-provider:alias target', () => {
  beforeEach(() => {
    constructions = 0;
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
