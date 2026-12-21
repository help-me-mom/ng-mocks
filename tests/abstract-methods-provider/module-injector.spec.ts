import {
  Component,
  createNgModule,
  Injectable,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule } from 'ng-mocks';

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
 * A mock module created outside TestBed could miss the class behind an abstract alias.
 * Check independent modules and parent injectors, including host view providers.
 */
describe('abstract-methods-provider:module injector', () => {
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
});
