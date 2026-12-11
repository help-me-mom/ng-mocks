import {
  Component,
  inject,
  Inject,
  Injectable,
  OnDestroy,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class ParentService implements OnDestroy {
  public destroyed = false;

  public ngOnDestroy(): void {
    this.destroyed = true;
  }
}

class UnprovidedChild extends ParentService {}

@Component({ standalone: true, template: '' })
class Owner {
  public readonly parent = inject(ParentService);
  public readonly child = inject(UnprovidedChild, { optional: true });
}

@Component({ standalone: true, template: '' })
class ConstructorOwner {
  public constructor(
    @Optional()
    @Inject(UnprovidedChild)
    public readonly child: UnprovidedChild | null,
  ) {}
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
// Angular considers only a class's own injectable definition for automatic root registration.
describe('root-providers:declaration-lifetime', () => {
  afterEach(() => ngMocks.defaultMock(ParentService));

  it('resolves a root class and leaves an unprovided child absent in native Angular', () => {
    TestBed.configureTestingModule({
      imports: [Owner],
      teardown: { destroyAfterEach: true },
    });
    const owner = TestBed.createComponent(Owner).componentInstance;

    expect(owner.parent instanceof ParentService).toBe(true);
    expect(owner.child).toBeNull();
    TestBed.resetTestingModule();
    expect(owner.parent.destroyed).toBe(true);
  });

  it('mocks only the registered root class for an opted-in owner', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Owner, { rootDependencies: 'mock' });
    const owner = TestBed.createComponent(Owner).componentInstance;

    expect(isMockOf(owner.parent, ParentService)).toBe(true);
    expect(owner.child).toBeNull();
  });

  it('leaves an optional unprovided child absent during constructor discovery', async () => {
    await MockBuilder().keep(ConstructorOwner, {
      rootDependencies: 'mock',
    });

    expect(
      TestBed.createComponent(ConstructorOwner).componentInstance
        .child,
    ).toBeNull();
  });

  it('destroys a customized scoped mock when its injector is destroyed', () => {
    let destroyCalls = 0;
    ngMocks.defaultMock(ParentService, () => ({
      ngOnDestroy: () => {
        destroyCalls += 1;
      },
    }));
    TestBed.configureTestingModule({
      ...MockBuilder()
        .keep(NG_MOCKS_ROOT_PROVIDERS)
        .keep(Owner, { rootDependencies: 'mock' })
        .build(),
      teardown: { destroyAfterEach: true },
    });
    const owner = TestBed.createComponent(Owner).componentInstance;
    expect(isMockOf(owner.parent, ParentService)).toBe(true);
    TestBed.resetTestingModule();
    expect(destroyCalls).toBe(1);
  });
});

describe('root-providers:injector-teardown', () => {
  afterEach(() => ngMocks.defaultMock(ParentService));

  it('destroys an injector-provided mock with the same customization', () => {
    let calls = 0;
    ngMocks.defaultMock(ParentService, () => ({
      ngOnDestroy: () => {
        calls += 1;
      },
    }));
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).mock(ParentService).build(),
      teardown: { destroyAfterEach: true },
    });
    const instance = TestBed.inject(ParentService);
    expect(isMockOf(instance, ParentService)).toBe(true);
    TestBed.resetTestingModule();
    expect(calls).toBe(1);
  });
});
