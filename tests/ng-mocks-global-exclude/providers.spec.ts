import {
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

@NgModule({ providers: [TargetService] })
class TargetModule {}

const TOKEN = new InjectionToken<string>('token');

@Directive({
  selector: '[wrapperOnly]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class WrapperOnlyDirective {
  public readonly label = 'supplied';
}

// View Engine copies plain objects when it compiles value providers.
const supplied = new WrapperOnlyDirective();
const withDeclaration = {
  ngModule: TargetModule,
  providers: [{ provide: WrapperOnlyDirective, useValue: supplied }],
};
const wrapped = {
  ngModule: TargetModule,
  providers: [{ provide: TOKEN, useValue: 'supplied' }],
};

describe('ng-mocks-global-exclude:providers', () => {
  afterEach(() => {
    ngMocks.globalWipe(TargetService);
    ngMocks.globalWipe(TOKEN);
    ngMocks.globalWipe(WrapperOnlyDirective);
  });

  it('excludes a service in a direct module mock', () => {
    ngMocks.globalExclude(TargetService);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(() => ngMocks.get(TargetService)).toThrow();
  });

  it('updates a cached module and reuses the exclusion until wiped', () => {
    const initial = MockModule(TargetModule);
    TestBed.configureTestingModule({ imports: [initial] });
    expect(ngMocks.get(TargetService).read()).toBeUndefined();

    TestBed.resetTestingModule();
    ngMocks.globalExclude(TargetService);
    const excluded = MockModule(TargetModule);
    expect(excluded).not.toBe(initial);
    expect(MockModule(TargetModule)).toBe(excluded);
    TestBed.configureTestingModule({ imports: [excluded] });
    expect(() => ngMocks.get(TargetService)).toThrow();

    TestBed.resetTestingModule();
    ngMocks.globalWipe(TargetService);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('lets the root service through when a cached self alias is excluded', () => {
    let reads = 0;
    @Directive({
      selector: '[localServiceAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: TargetService,
          useExisting: forwardRef(() => {
            reads += 1;
            return AliasDirective;
          }),
        },
      ],
    })
    class AliasDirective {}
    @NgModule({
      declarations: [AliasDirective],
      exports: [AliasDirective],
    })
    class AliasModule {}

    const initial = MockModule(AliasModule);
    expect(reads).toBe(1);
    ngMocks.globalExclude(TargetService);
    const excluded = MockModule(AliasModule);
    expect(excluded).not.toBe(initial);
    expect(MockModule(AliasModule)).toBe(excluded);
    expect(reads).toBe(1);

    // Without the local alias Angular can resolve the service from TestBed.
    const service = new TargetService();
    TestBed.configureTestingModule({
      imports: [excluded],
      providers: [{ provide: TargetService, useValue: service }],
    });
    const fixture = MockRender('<div localServiceAlias></div>');
    const node = ngMocks.find(fixture, 'div');
    expect(node.injector.get(TargetService)).toBe(service);

    TestBed.resetTestingModule();
    ngMocks.globalWipe(TargetService);
    TestBed.configureTestingModule({
      imports: [MockModule(AliasModule)],
    });
    const restored = MockRender('<div localServiceAlias></div>');
    const local = ngMocks.find(restored, 'div');
    expect(ngMocks.get(local, AliasDirective)).toBe(
      local.injector.get(TargetService),
    );
  });

  it('honors an explicit keep of the excluded service', async () => {
    ngMocks.globalExclude(TargetService);
    await MockBuilder(null, TargetModule).keep(TargetService);

    expect(ngMocks.get(TargetService).read()).toBe('real');
  });

  it('excludes a provider from a kept ModuleWithProviders', async () => {
    ngMocks.globalExclude(TOKEN);
    await MockBuilder(wrapped);

    expect(() => ngMocks.get(TOKEN)).toThrow();
    expect(ngMocks.get(TargetService).read()).toBe('real');
  });

  it('does not read a globally excluded wrapper value until it is kept locally', async () => {
    let reads = 0;
    const recipe = {
      provide: TOKEN,
      get useValue(): string {
        reads += 1;
        return 'supplied';
      },
    };
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [recipe],
    });
    ngMocks.globalExclude(TOKEN);
    builder.build();
    builder.build();
    expect(reads).toBe(0);

    await builder.keep(TOKEN);
    expect(ngMocks.get(TOKEN)).toBe('supplied');
  });

  it('excludes the token supplied to a direct module mock', () => {
    ngMocks.globalExclude(TOKEN);
    TestBed.configureTestingModule({
      imports: [MockModule(wrapped)],
    });

    expect(() => ngMocks.get(TOKEN)).toThrow();
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('excludes a declaration used only in a cached wrapper recipe', async () => {
    const builder = MockBuilder(withDeclaration);
    builder.build();
    ngMocks.globalExclude(WrapperOnlyDirective);
    await builder;
    expect(() => ngMocks.get(WrapperOnlyDirective)).toThrow();
  });

  it('excludes a declaration on the first wrapper build', async () => {
    ngMocks.globalExclude(WrapperOnlyDirective);
    await MockBuilder(withDeclaration);
    expect(() => ngMocks.get(WrapperOnlyDirective)).toThrow();
  });

  it('restores a wrapper-only declaration provider after a wipe', async () => {
    const builder = MockBuilder(withDeclaration);
    ngMocks.globalExclude(WrapperOnlyDirective);
    builder.build();
    ngMocks.globalWipe(WrapperOnlyDirective);
    await builder;
    expect(ngMocks.get(WrapperOnlyDirective)).toBe(supplied);
  });

  it('applies a new exclusion to a reused builder', async () => {
    const builder = MockBuilder(wrapped);
    builder.build();
    ngMocks.globalExclude(TOKEN);
    await builder;

    expect(() => ngMocks.get(TOKEN)).toThrow();
  });
});
