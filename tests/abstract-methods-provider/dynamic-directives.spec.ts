import {
  Component,
  createComponent,
  Directive,
  EnvironmentInjector,
  forwardRef,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent } from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@Injectable()
class Logger extends LoggerPort {
  public log(message: string) {
    return message;
  }
}

@Component({
  selector: 'log-page',
  standalone: true,
  template: '',
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class PageComponent {}

@Component({
  selector: 'dynamic-log-parent',
  standalone: true,
  template: '',
})
class DynamicParent {}

/**
 * A parent can gain providers from directives passed to createComponent.
 * Check that a child alias sees both an applied directive and its host directive.
 * A forwarded class must match the registration without another lookup.
 */
describe('abstract-methods-provider:dynamic directives', () => {
  it('preserves host directives of an applied directive', () => {
    @Directive({
      standalone: true,
      selector: '[logging]',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class Logging {}

    @Directive({
      standalone: true,
      selector: '[audit]',
      hostDirectives: [Logging],
    })
    class Audit {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const host = createComponent(DynamicParent, {
      environmentInjector,
      directives: [{ type: Audit, bindings: [] }],
    });
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector: host.injector,
    });
    try {
      expect(host.injector.get(Logging) instanceof Logging).toBe(
        true,
      );
      expect(host.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      const alias = page.injector.get(PageLogger);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      page.destroy();
      host.destroy();
    }
  });

  it('uses the class registered by a directive applied at creation', () => {
    let reads = 0;
    @Directive({
      standalone: true,
      selector: '[logging]',
      providers: [
        {
          provide: LoggerPort,
          useClass: forwardRef(() => {
            reads += 1;
            return Logger;
          }),
        },
      ],
    })
    class Logging {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const host = createComponent(DynamicParent, {
      environmentInjector,
      directives: [Logging],
    });
    const registered = reads;
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector: host.injector,
    });
    try {
      expect(host.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      const alias = page.injector.get(PageLogger);
      expect(reads).toBe(registered);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      page.destroy();
      host.destroy();
    }
  });
});
