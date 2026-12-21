import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class RootService {}

@Injectable()
class Client {
  public constructor(public readonly root: RootService) {}
}

@Injectable()
abstract class PageLogger {
  public abstract flush(): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@Injectable()
class Logger extends LoggerPort {
  public flush() {}
}

@NgModule({
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class LoggingModule {}

@Component({
  selector: 'target-logger',
  ['standalone' as never]: false,
  template: '',
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class ConsumerComponent {}

// View Engine compiles aliases and class providers before the first injection.
// Ivy reads the alias when a consumer requests it and prefers a supplied factory.
const ivy = (
  ConsumerComponent as typeof ConsumerComponent & { ɵcmp?: object }
).ɵcmp;

/**
 * A provider getter can return undefined and leave another strategy active.
 * Check which factory, alias or constructor Angular selects and when it reads each getter.
 * Preserve the factory receiver, constructor dependencies and multi provider identity.
 */
describe('abstract-methods-provider:optional alias', () => {
  it('uses the factory selected on a sibling directive without reading it again', () => {
    let factories = 0;
    const supplied = new Logger();
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [
        {
          provide: LoggerPort,
          get useFactory() {
            factories += 1;
            return () => supplied;
          },
          useClass: Logger,
        },
      ],
    })
    class PortDirective {}

    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(ConsumerComponent)],
    });
    const fixture = MockRender(
      '<target-logger logPort></target-logger>',
    );
    const registered = factories;
    ngMocks.get(fixture.point, PageLogger);
    expect(factories).toBe(registered);
    if (ivy) {
      expect(ngMocks.get(fixture.point, LoggerPort)).toBe(supplied);
    } else {
      expect(
        ngMocks.get(fixture.point, LoggerPort) instanceof Logger,
      ).toBe(true);
      expect(ngMocks.get(fixture.point, LoggerPort)).not.toBe(
        supplied,
      );
    }
  });

  it('follows the pending directive alias without rechecking an absent factory', () => {
    let factories = 0;
    let aliases = 0;
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [
        Logger,
        {
          provide: LoggerPort,
          get useFactory() {
            factories += 1;
            return undefined;
          },
          get useExisting() {
            aliases += 1;
            return Logger;
          },
        },
      ],
    })
    class PortDirective {}

    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(ConsumerComponent)],
    });
    const fixture = MockRender(
      '<target-logger logPort></target-logger>',
    );
    const registered = factories;
    const checked = aliases;
    expect(
      ngMocks.get(fixture.point, PageLogger).flush,
    ).not.toHaveBeenCalled();
    expect(factories).toBe(registered);
    if (ivy) {
      expect(aliases).toBe(checked + 1);
    } else {
      expect(aliases).toBe(checked);
    }
    expect(ngMocks.get(fixture.point, LoggerPort)).toBe(
      ngMocks.get(fixture.point, Logger),
    );
  });

  it('keeps the constructor selected after an alias getter returns undefined', () => {
    let reads = 0;
    const provider = {
      provide: LoggerPort,
      get useExisting() {
        reads += 1;
        return undefined;
      },
      deps: [],
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    ngMocks.get(PageLogger);
    expect(reads).toBe(registered);
  });

  it('uses the registered class after a factory getter returns undefined', () => {
    let reads = 0;
    let factories = 0;
    const provider = {
      provide: LoggerPort,
      get useFactory() {
        factories += 1;
        return undefined;
      },
      useClass: forwardRef(() => {
        reads += 1;
        return Logger;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    const checked = factories;
    expect(ngMocks.get(PageLogger).flush).not.toHaveBeenCalled();
    expect(reads).toBe(registered);
    expect(factories).toBe(checked);
  });

  it('preserves the provider receiver when a factory takes precedence', () => {
    const supplied = new Logger();
    let reads = 0;
    let factories = 0;
    const provider = {
      provide: LoggerPort,
      supplied,
      get useClass() {
        reads += 1;
        return Logger;
      },
      get useFactory() {
        factories += 1;
        return function (this: { supplied: Logger }) {
          return this.supplied;
        };
      },
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = factories;
    ngMocks.get(PageLogger);
    expect(factories).toBe(registered);
    if (ivy) {
      expect(ngMocks.get(LoggerPort)).toBe(supplied);
      expect(reads).toBe(0);
    } else {
      expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
      expect(ngMocks.get(LoggerPort)).not.toBe(supplied);
      expect(reads).toBe(2);
    }
  });

  it('does not recheck an absent factory when following an alias', () => {
    let factories = 0;
    let aliases = 0;
    const provider = {
      provide: LoggerPort,
      get useFactory() {
        factories += 1;
        return undefined;
      },
      get useExisting() {
        aliases += 1;
        return Logger;
      },
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [Logger, provider],
    });
    ngMocks.get(Injector);
    const registered = factories;
    const checked = aliases;
    expect(ngMocks.get(PageLogger).flush).not.toHaveBeenCalled();
    expect(factories).toBe(registered);
    if (ivy) {
      expect(aliases).toBe(checked + 1);
    } else {
      expect(aliases).toBe(checked);
    }
    expect(ngMocks.get(LoggerPort)).toBe(ngMocks.get(Logger));
  });

  it('shares repeated recipes when a lazy multi flag is true', () => {
    const plugins = new InjectionToken<Logger[]>('plugins');
    let reads = 0;
    const recipe = {
      provide: plugins,
      get multi() {
        reads += 1;
        return true;
      },
      useClass: Logger,
    };
    TestBed.configureTestingModule({ providers: [recipe, recipe] });
    const values = ngMocks.get(plugins);
    expect(values.length).toBe(2);
    if (ivy) {
      expect(values[0]).toBe(values[1]);
    } else {
      expect(values[0]).not.toBe(values[1]);
    }
    expect(reads).toBe(2);
  });

  it('retains the registered class with an unset factory', () => {
    let reads = 0;
    const provider = {
      provide: LoggerPort,
      useFactory: undefined,
      useClass: forwardRef(() => {
        reads += 1;
        return Logger;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    expect(ngMocks.get(PageLogger).flush).not.toHaveBeenCalled();
    expect(reads).toBe(registered);
  });

  it('uses explicit constructor dependencies when the alias is absent', () => {
    const root = new InjectionToken<RootService>('client root');
    const custom = new RootService();
    TestBed.configureTestingModule({
      providers: [
        RootService,
        { provide: root, useValue: custom },
        { provide: Client, useExisting: undefined, deps: [root] },
      ],
    });
    if (ivy) {
      expect(ngMocks.get(Client).root).toBe(custom);
    } else {
      // View Engine treats a provider without a selected strategy as a value.
      expect(ngMocks.get(Client)).toBeUndefined();
    }
    expect(ngMocks.get(RootService)).not.toBe(custom);
  });

  it('leaves the constructor dependencies idle for a real alias', () => {
    const client = new Client(new RootService());
    const current = new InjectionToken<Client>('client');
    let reads = 0;
    const alias = {
      provide: Client,
      useExisting: current,
      get deps() {
        reads += 1;
        return [RootService];
      },
    };
    TestBed.configureTestingModule({
      providers: [{ provide: current, useValue: client }, alias],
    });
    expect(ngMocks.get(Client)).toBe(client);
    if (ivy) {
      expect(reads).toBe(0);
    } else {
      expect(reads).toBe(1);
    }
  });

  it('uses the registered class when the optional alias is absent', () => {
    let reads = 0;
    const provider = {
      provide: LoggerPort,
      useExisting: undefined,
      useClass: forwardRef(() => {
        reads += 1;
        return Logger;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    const alias = ngMocks.get(PageLogger);
    expect(alias.flush).not.toHaveBeenCalled();
    expect(reads).toBe(registered);
  });

  it('uses the registered class when a lazy multi flag is false', () => {
    let reads = 0;
    let flags = 0;
    const provider = {
      provide: LoggerPort,
      get multi() {
        flags += 1;
        return false;
      },
      useClass: forwardRef(() => {
        reads += 1;
        return Logger;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [provider],
    });
    ngMocks.get(Injector);
    const registered = reads;
    const checked = flags;
    expect(ngMocks.get(PageLogger).flush).not.toHaveBeenCalled();
    expect(reads).toBe(registered);
    expect(flags).toBe(checked);
  });
});
