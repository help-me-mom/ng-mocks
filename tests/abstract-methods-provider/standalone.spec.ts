import {
  Component,
  createComponent,
  createEnvironmentInjector,
  Directive,
  EnvironmentInjector,
  importProvidersFrom,
  Injectable,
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
 * Check component imports and TestBed overrides before falling back to the parent injector.
 * A local value or factory must hide an inherited class without running the factory.
 */
describe('abstract-methods-provider:standalone', () => {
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
