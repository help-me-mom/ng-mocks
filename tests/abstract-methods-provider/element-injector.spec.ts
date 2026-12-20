import { CommonModule } from '@angular/common';
import {
  APP_INITIALIZER,
  Component,
  ComponentRef,
  createComponent,
  createEnvironmentInjector,
  EnvironmentInjector,
  forwardRef,
  Injectable,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRenderFactory, ngMocks } from 'ng-mocks';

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

@Injectable()
class ApplicationLogger extends Logger {
  public flush() {}
}

@Component({
  selector: 'log-page',
  standalone: true,
  template: '',
  providers: [{ provide: PageLogger, useExisting: LoggerPort }],
})
class PageComponent {}

/**
 * Dynamic components and template outlets can supply an injector outside the view hierarchy.
 * Skipping it gave mocked aliases methods from the wrong class.
 * Compare element, view and environment provider precedence with Angular, including nested outlets.
 */
describe('abstract-methods-provider:element injector', () => {
  it('uses the parent class registered during application initialization', () => {
    let reads = 0;
    @Component({
      standalone: true,
      selector: 'startup-log-parent',
      template: '',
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
    class StartupParent {}

    let host: ComponentRef<StartupParent>;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: APP_INITIALIZER,
          multi: true,
          deps: [EnvironmentInjector],
          useFactory:
            (environmentInjector: EnvironmentInjector) => () => {
              host = createComponent(StartupParent, {
                environmentInjector,
              });
            },
        },
      ],
    });
    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const registered = reads;
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector: host!.injector,
    });
    try {
      expect(host!.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      const alias = page.injector.get(PageLogger);
      expect(reads).toBe(registered);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      page.destroy();
      host!.destroy();
    }
  });

  it('uses the class registered on a dynamically created parent', () => {
    let selected: typeof Logger = Logger;
    let reads = 0;
    @Component({
      standalone: true,
      selector: 'dynamic-log-parent',
      template: '',
      providers: [
        {
          provide: LoggerPort,
          useClass: forwardRef(() => {
            reads += 1;
            return selected;
          }),
        },
      ],
    })
    class DynamicParent {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const host = createComponent(DynamicParent, {
      environmentInjector,
    });
    const registered = reads;
    selected = ApplicationLogger;
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector: host.injector,
    });
    try {
      expect(
        host.injector.get(LoggerPort) instanceof ApplicationLogger,
      ).toBe(false);
      const alias = page.injector.get(PageLogger);
      expect('flush' in alias).toBe(false);
      expect(reads).toBe(registered);
      alias.log('message');
      expect(alias.log).toHaveBeenCalledWith('message');
    } finally {
      page.destroy();
      host.destroy();
    }
  });

  it('checks the outer template outlet after the inner outlet misses', () => {
    TestBed.configureTestingModule({
      imports: [CommonModule, MockComponent(PageComponent)],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const inner = Injector.create({ providers: [] });
    const outer = Injector.create({
      providers: [
        { provide: LoggerPort, useClass: Logger, deps: [] },
      ],
    });
    const fixture = MockRenderFactory(
      `
        <ng-template #section>
          <ng-template #body><log-page></log-page></ng-template>
          <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="inner"></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="section" [ngTemplateOutletInjector]="outer"></ng-container>
      `,
      ['inner', 'outer'],
    )({ inner, outer });
    const page = ngMocks.find(fixture, PageComponent);
    expect(page.injector.get(LoggerPort)).toBe(outer.get(LoggerPort));
    const alias = page.injector.get(PageLogger);
    expect('flush' in alias).toBe(false);
    alias.log('message');
    expect(alias.log).toHaveBeenCalledWith('message');
  });

  it('uses the normal view provider after the outlet injector misses', () => {
    @Component({
      selector: 'other-log-page',
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class OtherLogPage {}

    @Component({
      selector: 'fallback-section',
      standalone: true,
      imports: [PageComponent, MockComponent(OtherLogPage)],
      template:
        '<log-page></log-page><other-log-page></other-log-page>',
      viewProviders: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class FallbackSection {}

    TestBed.configureTestingModule({
      imports: [CommonModule, FallbackSection],
    });
    const outlet = Injector.create({ providers: [] });
    const fixture = MockRenderFactory(
      `
        <ng-template #body><fallback-section></fallback-section></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      ['outlet'],
    )({ outlet });
    const real = ngMocks
      .find(fixture, PageComponent)
      .injector.get(PageLogger);
    const mock = ngMocks
      .find(fixture, OtherLogPage)
      .injector.get(PageLogger);
    expect(real instanceof ApplicationLogger).toBe(true);
    expect('flush' in mock).toBe(true);
    mock.log('message');
    expect(mock.log).toHaveBeenCalledWith('message');
  });

  it('resolves the alias in an intermediate injector through its own parent', () => {
    @Injectable()
    abstract class Transport extends LoggerPort {}

    @Component({
      standalone: true,
      selector: 'transport-parent',
      template: '',
    })
    class TransportParent {}

    TestBed.configureTestingModule({
      providers: [{ provide: Transport, useClass: Logger }],
    });
    const host = TestBed.createComponent(TransportParent);
    const environmentInjector = createEnvironmentInjector(
      [{ provide: Transport, useClass: ApplicationLogger }],
      TestBed.inject(EnvironmentInjector),
    );
    const elementInjector = Injector.create({
      parent: host.debugElement.injector,
      providers: [{ provide: LoggerPort, useExisting: Transport }],
    });
    const options = { environmentInjector, elementInjector };
    const real = createComponent(PageComponent, options);
    const mock = createComponent(
      MockComponent(PageComponent),
      options,
    );
    try {
      expect(real.injector.get(PageLogger)).toBe(
        TestBed.inject(Transport),
      );
      expect(
        mock.injector.get(Transport) instanceof ApplicationLogger,
      ).toBe(true);
      expect('flush' in mock.injector.get(PageLogger)).toBe(false);
      mock.injector.get(PageLogger).log('message');
      expect(mock.injector.get(PageLogger).log).toHaveBeenCalledWith(
        'message',
      );
    } finally {
      mock.destroy();
      real.destroy();
      environmentInjector.destroy();
    }
  });

  it('matches a public page alias under a view provider inside a template outlet', () => {
    @Component({
      selector: 'other-page',
      standalone: true,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class OtherPage {}

    @Component({
      selector: 'page-section',
      standalone: true,
      imports: [PageComponent, MockComponent(OtherPage)],
      template: '<log-page></log-page><other-page></other-page>',
      viewProviders: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class PageSection {}

    TestBed.configureTestingModule({
      imports: [CommonModule, PageSection],
    });
    const outlet = Injector.create({
      providers: [
        { provide: LoggerPort, useClass: Logger, deps: [] },
      ],
    });
    const fixture = MockRenderFactory(
      `
        <ng-template #body><page-section></page-section></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      ['outlet'],
    )({ outlet });
    const real = ngMocks
      .find(fixture, PageComponent)
      .injector.get(PageLogger);
    const mock = ngMocks
      .find(fixture, OtherPage)
      .injector.get(PageLogger);
    expect(real).toBe(outlet.get(LoggerPort));
    expect('flush' in mock).toBe(false);
    mock.log('message');
    expect(mock.log).toHaveBeenCalledWith('message');
  });

  it('uses the visibility of the public alias reached through a view provider', () => {
    @Injectable()
    abstract class Gateway extends PageLogger {}

    @Component({
      standalone: true,
      selector: 'gateway-host',
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class GatewayHost {}

    @Component({
      standalone: true,
      selector: 'gateway-page',
      template: '',
      providers: [{ provide: Gateway, useExisting: LoggerPort }],
      viewProviders: [{ provide: PageLogger, useExisting: Gateway }],
    })
    class GatewayPage {}

    const host = TestBed.createComponent(GatewayHost);
    const options = {
      environmentInjector: TestBed.inject(EnvironmentInjector),
      elementInjector: host.debugElement.injector,
    };
    const real = createComponent(GatewayPage, options);
    const mock = createComponent(MockComponent(GatewayPage), options);
    try {
      expect(real.injector.get(PageLogger) instanceof Logger).toBe(
        true,
      );
      expect(
        real.injector.get(PageLogger) instanceof ApplicationLogger,
      ).toBe(false);
      expect('flush' in mock.injector.get(Gateway)).toBe(false);
      expect('flush' in mock.injector.get(PageLogger)).toBe(false);
      mock.injector.get(PageLogger).log('message');
      expect(mock.injector.get(PageLogger).log).toHaveBeenCalledWith(
        'message',
      );
    } finally {
      mock.destroy();
      real.destroy();
    }
  });

  it('keeps the public alias visibility through an intermediate element injector', () => {
    @Injectable()
    abstract class Gateway extends PageLogger {}

    @Injectable()
    abstract class Transport extends LoggerPort {}

    @Component({
      standalone: true,
      selector: 'transport-gateway-host',
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class GatewayHost {}

    @Component({
      standalone: true,
      selector: 'transport-gateway-page',
      template: '',
      providers: [{ provide: Gateway, useExisting: Transport }],
      viewProviders: [{ provide: PageLogger, useExisting: Gateway }],
    })
    class GatewayPage {}

    const host = TestBed.createComponent(GatewayHost);
    const options = {
      environmentInjector: TestBed.inject(EnvironmentInjector),
      elementInjector: Injector.create({
        parent: host.debugElement.injector,
        providers: [{ provide: Transport, useExisting: LoggerPort }],
      }),
    };
    const real = createComponent(GatewayPage, options);
    const mock = createComponent(MockComponent(GatewayPage), options);
    try {
      expect(real.injector.get(PageLogger) instanceof Logger).toBe(
        true,
      );
      expect(
        real.injector.get(PageLogger) instanceof ApplicationLogger,
      ).toBe(false);
      expect('flush' in mock.injector.get(Gateway)).toBe(false);
      expect('flush' in mock.injector.get(PageLogger)).toBe(false);
      mock.injector.get(PageLogger).log('message');
      expect(mock.injector.get(PageLogger).log).toHaveBeenCalledWith(
        'message',
      );
    } finally {
      mock.destroy();
      real.destroy();
    }
  });

  it('resolves an element alias from its own environment', () => {
    @Injectable()
    abstract class Transport extends LoggerPort {}

    @Component({
      standalone: true,
      selector: 'transport-host',
      template: '',
      providers: [{ provide: LoggerPort, useExisting: Transport }],
    })
    class TransportHost {}

    TestBed.configureTestingModule({
      providers: [{ provide: Transport, useClass: Logger }],
    });
    const host = TestBed.createComponent(TransportHost);
    const environmentInjector = createEnvironmentInjector(
      [{ provide: Transport, useClass: ApplicationLogger }],
      TestBed.inject(EnvironmentInjector),
    );
    const options = {
      environmentInjector,
      elementInjector: host.debugElement.injector,
    };
    const real = createComponent(PageComponent, options);
    const mock = createComponent(
      MockComponent(PageComponent),
      options,
    );
    try {
      expect(real.injector.get(PageLogger)).toBe(
        TestBed.inject(Transport),
      );
      expect(
        mock.injector.get(Transport) instanceof ApplicationLogger,
      ).toBe(true);
      expect('flush' in mock.injector.get(PageLogger)).toBe(false);
      mock.injector.get(PageLogger).log('message');
      expect(mock.injector.get(PageLogger).log).toHaveBeenCalledWith(
        'message',
      );
    } finally {
      mock.destroy();
      real.destroy();
      environmentInjector.destroy();
    }
  });

  it('uses the environment of the outlet injector before the template declaration parent', () => {
    @Component({
      selector: 'log-section',
      standalone: true,
      template: '<ng-content></ng-content>',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class LogSection {}

    @Component({
      standalone: true,
      selector: 'outlet-host',
      template: '',
    })
    class OutletHost {}

    TestBed.configureTestingModule({
      imports: [
        CommonModule,
        LogSection,
        MockComponent(PageComponent),
      ],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const render = MockRenderFactory(
      `
        <log-section>
          <ng-template #body><log-page></log-page></ng-template>
          <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
        </log-section>
      `,
      ['outlet'],
    );
    render.configureTestBed();
    const outlet =
      TestBed.createComponent(OutletHost).debugElement.injector;
    const page = ngMocks.find(render({ outlet }), PageComponent);
    expect(
      page.injector.get(LoggerPort) instanceof ApplicationLogger,
    ).toBe(true);
    expect('flush' in page.injector.get(PageLogger)).toBe(true);
  });

  it('falls back to the component environment after an element injector miss', () => {
    const root = TestBed.inject(EnvironmentInjector);
    const environmentInjector = createEnvironmentInjector(
      [{ provide: LoggerPort, useClass: Logger }],
      root,
    );
    const elementInjector = Injector.create({
      parent: root,
      providers: [],
    });
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector,
    });
    try {
      expect(page.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      const alias = page.injector.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
    } finally {
      page.destroy();
      environmentInjector.destroy();
    }
  });

  it('matches the view provider visibility of a dynamic component alias', () => {
    @Component({
      standalone: true,
      template: '',
      selector: 'private-log-host',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    })
    class HostWithPrivateLogger {}

    @Component({
      standalone: true,
      template: '',
      selector: 'private-log-page',
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
      ],
    })
    class PrivatePage {}

    const host = TestBed.createComponent(HostWithPrivateLogger);
    const options = {
      environmentInjector: TestBed.inject(EnvironmentInjector),
      elementInjector: host.debugElement.injector,
    };
    const real = createComponent(PrivatePage, options);
    const mock = createComponent(MockComponent(PrivatePage), options);
    const regular = createComponent(
      MockComponent(PageComponent),
      options,
    );
    try {
      expect(
        real.injector.get(PageLogger) instanceof ApplicationLogger,
      ).toBe(true);
      expect('flush' in mock.injector.get(PageLogger)).toBe(true);
      expect('flush' in regular.injector.get(PageLogger)).toBe(false);
    } finally {
      regular.destroy();
      mock.destroy();
      real.destroy();
    }
  });

  it('uses the element injector before the environment without constructing the target', () => {
    let calls = 0;
    @Injectable()
    class PageImplementation extends Logger {
      public constructor() {
        super();
        calls += 1;
      }
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const elementInjector = Injector.create({
      parent: environmentInjector,
      providers: [
        {
          provide: LoggerPort,
          useClass: PageImplementation,
          deps: [],
        },
      ],
    });
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector,
    });
    try {
      const alias = page.injector.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect('flush' in alias).toBe(false);
      expect(calls).toBe(0);
      expect(
        page.injector.get(LoggerPort) instanceof PageImplementation,
      ).toBe(true);
      expect(calls).toBe(1);
      expect(
        environmentInjector.get(LoggerPort) instanceof
          ApplicationLogger,
      ).toBe(true);
    } finally {
      page.destroy();
    }
  });

  it('uses a separate element injector without a parent', () => {
    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const elementInjector = Injector.create({
      providers: [
        { provide: LoggerPort, useClass: Logger, deps: [] },
      ],
    });
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector,
      elementInjector,
    });
    try {
      const alias = page.injector.get(PageLogger);
      expect(page.injector.get(LoggerPort) instanceof Logger).toBe(
        true,
      );
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
    } finally {
      page.destroy();
    }
  });

  it('uses the injector of an existing component as the dynamic parent', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class HostComponent {}

    const host = TestBed.createComponent(HostComponent);
    const page = createComponent(MockComponent(PageComponent), {
      environmentInjector: TestBed.inject(EnvironmentInjector),
      elementInjector: host.debugElement.injector,
    });
    try {
      const alias = page.injector.get(PageLogger);
      alias.log('test');
      expect(alias.log).toHaveBeenCalledWith('test');
      expect(page.injector.get(LoggerPort)).toBe(
        host.debugElement.injector.get(LoggerPort),
      );
    } finally {
      page.destroy();
    }
  });

  it('resolves an alias through the injector passed to a template outlet', () => {
    TestBed.configureTestingModule({
      imports: [CommonModule, MockComponent(PageComponent)],
    });
    const render = MockRenderFactory(
      `
        <ng-template #body><log-page></log-page></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      ['outlet'],
    );
    render.configureTestBed();
    const outlet = Injector.create({
      parent: TestBed.inject(EnvironmentInjector),
      providers: [
        { provide: LoggerPort, useClass: Logger, deps: [] },
      ],
    });
    const fixture = render({ outlet });
    const page = ngMocks.find(fixture, PageComponent);
    const alias = ngMocks.get(page, PageLogger);
    expect(page.injector.get(LoggerPort)).toBe(
      outlet.get(LoggerPort),
    );
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
  });
});
