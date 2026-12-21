import {
  VERSION,
  Component,
  Inject,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
  Optional,
  SkipSelf,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

import {
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

// Thanks A5.
const TOKEN = new (InjectionToken as any)('TOKEN', {
  factory: () => 'token',
});

@Injectable()
class ModuleService {
  public readonly name = 'module';
}

// @TODO remove with A5 support
const injectableTargetServiceArgs = [
  {
    providedIn: 'root',
  } as never,
];

@Injectable(...injectableTargetServiceArgs)
class TargetService {
  public readonly name = 'service';
}

// @TODO remove with A5 support
const injectableFakeServiceArgs = [
  {
    providedIn: 'root',
  } as never,
];

@Injectable(...injectableFakeServiceArgs)
class FakeService {
  public readonly name = 'fake';
}

const injectableProvidedServiceArgs = [
  {
    providedIn: 'any',
  } as never,
];

@Injectable(...injectableProvidedServiceArgs)
class ProvidedService {
  public readonly name = 'provided';
}

@Component({
  selector: 'target-root-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    "service:{{ service.name }}" "fake:{{ fake.name }}" "injected:{{
      injected.name
    }}" "provided:{{ provided.name }}" "token:{{ token }}"
  `,
})
class TargetComponent {
  public readonly injected: TargetService;

  public constructor(
    @Inject(FakeService) public readonly fake: TargetService,
    @Optional()
    @Inject(TOKEN)
    @SkipSelf()
    public readonly token: string,
    @Optional() @SkipSelf() public readonly service: TargetService,
    @Inject(TOKEN)
    @Optional()
    @SkipSelf()
    public readonly token2: string,
    public readonly provided: ProvidedService,
    injector: Injector,
  ) {
    this.injected = injector.get(TargetService);
  }
}

@Component({
  selector: 'module',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ moduleService.name }}',
})
class ModuleComponent {
  public constructor(public readonly moduleService: ModuleService) {}
}

@NgModule({
  declarations: [TargetComponent, ModuleComponent],
  exports: [TargetComponent],
  imports: [BrowserModule, BrowserAnimationsModule],
  providers: [ProvidedService],
})
class TargetModule {}

/**
 * Root providers can be outside the imported module graph.
 * Check local and global policies, including a change after the first TestBed injection.
 */
describe('root-providers', () => {
  if (Number.parseInt(VERSION.major, 10) <= 5) {
    it('a5', () => {
      // TODO pending('Need Angular > 5');
      expect(true).toBeTruthy();
    });

    return;
  }

  describe('real', () => {
    beforeEach(() =>
      TestBed.configureTestingModule({
        imports: [TargetModule],
      }).compileComponents(),
    );

    it('finds tokens', () => {
      const fixture = TestBed.createComponent(TargetComponent);
      fixture.detectChanges();
      expect(fixture.nativeElement.innerHTML).toContain(
        '"service:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"fake:fake"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:provided"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"token:token"',
      );
    });

    it('fails', () => {
      try {
        TestBed.createComponent(ModuleComponent);
        fail('an error expected');
      } catch (error) {
        expect((error as Error).message).toMatch(
          new RegExp(
            `No provider( found)? for \`?${ModuleService.name}\`?`,
          ),
        );
      }
    });
  });

  describe('mock', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    beforeEach(() =>
      MockBuilder(TargetComponent, TargetModule).keep(
        ModuleComponent,
      ),
    );

    it('uses mock providers', () => {
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"service:"');
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });

    it('fails', () => {
      try {
        MockRender(ModuleComponent);
        fail('an error expected');
      } catch (error) {
        expect((error as Error).message).toMatch(
          new RegExp(
            `No provider( found)? for \`?${ModuleService.name}\`?`,
          ),
        );
      }
    });
  });

  describe('mock as dependency', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    beforeEach(() =>
      MockBuilder(TargetComponent, TargetModule).mock(
        TargetService,
        TargetService,
        {
          dependency: false,
        },
      ),
    );

    it('uses mock providers', () => {
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"service:"');
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });

    it('shares the root mock across constructor and injector lookups', () => {
      const target =
        MockRender(TargetComponent).point.componentInstance;
      const service = ngMocks.get(TargetService);
      expect(target.service).toBe(service);
      expect(target.injected).toBe(service);
    });
  });

  describe('exclude from mocking', () => {
    beforeEach(() =>
      MockBuilder(TargetComponent, TargetModule).exclude(
        TargetService,
      ),
    );

    it('uses the real root service while mocking the other providers', () => {
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain(
        '"service:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });
  });

  describe('keep via component module, but mocks root providers', () => {
    beforeEach(() =>
      MockBuilder(TargetModule).mock(NG_MOCKS_ROOT_PROVIDERS),
    );

    it('uses mock providers', () => {
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"service:"');
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:provided"',
      ); // It is in the module.
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });
  });

  describe('global root-provider policy', () => {
    afterEach(() => {
      ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);
      ngMocks.globalWipe(FakeService);
      ngMocks.globalWipe(TOKEN);
    });

    it('keeps the explicit root service over a global service mock in strict mode', async () => {
      ngMocks.globalMock(FakeService);
      await MockBuilder(TargetComponent, TargetModule).keep(
        FakeService,
      );
      const injected: { name: string } =
        MockRender(TargetComponent).point.componentInstance.fake;
      expect(ngMocks.get(FakeService).name).toBe('fake');
      expect(injected).toBe(ngMocks.get(FakeService));
    });

    it('uses the root fallback when the builder excludes a globally mocked service', async () => {
      ngMocks.globalMock(FakeService);
      await MockBuilder(TargetComponent, TargetModule).exclude(
        FakeService,
      );
      const injected: { name: string } =
        MockRender(TargetComponent).point.componentInstance.fake;
      expect(injected.name).toBe('fake');
      expect(injected).toBe(ngMocks.get(FakeService));
    });

    it('keeps a root token over a global token mock in strict mode', async () => {
      ngMocks.globalMock(TOKEN);
      await MockBuilder(TargetComponent, TargetModule).keep(TOKEN);
      const target =
        MockRender(TargetComponent).point.componentInstance;
      expect(target.token).toBe('token');
      expect(target.token2).toBe(target.token);
    });

    it('applies a global root policy even if the marker has a provider value', async () => {
      const builder = MockBuilder(
        TargetComponent,
        TargetModule,
      ).provide({ provide: NG_MOCKS_ROOT_PROVIDERS, useValue: true });
      builder.build();
      ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
      await builder;
      expect(
        MockRender(TargetComponent).point.componentInstance.fake.name,
      ).toBe('fake');
    });

    describe('reused TestBed', () => {
      ngMocks.faster();
      ngMocks.ignoreOnConsole('warn');

      it('applies a new global mock to a root service outside the module graph', async () => {
        const builder = MockBuilder();
        await builder;
        const original = ngMocks.get(FakeService);
        expect(ngMocks.get(FakeService).name).toBe('fake');
        TestBed.resetTestingModule();

        await builder;
        expect(ngMocks.get(FakeService)).toBe(original);
        expect(console.warn).not.toHaveBeenCalled();
        TestBed.resetTestingModule();

        ngMocks.globalMock(FakeService);
        await builder;
        expect(ngMocks.get(FakeService).name).toBeUndefined();
        expect(console.warn).toHaveBeenCalledTimes(1);
        expect(console.warn).toHaveBeenCalledWith(
          'ngMocks.faster has zero effect due to changes in testing module between runs',
        );
      });
    });

    it('rebuilds when a global keep changes a concrete constructor dependency', async () => {
      MockBuilder(TargetComponent, TargetModule).build();
      ngMocks.globalKeep(FakeService);
      await MockBuilder(TargetComponent, TargetModule);

      const fixture = MockRender(TargetComponent);
      const injected: { name: string } =
        fixture.point.componentInstance.fake;
      expect(injected).toBe(ngMocks.get(FakeService));
      expect(injected.name).toBe('fake');
    });

    it('keeps constructor dependencies of a declaration in a mocked module', async () => {
      ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
      await MockBuilder(TargetComponent, TargetModule).mock(
        TargetService,
      );

      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain(
        '"fake:fake"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"service:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"token:token"',
      );
    });

    it('mocks root dependencies of a kept module and honors a kept service', async () => {
      // The next builder has the same local setup and a different global policy.
      ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
      MockBuilder(TargetModule).keep(TargetService).build();
      ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
      await MockBuilder(TargetModule).keep(TargetService);

      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"service:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });

    it('uses the builder mock over the global keep', async () => {
      ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
      await MockBuilder(TargetModule).mock(NG_MOCKS_ROOT_PROVIDERS);

      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });

    it('uses the builder keep over the global mock', async () => {
      ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
      await MockBuilder(TargetComponent, TargetModule).keep(
        NG_MOCKS_ROOT_PROVIDERS,
      );

      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain(
        '"fake:fake"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"token:token"',
      );
    });

    it('uses the current policy when a builder is reused after a global wipe', async () => {
      const builder = MockBuilder(TargetComponent, TargetModule);
      ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
      builder.build();
      ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);

      await builder;
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain('"token:"');
    });
  });

  describe('keep via component module, and keeps root providers', () => {
    beforeEach(() =>
      MockBuilder(TargetModule)
        .mock(NG_MOCKS_ROOT_PROVIDERS)
        .keep(TargetService)
        .keep(TOKEN),
    );

    it('uses mock providers', () => {
      const fixture = MockRender(TargetComponent);
      expect(fixture.nativeElement.innerHTML).toContain(
        '"service:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain('"fake:"');
      expect(fixture.nativeElement.innerHTML).toContain(
        '"injected:service"',
      );
      expect(fixture.nativeElement.innerHTML).toContain(
        '"provided:provided"',
      ); // It is in the module.
      expect(fixture.nativeElement.innerHTML).toContain(
        '"token:token"',
      );
    });
  });
});
