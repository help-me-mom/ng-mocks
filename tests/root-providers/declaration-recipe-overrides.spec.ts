import {
  Directive,
  forwardRef,
  inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    constructions += 1;
  }
}

@Injectable()
class Client {
  public constructor(public readonly root: RootService) {}
}

const CLIENT = new InjectionToken<Client>('client');

describe('root-providers:recipe overrides', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('mocks a root injected inside a factory with an unset alias', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: CLIENT,
        useExisting: undefined,
        useFactory: () => new Client(inject(RootService)),
      });

    const client = TestBed.inject(CLIENT);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('uses the factory instead of the alias it replaces', async () => {
    const alias = { provide: CLIENT, useExisting: Client };
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        ...alias,
        useFactory: () => new Client(inject(RootService)),
      });

    const client = TestBed.inject(CLIENT);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('ignores the constructor of a class replaced with a value', async () => {
    const provider = { provide: CLIENT, useClass: Client };
    const supplied = new Client(new RootService());
    await MockBuilder().provide({ ...provider, useValue: supplied });

    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('ignores explicit dependencies of a factory replaced with a value', async () => {
    const provider = {
      provide: CLIENT,
      useFactory: (root: RootService) => new Client(root),
      deps: [RootService],
    };
    const supplied = new Client(new RootService());
    await MockBuilder().provide({ ...provider, useValue: supplied });

    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('ignores a constructor when a factory supplies the service', async () => {
    const provider = { provide: CLIENT, useClass: Client };
    const supplied = new Client(new RootService());
    await MockBuilder().provide({
      ...provider,
      useFactory: () => supplied,
    });

    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('ignores a constructor when the provider aliases another service', async () => {
    const provider = { provide: CLIENT, useClass: Client };
    const supplied = new Client(new RootService());
    await MockBuilder()
      .provide({ provide: Client, useValue: supplied })
      .provide({ ...provider, useExisting: Client });

    expect(TestBed.inject(CLIENT)).toBe(TestBed.inject(Client));
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('updates constructor dependencies when a cached provider gains a factory', async () => {
    const provider = { provide: CLIENT, useClass: Client };
    const supplied = new Client(new RootService());
    const builder = MockBuilder().provide(provider);
    await builder;
    expect(isMockOf(TestBed.inject(CLIENT).root, RootService)).toBe(
      true,
    );
    TestBed.resetTestingModule();

    Object.assign(provider, { useFactory: () => supplied });
    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('updates constructor dependencies when an alias becomes active', async () => {
    const provider = {
      provide: CLIENT,
      useClass: Client,
      useExisting: undefined,
    };
    const supplied = new Client(new RootService());
    const builder = MockBuilder()
      .provide({ provide: Client, useValue: supplied })
      .provide(provider);
    builder.build();
    Object.assign(provider, { useExisting: Client });

    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(2);
  });

  it('uses explicit class dependencies if the alias getter returns undefined', async () => {
    await MockBuilder().provide({
      provide: CLIENT,
      get useExisting() {
        return undefined;
      },
      useClass: Client,
      deps: [RootService],
    });

    const client = TestBed.inject(CLIENT);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('uses constructor dependencies when the alias is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      useExisting: undefined,
      deps: [RootService],
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the alias is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      useExisting: undefined,
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the factory is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      useFactory: undefined,
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the class is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      useClass: undefined,
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the alias getter is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      get useExisting() {
        return undefined;
      },
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the factory getter is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      get useFactory() {
        return undefined;
      },
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('infers constructor dependencies when the class getter is unset', async () => {
    await MockBuilder().provide({
      provide: Client,
      get useClass() {
        return undefined;
      },
    });

    const client = TestBed.inject(Client);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks a root field on the class selected by an unset alias getter', async () => {
    class FieldClient {
      public readonly root = inject(RootService);
    }

    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: CLIENT,
        get useExisting() {
          return undefined;
        },
        useClass: FieldClient,
      });

    const client = TestBed.inject(CLIENT);
    expect(client instanceof FieldClient).toBe(true);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('leaves competing strategies on an excluded node provider unread', () => {
    let reads = 0;
    @Directive({
      standalone: true,
      selector: '[client]',
      providers: [
        {
          provide: CLIENT,
          useExisting: Client,
          get useFactory() {
            reads += 1;
            return undefined;
          },
        },
      ],
    })
    class ClientDirective {}

    MockBuilder().mock(ClientDirective).exclude(CLIENT).build();
    expect(reads).toBe(0);
  });

  it('reads the selected factory getter once per build with an optional alias', () => {
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: CLIENT,
      useExisting: undefined,
      get useFactory() {
        reads += 1;
        return () => new Client(inject(RootService));
      },
    });
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('reads the factory getter of a class provider once per build', () => {
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: Client,
      get useFactory() {
        reads += 1;
        return () => new Client(inject(RootService));
      },
    });

    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('reads the alias getter of a class provider once per build', () => {
    let reads = 0;
    const builder = MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: Client,
        get useExisting() {
          reads += 1;
          return CLIENT;
        },
      });

    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('skips the forwarded class when a factory supplies the value', async () => {
    let reads = 0;
    const supplied = new Client(new RootService());
    const builder = MockBuilder().provide({
      provide: CLIENT,
      useClass: forwardRef(() => {
        reads += 1;
        return Client;
      }),
      useFactory: () => supplied,
    });
    builder.build();
    expect(reads).toBe(0);
    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(reads).toBe(0);
  });

  it('skips explicit dependencies when an alias replaces the class', async () => {
    let reads = 0;
    const supplied = new Client(new RootService());
    const builder = MockBuilder()
      .provide({ provide: Client, useValue: supplied })
      .provide({
        provide: CLIENT,
        useClass: Client,
        useExisting: Client,
        deps: [
          forwardRef(() => {
            reads += 1;
            return RootService;
          }),
        ],
      });
    builder.build();
    expect(reads).toBe(0);
    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(reads).toBe(0);
  });

  it('does not read an inactive factory getter on a value provider', async () => {
    let reads = 0;
    const supplied = new Client(new RootService());
    const builder = MockBuilder().provide({
      provide: CLIENT,
      useValue: supplied,
      get useFactory() {
        reads += 1;
        return () => new Client(new RootService());
      },
    });
    builder.build();
    expect(reads).toBe(0);

    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(reads).toBe(0);
  });

  it('does not resolve a dependency of a factory replaced with a value', async () => {
    let reads = 0;
    const provider = {
      provide: CLIENT,
      useFactory: (root: RootService) => new Client(root),
      deps: [
        forwardRef(() => {
          reads += 1;
          return RootService;
        }),
      ],
    };
    const supplied = new Client(new RootService());
    const builder = MockBuilder().provide({
      ...provider,
      useValue: supplied,
    });
    builder.build();
    expect(reads).toBe(0);

    await builder;
    expect(TestBed.inject(CLIENT)).toBe(supplied);
    expect(reads).toBe(0);
  });
});

describe('root-providers:recipe reuse', () => {
  ngMocks.faster();

  it('reuses an unchanged factory with an unset alias after reset', async () => {
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: CLIENT,
      useExisting: undefined,
      useFactory: () => {
        calls += 1;
        return new Client(new RootService());
      },
    });
    await builder;
    const first = TestBed.inject(CLIENT);
    TestBed.resetTestingModule();

    await builder;
    expect(TestBed.inject(CLIENT)).toBe(first);
    expect(calls).toBe(1);
  });
});
