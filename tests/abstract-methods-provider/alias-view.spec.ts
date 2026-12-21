import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  forwardRef,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

@Injectable()
abstract class Transport extends LoggerPort {}

@Injectable()
class Logger implements LoggerPort {
  public log(message: string) {
    return message;
  }

  public flush() {}
}

@Injectable()
class PrivateLogger implements LoggerPort {
  public log(message: string) {
    return message;
  }

  public clear() {}
}

/**
 * Looking up all alias targets from the requesting view could expose a private provider.
 * Check which providers each alias can see on the same element, in parent views and in a module.
 * TestBed overrides must take effect without reading registered getters or forward references again.
 */
describe('abstract-methods-provider:view aliases', () => {
  it('uses the intermediate alias resolved at the host node', () => {
    let current: typeof Logger | typeof PrivateLogger = Logger;
    let reads = 0;
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class RealPortComponent {}

    const mock = MockComponent(RealPortComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overrideComponent(mock, {
      add: {
        providers: [
          Logger,
          PrivateLogger,
          {
            provide: LoggerPort,
            useExisting: forwardRef(() => {
              reads += 1;
              return current;
            }),
          },
        ],
      },
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const port = fixture.point.injector.get(LoggerPort);
    expect(port instanceof Logger).toBe(true);
    const registered = reads;
    current = PrivateLogger;
    const alias = ngMocks.get(fixture.point, PageLogger);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(reads).toBe(registered);
  });

  it('lets a bare component provider hide the module implementation', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public clear() {}
    }

    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: Logger }],
    })
    class BareProviderComponent {}

    const mock = MockComponent(BareProviderComponent);
    TestBed.configureTestingModule({
      declarations: [mock],
      providers: [{ provide: Logger, useClass: ApplicationLogger }],
    });
    TestBed.overrideComponent(mock, { add: { providers: [Logger] } });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(ngMocks.get(fixture.point, Logger) instanceof Logger).toBe(
      true,
    );
    expect(ngMocks.get(Logger) instanceof ApplicationLogger).toBe(
      true,
    );
  });

  it('uses the last public implementation added to the mock by TestBed', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: PrivateLogger },
      ],
    })
    class OverrideComponent {}

    const mock = MockComponent(OverrideComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overrideComponent(mock, {
      add: { providers: [{ provide: LoggerPort, useClass: Logger }] },
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect(
      ngMocks.get(fixture.point, LoggerPort) instanceof Logger,
    ).toBe(true);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
  });

  it('uses the public implementation replaced below a private alias', () => {
    @Component({
      selector: 'kept-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
      ],
    })
    class PrivateOverrideComponent {}

    TestBed.configureTestingModule(
      MockBuilder(PrivateOverrideComponent, [])
        .mock(PageLogger)
        .build(),
    );
    TestBed.overrideComponent(PrivateOverrideComponent, {
      set: {
        providers: [{ provide: LoggerPort, useClass: PrivateLogger }],
      },
    });
    const fixture = MockRender(PrivateOverrideComponent);
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect(
      ngMocks.get(fixture.point, LoggerPort) instanceof PrivateLogger,
    ).toBe(true);
    expect('clear' in alias).toBe(true);
    expect('flush' in alias).toBe(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(
      MockBuilder(PrivateOverrideComponent, [])
        .mock(PageLogger)
        .build(),
    );
    const restored = MockRender(PrivateOverrideComponent);
    const original = ngMocks.get(restored.point, PageLogger);
    expect('flush' in original).toBe(true);
    expect('clear' in original).toBe(false);
  });

  it('uses the implementation added to private providers by TestBed', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
      ],
    })
    class ViewOverrideComponent {}

    const mock = MockComponent(ViewOverrideComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    TestBed.overrideComponent(mock, {
      add: {
        viewProviders: [
          { provide: LoggerPort, useClass: PrivateLogger },
        ],
      },
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect(
      ngMocks.get(fixture.point, LoggerPort) instanceof PrivateLogger,
    ).toBe(true);
    expect('clear' in alias).toBe(true);
    expect('flush' in alias).toBe(false);
  });

  it('uses the parent provider key that Angular read from a getter', () => {
    let reads = 0;
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildComponent {}

    @Component({
      ['standalone' as never]: false,
      template: '<target-logger></target-logger>',
      providers: [
        {
          get provide() {
            reads += 1;
            return LoggerPort;
          },
          useClass: Logger,
        },
      ],
    })
    class GetterParentComponent {}

    TestBed.configureTestingModule({
      declarations: [
        GetterParentComponent,
        MockComponent(ChildComponent),
      ],
      providers: [{ provide: LoggerPort, useClass: PrivateLogger }],
    });
    MockRender(GetterParentComponent);
    const child = ngMocks.find(ChildComponent);
    const registered = reads;
    const alias = ngMocks.get(child, PageLogger);

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(reads).toBe(registered);
    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
  });

  it('does not resolve a forwarded parent key a second time for the alias', () => {
    let reads = 0;
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ForwardedChildComponent {}

    @Component({
      ['standalone' as never]: false,
      template: '<target-logger></target-logger>',
      providers: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return LoggerPort;
          }),
          useClass: Logger,
        },
      ],
    })
    class ForwardedParentComponent {}

    TestBed.configureTestingModule({
      declarations: [
        ForwardedParentComponent,
        MockComponent(ForwardedChildComponent),
      ],
      providers: [{ provide: LoggerPort, useClass: PrivateLogger }],
    });
    MockRender(ForwardedParentComponent);
    const child = ngMocks.find(ForwardedChildComponent);
    const registered = reads;
    const alias = ngMocks.get(child, PageLogger);

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(reads).toBe(registered);
    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
  });

  it('uses the forwarded class registered on the parent', () => {
    let reads = 0;
    let selected: typeof Logger | typeof PrivateLogger = Logger;
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildComponent {}

    @Component({
      ['standalone' as never]: false,
      template: '<target-logger></target-logger>',
      providers: [
        {
          provide: LoggerPort,
          // eslint-disable-next-line prefer-arrow/prefer-arrow-functions -- Early Ivy reads this function's prototype to check destroy hooks.
          useClass: forwardRef(function resolveLogger() {
            reads += 1;
            return selected;
          }),
        },
      ],
    })
    class ParentComponent {}

    TestBed.configureTestingModule({
      declarations: [ParentComponent, MockComponent(ChildComponent)],
    });
    MockRender(ParentComponent);
    const child = ngMocks.find(ChildComponent);
    const registered = reads;
    selected = PrivateLogger;
    const alias = ngMocks.get(child, PageLogger);

    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(reads).toBe(registered);
  });

  it('uses the class returned by the parent view provider getter at registration', () => {
    let reads = 0;
    let selected: typeof Logger | typeof PrivateLogger = Logger;
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildComponent {}

    @Component({
      ['standalone' as never]: false,
      template: '<target-logger></target-logger>',
      viewProviders: [
        {
          provide: LoggerPort,
          get useClass() {
            reads += 1;
            return selected;
          },
        },
      ],
    })
    class ParentComponent {}

    TestBed.configureTestingModule({
      declarations: [ParentComponent, MockComponent(ChildComponent)],
    });
    MockRender(ParentComponent);
    const child = ngMocks.find(ChildComponent);
    const registered = reads;
    selected = PrivateLogger;
    const alias = ngMocks.get(child, PageLogger);

    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(reads).toBe(registered);
  });

  it('finds a provider on an ancestor outside an embedded view', () => {
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class AncestorDirective {}

    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class EmbeddedComponent {}

    TestBed.configureTestingModule({
      declarations: [
        AncestorDirective,
        MockComponent(EmbeddedComponent),
      ],
      imports: [CommonModule],
    });
    MockRender(
      '<section logPort><target-logger *ngIf="show"></target-logger></section>',
      { show: true },
    );
    const child = ngMocks.find(EmbeddedComponent);
    const alias = ngMocks.get(child, PageLogger);

    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
    expect('flush' in alias).toBe(true);
  });

  it('finds a parent view provider after following a local alias', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useExisting: Transport },
      ],
    })
    class NestedAliasesComponent {}

    @Component({
      selector: 'view-logger',
      ['standalone' as never]: false,
      template: '<section><target-logger></target-logger></section>',
      viewProviders: [{ provide: Transport, useClass: Logger }],
    })
    class ViewComponent {}

    TestBed.configureTestingModule({
      declarations: [
        ViewComponent,
        MockComponent(NestedAliasesComponent),
      ],
      providers: [{ provide: Transport, useClass: PrivateLogger }],
    });
    MockRender(ViewComponent);
    const child = ngMocks.find(NestedAliasesComponent);
    const alias = ngMocks.get(child, PageLogger);

    expect(child.injector.get(Transport) instanceof Logger).toBe(
      true,
    );
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect('flush' in ngMocks.get(child, LoggerPort)).toBe(true);
  });

  it('uses the implementation supplied by a directive on the same element', () => {
    @Directive({
      selector: '[logPort]',
      ['standalone' as never]: false,
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class PortDirective {}

    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ConsumerComponent {}

    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(ConsumerComponent)],
      providers: [{ provide: LoggerPort, useClass: PrivateLogger }],
    });
    const fixture = MockRender(
      '<target-logger logPort></target-logger>',
    );
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect(
      ngMocks.get(fixture.point, LoggerPort) instanceof Logger,
    ).toBe(true);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
  });

  it('continues a module alias chain in the module injector', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: Transport, useClass: PrivateLogger },
      ],
    })
    class LocalTransportComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(LocalTransportComponent)],
      providers: [
        { provide: LoggerPort, useExisting: Transport },
        { provide: Transport, useClass: Logger },
      ],
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect('clear' in ngMocks.get(fixture.point, Transport)).toBe(
      true,
    );
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
  });

  it('resolves a public alias in its own scope when used by a view provider', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: LoggerPort, useExisting: Transport },
        { provide: Transport, useClass: Logger },
      ],
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: Transport, useClass: PrivateLogger },
      ],
    })
    class PrivateTransportComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(PrivateTransportComponent)],
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);
    alias.log('test');

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(
      ngMocks.get(fixture.point, LoggerPort).log,
    ).not.toHaveBeenCalled();
  });

  it('finds an implementation on the parent before the module provider', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class ChildComponent {}

    @Component({
      selector: 'parent-logger',
      ['standalone' as never]: false,
      template: '<target-logger></target-logger>',
      providers: [{ provide: LoggerPort, useClass: Logger }],
    })
    class ParentComponent {}

    TestBed.configureTestingModule({
      declarations: [ParentComponent, MockComponent(ChildComponent)],
      providers: [{ provide: LoggerPort, useClass: PrivateLogger }],
    });
    MockRender(ParentComponent);
    const child = ngMocks.find(ChildComponent);
    const alias = ngMocks.get(child, PageLogger);

    expect(child.injector.get(LoggerPort) instanceof Logger).toBe(
      true,
    );
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(ngMocks.get(LoggerPort) instanceof PrivateLogger).toBe(
      true,
    );
  });

  it('keeps the public alias independent of a private provider for the same token', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: Logger },
      ],
      viewProviders: [
        { provide: LoggerPort, useClass: PrivateLogger },
      ],
    })
    class TargetComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
  });

  it('uses the public implementation when only the alias is private', () => {
    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: LoggerPort, useClass: Logger }],
      viewProviders: [
        { provide: PageLogger, useExisting: LoggerPort },
      ],
    })
    class PrivateAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(PrivateAliasComponent)],
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);

    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(
      ngMocks.get(fixture.point, LoggerPort).log,
    ).not.toHaveBeenCalled();
  });

  it('uses the TestBed implementation when the component provides only the alias', () => {
    let constructions = 0;
    @Injectable()
    class ApplicationLogger extends Logger {
      public constructor() {
        super();
        constructions += 1;
      }
    }

    @Component({
      selector: 'target-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: PageLogger, useExisting: LoggerPort }],
    })
    class LocalAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [MockComponent(LocalAliasComponent)],
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const fixture = MockRender('<target-logger></target-logger>');
    const alias = ngMocks.get(fixture.point, PageLogger);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
    expect(constructions).toBe(1);
  });

  it('keeps the public alias separate from view providers on a kept component', async () => {
    @Component({
      selector: 'kept-logger',
      ['standalone' as never]: false,
      template: '',
      providers: [
        { provide: PageLogger, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: Logger },
      ],
      viewProviders: [
        { provide: LoggerPort, useClass: PrivateLogger },
      ],
    })
    class KeptComponent {}

    await MockBuilder(KeptComponent, []).mock(PageLogger);
    const fixture = MockRender(KeptComponent);
    const alias = ngMocks.get(fixture.point, PageLogger);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
  });
});
