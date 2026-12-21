import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract flush(): void;
}

@Injectable()
class Logger extends PageLogger {
  public flush() {}
}

const ALIASES = new InjectionToken<object[]>('aliases');

@Directive({
  selector: '[item]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: ALIASES,
      multi: true,
      get useFactory() {
        return undefined;
      },
      useExisting: forwardRef(() => TargetDirective),
    },
  ],
})
class TargetDirective {}

@Component({
  selector: 'logger-page',
  template: '',
  ['standalone' as never]: false,
  providers: [
    {
      provide: PageLogger,
      get useFactory() {
        return undefined;
      },
      useExisting: forwardRef(() => PageComponent),
    },
  ],
})
class PageComponent {
  public flush() {}
}

/**
 * An unset factory or alias could hide the provider that Angular actually selected.
 * Check component and directive self aliases, multi providers and classes in viewProviders.
 * Rebuilding must update the mock's methods when the selected class or alias changes.
 */
describe('abstract-methods-provider:optional sources', () => {
  it('lets Angular select both self aliases when the factories are absent', () => {
    TestBed.configureTestingModule({
      declarations: [PageComponent, TargetDirective],
    });
    const node = MockRender('<logger-page item></logger-page>').point;
    expect(ngMocks.get(node, PageLogger)).toBe(
      ngMocks.get(node, PageComponent),
    );
    const aliases = ngMocks.get(node, ALIASES);
    expect(aliases.length).toBe(1);
    expect(aliases[0]).toBe(ngMocks.get(node, TargetDirective));
  });

  it('preserves the component self alias when the factory is absent', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(PageComponent)],
    });
    const node = MockRender('<logger-page></logger-page>').point;
    expect(ngMocks.get(node, PageLogger)).toBe(
      ngMocks.get(node, PageComponent),
    );
  });

  it('preserves the multi self alias when the factory is absent', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const node = MockRender('<div item></div>').point;
    const aliases = ngMocks.get(node, ALIASES);
    expect(aliases.length).toBe(1);
    expect(aliases[0]).toBe(ngMocks.get(node, TargetDirective));
  });

  it('keeps the class in viewProviders when the factory is absent', () => {
    @Component({
      selector: 'log-view',
      template: '',
      ['standalone' as never]: false,
      viewProviders: [
        {
          provide: PageLogger,
          get useFactory() {
            return undefined;
          },
          useClass: Logger,
        },
      ],
    })
    class LogViewComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(LogViewComponent)],
    });
    const node = MockRender('<log-view></log-view>').point;
    const logger = ngMocks.get(node, PageLogger);
    logger.flush();
    expect(logger.flush).toHaveBeenCalled();
  });

  it('uses the same local class or self alias as the compiled directive', () => {
    const base = { provide: PageLogger, useClass: Logger };
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [
        { ...base, useExisting: forwardRef(() => LogDirective) },
      ],
    })
    class LogDirective {
      public flush() {}
    }

    TestBed.configureTestingModule({ declarations: [LogDirective] });
    const real = MockRender('<div logPort></div>').point;
    const self =
      ngMocks.get(real, PageLogger) ===
      ngMocks.get(real, LogDirective);
    expect(self).toBe('ɵdir' in LogDirective);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [MockDirective(LogDirective)],
    });
    const mock = MockRender('<div logPort></div>').point;
    const logger = ngMocks.get(mock, PageLogger);
    expect(logger === ngMocks.get(mock, LogDirective)).toBe(self);
    expect(logger.flush).not.toHaveBeenCalled();
  });

  it('keeps directive provider precedence during builder discovery', async () => {
    const base = { provide: PageLogger, useClass: Logger };
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [
        { ...base, useExisting: forwardRef(() => LogPortDirective) },
      ],
    })
    class LogPortDirective {
      public flush() {}
    }

    await MockBuilder().mock(LogPortDirective);
    const node = MockRender('<div logPort></div>').point;
    const logger = ngMocks.get(node, PageLogger);
    expect(logger === ngMocks.get(node, LogPortDirective)).toBe(
      'ɵdir' in LogPortDirective,
    );
    expect(logger.flush).not.toHaveBeenCalled();
  });

  it('updates the class implementation when the optional factory stays absent', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public archive() {}
    }

    const recipe = {
      provide: PageLogger,
      useClass: Logger,
      useFactory: undefined,
    };
    @NgModule({ providers: [recipe] })
    class ClassLoggerModule {}

    const first = MockModule(ClassLoggerModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect('archive' in ngMocks.get(PageLogger)).toBe(false);
    TestBed.resetTestingModule();

    recipe.useClass = ExtendedLogger;
    TestBed.configureTestingModule({
      imports: [MockModule(ClassLoggerModule)],
    });
    const next = ngMocks.get(PageLogger);
    expect('archive' in next).toBe(true);
    expect(next.flush).not.toHaveBeenCalled();
  });

  it('updates the alias implementation when the optional factory stays absent', () => {
    @Injectable()
    class ArchiveLogger extends Logger {
      public archive() {}
    }

    const recipe = {
      provide: PageLogger,
      useExisting: Logger,
      useFactory: undefined,
    };
    @NgModule({ providers: [Logger, ArchiveLogger, recipe] })
    class AliasLoggerModule {}

    const first = MockModule(AliasLoggerModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect('archive' in ngMocks.get(PageLogger)).toBe(false);
    TestBed.resetTestingModule();

    recipe.useExisting = ArchiveLogger;
    TestBed.configureTestingModule({
      imports: [MockModule(AliasLoggerModule)],
    });
    const next = ngMocks.get(PageLogger);
    expect('archive' in next).toBe(true);
    expect(next).not.toBe(ngMocks.get(ArchiveLogger));
  });

  it('updates an explicit mock when only the selected alias changes', () => {
    @Injectable()
    class FileLogger extends Logger {
      public archive() {}
    }

    const recipe = {
      provide: PageLogger,
      useClass: Logger,
      useExisting: Logger,
    };
    @NgModule({ providers: [Logger, FileLogger, recipe] })
    class FileLoggerModule {}

    ngMocks.globalMock(PageLogger);
    try {
      const first = MockModule(FileLoggerModule);
      expect(MockModule(FileLoggerModule)).toBe(first);
      recipe.useExisting = FileLogger;
      TestBed.configureTestingModule({
        imports: [MockModule(FileLoggerModule)],
      });
      const next = ngMocks.get(PageLogger);
      expect('archive' in next).toBe('ɵmod' in FileLoggerModule);
      expect(next).not.toBe(ngMocks.get(FileLogger));
      expect(next.flush).not.toHaveBeenCalled();
    } finally {
      ngMocks.globalWipe(PageLogger);
    }
  });

  it('copies methods from the selected alias without sharing the mock', () => {
    @NgModule({
      providers: [
        Logger,
        {
          provide: PageLogger,
          get useFactory() {
            return undefined;
          },
          useExisting: Logger,
        },
      ],
    })
    class FeatureModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(FeatureModule)],
    });
    const alias = ngMocks.get(PageLogger);
    expect(typeof alias.flush).toBe('function');
    expect(alias).not.toBe(ngMocks.get(Logger));
  });

  it('finds the class behind a token with an absent factory', () => {
    const port = new InjectionToken<Logger>('port');
    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: port },
        {
          provide: port,
          get useFactory() {
            return undefined;
          },
          useClass: Logger,
        },
      ],
    })
    class TokenModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(TokenModule)],
    });
    const alias = ngMocks.get(PageLogger);
    expect(typeof alias.flush).toBe('function');
    expect(alias).not.toBe(ngMocks.get(port));
  });

  it('finds the class behind a token with an absent alias', () => {
    const port = new InjectionToken<Logger>('port');
    @NgModule({
      providers: [
        { provide: PageLogger, useExisting: port },
        {
          provide: port,
          get useExisting() {
            return undefined;
          },
          useClass: Logger,
        },
      ],
    })
    class AliasTokenModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(AliasTokenModule)],
    });
    const alias = ngMocks.get(PageLogger);
    expect(typeof alias.flush).toBe('function');
    expect(alias).not.toBe(ngMocks.get(port));
  });
});
