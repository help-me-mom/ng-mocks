import {
  APP_INITIALIZER,
  Component,
  createComponent,
  createEnvironmentInjector,
  createNgModule,
  Directive,
  EnvironmentInjector,
  importProvidersFrom,
  Injectable,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockModule, ngMocks } from 'ng-mocks';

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
 * An abstract alias could miss the class supplied by a standalone import or a child injector.
 * Check import order, host visibility and parent fallback during startup and after overrides.
 * A local value or factory must hide an inherited class without running the factory.
 */
describe('abstract-methods-provider:standalone', () => {
  it('continues past an empty parent injector', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class AliasModule {}

    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const parent = Injector.create({
      parent: TestBed.inject(Injector),
      providers: [],
    });
    const ref = createNgModule(MockModule(AliasModule), parent);
    try {
      const alias = ref.injector.get(PageLogger);
      expect(ref.injector.get(LoggerPort)).toBe(
        TestBed.inject(LoggerPort),
      );
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      ref.destroy();
    }
  });

  it('respects host view providers on a direct module request', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ViewAliasModule {}

    @Injectable()
    class ViewLogger extends Logger {
      public flush() {}
    }

    @Component({
      standalone: true,
      selector: 'log-view-host',
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [{ provide: LoggerPort, useClass: ViewLogger }],
    })
    class HostComponent {}

    const host = TestBed.createComponent(HostComponent);
    const real = createNgModule(
      ViewAliasModule,
      host.debugElement.injector,
    );
    const mock = createNgModule(
      MockModule(ViewAliasModule),
      host.debugElement.injector,
    );
    try {
      expect(
        real.injector.get(PageLogger) instanceof ViewLogger,
      ).toBe(true);
      expect('flush' in mock.injector.get(PageLogger)).toBe(true);
      expect(mock.injector.get(LoggerPort)).toBe(
        real.injector.get(PageLogger),
      );
    } finally {
      mock.destroy();
      real.destroy();
    }
  });

  it('uses the host injector passed to a module as its parent', () => {
    @NgModule({
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class HostInjectorModule {}

    @Component({
      standalone: true,
      selector: 'log-service-host',
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class HostComponent {}

    const host = TestBed.createComponent(HostComponent);
    const ref = createNgModule(
      MockModule(HostInjectorModule),
      host.debugElement.injector,
    );
    try {
      const alias = ref.injector.get(PageLogger);
      expect(ref.injector.get(LoggerPort)).toBe(
        host.debugElement.injector.get(LoggerPort),
      );
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
      expect(ref.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
    } finally {
      ref.destroy();
    }
  });

  it('resolves an alias from an independently created mock module', () => {
    const ref = createNgModule(MockModule(LoggingModule));
    try {
      const alias = ref.injector.get(PageLogger);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
      expect(ref.injector.get(LoggerPort).log).not.toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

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

  it('uses the child injector module for a component alias', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class PageComponent {}

    TestBed.configureTestingModule({});
    const child = createEnvironmentInjector(
      [importProvidersFrom(MockModule(LoggingModule))],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(MockComponent(PageComponent), {
        environmentInjector: child,
      });
      try {
        const alias = page.injector.get(PageLogger);
        alias.log('test');
        expect(alias.log).toHaveBeenCalledWith('test');
        expect(page.injector.get(LoggerPort)).toBe(
          child.get(LoggerPort),
        );
        expect(child.get(LoggerPort).log).not.toHaveBeenCalled();
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('finds the TestBed implementation through an empty child environment', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class PageComponent {}

    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      // A cached miss on the child still delegates to TestBed.
      expect(child.get(LoggerPort)).toBe(TestBed.inject(LoggerPort));
      const page = createComponent(MockComponent(PageComponent), {
        environmentInjector: child,
      });
      try {
        const alias = page.injector.get(PageLogger);
        alias.log('test');

        expect(alias.log).toHaveBeenCalledWith('test');
        expect(page.injector.get(LoggerPort)).toBe(
          TestBed.inject(LoggerPort),
        );
        expect(TestBed.inject(LoggerPort) instanceof Logger).toBe(
          true,
        );
      } finally {
        page.destroy();
      }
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

  it('lets an explicit undefined in an empty child hide a TestBed implementation', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class PageComponent {}

    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [{ provide: LoggerPort, useValue: undefined }],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const page = createComponent(MockComponent(PageComponent), {
        environmentInjector: child,
      });
      try {
        expect(page.injector.get(PageLogger).log).toBeUndefined();
        expect(page.injector.get(LoggerPort)).toBeUndefined();
        expect(TestBed.inject(LoggerPort) instanceof Logger).toBe(
          true,
        );
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('leaves a direct child factory idle and ignores the parent implementation', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class PageComponent {}

    let calls = 0;
    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const child = createEnvironmentInjector(
      [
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
      const page = createComponent(MockComponent(PageComponent), {
        environmentInjector: child,
      });
      try {
        expect(page.injector.get(PageLogger).log).toBeUndefined();
        expect(calls).toBe(0);
        expect(page.injector.get(LoggerPort) instanceof Logger).toBe(
          true,
        );
        expect(calls).toBe(1);
        expect(page.injector.get(LoggerPort)).not.toBe(
          TestBed.inject(LoggerPort),
        );
      } finally {
        page.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('finds the implementation in the standalone import', () => {
    @Component({
      standalone: true,
      selector: 'log-label',
      template: '',
    })
    class LabelComponent {}

    @Directive({ standalone: true, selector: '[log]' })
    class LogDirective {}

    @Component({
      standalone: true,
      imports: [
        LogDirective,
        LabelComponent,
        MockModule(LoggingModule),
      ],
      template: '<log-label log></log-label>',
    })
    class TargetComponent {}

    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const alias = ngMocks.get(PageLogger);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
  });

  it('finds an implementation added to standalone imports by TestBed', () => {
    @Component({ standalone: true, template: '' })
    class UpdatedComponent {}

    TestBed.configureTestingModule({ imports: [UpdatedComponent] });
    TestBed.overrideComponent(UpdatedComponent, {
      add: { imports: [MockModule(LoggingModule)] },
    });
    const alias = ngMocks.get(PageLogger);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
  });
});
