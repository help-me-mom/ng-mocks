import { CommonModule } from '@angular/common';
import {
  Component,
  EnvironmentInjector,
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
class PageComponent {
  public pageComponentTemplateOutlet() {}
}

/**
 * Mocked aliases could miss the injector passed to a template outlet.
 * Check nested outlets and fallback to view providers when the outlet has no matching provider.
 */
describe('abstract-methods-provider:template outlet', () => {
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
