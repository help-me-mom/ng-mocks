import {
  Compiler,
  Component,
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

@Injectable()
class Logger extends LoggerPort {
  public flush() {}
}

@NgModule({
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * A compiled module can receive its alias target from the injector passed to its factory.
 * Follow component, module and intermediate injectors to the registered class.
 * A local factory must hide a parent class without running during method discovery.
 */
describe('abstract-methods-provider:module factory', () => {
  it('uses the parent component of the compiled module', () => {
    @Component({
      selector: 'log-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class HostComponent {}

    TestBed.configureTestingModule({ declarations: [HostComponent] });
    const moduleType = MockModule(LoggingModule);
    const host = TestBed.createComponent(HostComponent);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const ref = factory.create(host.debugElement.injector);
    try {
      expect(ref.injector.get(LoggerPort)).toBe(
        host.debugElement.injector.get(LoggerPort),
      );
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('continues past the parent component to its module', () => {
    @Component({
      selector: 'log-wrapper',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
    })
    class WrapperComponent {}

    TestBed.configureTestingModule({
      declarations: [WrapperComponent],
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const moduleType = MockModule(LoggingModule);
    const host = TestBed.createComponent(WrapperComponent);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const ref = factory.create(host.debugElement.injector);
    try {
      expect(ref.injector.get(LoggerPort)).toBe(
        ngMocks.get(LoggerPort),
      );
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('follows an empty injector to the parent module', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const moduleType = MockModule(LoggingModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const parent = Injector.create({
      providers: [],
      parent: ngMocks.get(Injector),
    });
    const ref = factory.create(parent);
    try {
      expect(ref.injector.get(LoggerPort)).toBe(
        ngMocks.get(LoggerPort),
      );
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('follows an alias registered in the supplied injector', () => {
    const moduleType = MockModule(LoggingModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const parent = Injector.create({
      providers: [
        { provide: LoggerPort, useExisting: Logger },
        { provide: Logger, useClass: Logger, deps: [] },
      ],
    });
    const ref = factory.create(parent);
    try {
      expect(ref.injector.get(LoggerPort)).toBe(parent.get(Logger));
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });

  it('keeps a local factory opaque instead of using a parent class', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const moduleType = MockModule(LoggingModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const parent = Injector.create({
      parent: ngMocks.get(Injector),
      providers: [
        {
          provide: LoggerPort,
          useFactory: () => {
            calls += 1;
            return new Logger();
          },
          deps: [],
        },
      ],
    });
    const ref = factory.create(parent);
    try {
      expect(ref.injector.get(PageLogger).flush).toBeUndefined();
      expect(calls).toBe(0);
      expect(ref.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      expect(calls).toBe(1);
    } finally {
      ref.destroy();
    }
  });

  it('uses the class registered in the supplied injector', () => {
    const moduleType = MockModule(LoggingModule);
    const factory = ngMocks
      .get(Compiler)
      .compileModuleSync(moduleType);
    const parent = Injector.create({
      providers: [
        { provide: LoggerPort, useClass: Logger, deps: [] },
      ],
    });
    const ref = factory.create(parent);
    try {
      expect(ref.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      const alias = ref.injector.get(PageLogger);
      alias.flush();
      expect(alias.flush).toHaveBeenCalled();
    } finally {
      ref.destroy();
    }
  });
});
