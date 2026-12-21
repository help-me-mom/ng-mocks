import {
  Component,
  createComponent,
  EnvironmentInjector,
  forwardRef,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ɵDomRendererFactory2 } from '@angular/platform-browser';

import { MockComponent } from '../mock-component/mock-component';
import { MockProvider } from '../mock-provider/mock-provider';

import {
  observeRootAliases,
  resetAliases,
} from './ng-mocks-provider-aliases';

/**
 * A dynamic host can exist before ng-mocks starts observing registrations.
 * Check parent and forwarded view providers on that host and restore the
 * shared renderer when two compilers use the same platform.
 */
describe('ng-mocks-dynamic-roots', () => {
  it('uses the parent recipe when a host was created before observation', () => {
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
      selector: 'log-owner',
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class Parent {}

    @Component({
      selector: 'log-page',
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class Page {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    // TestBed normally observes registration before a component can be created.
    resetAliases();
    const host = createComponent(Parent, { environmentInjector });
    observeRootAliases();
    const page = createComponent(MockComponent(Page), {
      environmentInjector,
      elementInjector: host.injector,
    });
    try {
      const alias = page.injector.get(PageLogger);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      page.destroy();
      host.destroy();
    }
  });

  it('retains the forwarded key registered on a view before observation', () => {
    class First {}
    class Second {}
    let selected = First;
    const recipe = MockProvider(forwardRef(() => selected));
    @Component({
      selector: 'first-owner',
      template: '',
      providers: [recipe],
    })
    class Parent {}
    @Component({
      selector: 'second-owner',
      template: '',
      providers: [recipe],
    })
    class Child {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    resetAliases();
    const first = createComponent(Parent, { environmentInjector });
    selected = Second;
    const second = createComponent(Child, { environmentInjector });
    try {
      expect(first.injector.get(First) instanceof First).toBe(true);
      expect(second.injector.get(Second) instanceof Second).toBe(
        true,
      );
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('restores the original renderer after two compilers share one platform', () => {
    // TestBed can replace the compiler twice when its environment is reinitialized.
    resetAliases();
    const prototype = ɵDomRendererFactory2.prototype;
    const original = prototype.createRenderer;
    observeRootAliases();
    const installed = prototype.createRenderer;
    expect(installed).not.toBe(original);
    observeRootAliases();
    expect(prototype.createRenderer).toBe(installed);
    resetAliases();
    expect(prototype.createRenderer).toBe(original);
  });
});
