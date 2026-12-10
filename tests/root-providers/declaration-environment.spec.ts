import { NgIf } from '@angular/common';
import {
  Component,
  EnvironmentInjector,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  createComponent,
  createEnvironmentInjector,
  inject,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  isMockOf,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class Direct {
  readonly name = 'direct';
}

@Injectable({ providedIn: 'root' })
class Nested {
  readonly name: string = 'nested';
}

const FACTORY = new InjectionToken<Nested>('module-owned factory');

@NgModule({
  providers: [{ provide: FACTORY, useFactory: () => inject(Nested) }],
})
class WithFactory {}

@Component({ standalone: true, imports: [WithFactory], template: '' })
class Owner {
  readonly nested = inject(FACTORY);
  readonly direct = inject(Direct);
}

@Component({
  selector: 'environment-owner',
  standalone: true,
  template: '',
})
class DynamicOwner {
  readonly nested = inject(FACTORY);
  readonly direct = inject(Direct);
}

@Component({
  imports: [DynamicOwner, NgIf],
  standalone: true,
  template:
    '<ng-template #source><environment-owner *ngIf="true"></environment-owner></ng-template><ng-container #destination></ng-container>',
})
class EmbeddedHost {
  @ViewChild('source', { static: true })
  source!: TemplateRef<unknown>;
  @ViewChild('destination', { read: ViewContainerRef, static: true })
  destination!: ViewContainerRef;
}

const NODE = new InjectionToken<{ current?: Injector }>(
  'node for environment factory',
);

@Component({ standalone: true, template: '' })
class NodeOwner {
  readonly nested: Nested;
  readonly direct: Direct;

  constructor() {
    inject(NODE).current = inject(Injector);
    this.nested = inject(FACTORY);
    this.direct = inject(Direct);
  }
}

const SHARED = new InjectionToken<Direct>(
  'shared child environment root',
);

@Component({ standalone: true, template: '' })
class SharedOwner {
  readonly direct = inject(Direct);
  readonly shared = inject(SHARED);
}

// @see https://github.com/help-me-mom/ng-mocks/pull/15807
describe('root-providers:declaration-environment', () => {
  it('resolves a standalone module factory against the native root', () => {
    TestBed.configureTestingModule({ imports: [Owner] });
    const owner = TestBed.createComponent(Owner).componentInstance;
    expect(owner.nested).toBe(TestBed.inject(Nested));
    expect(owner.direct).toBe(TestBed.inject(Direct));
  });

  it('keeps the factory dependency real when the owner mocks only its direct roots', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(WithFactory)
      .keep(Owner, { shallow: false, rootDependencies: 'mock' });
    const owner = TestBed.createComponent(Owner).componentInstance;
    expect(isMockOf(owner.direct, Direct)).toBe(true);
    expect(owner.nested).toBe(TestBed.inject(Nested));
    expect(owner.nested.name).toBe('nested');
  });

  it('honors native overrides inside imported module factories', async () => {
    const supplied = { name: 'supplied' };
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(WithFactory)
      .keep(Owner, { shallow: false, rootDependencies: 'mock' })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(Nested, { useValue: supplied }),
      );
    const owner = TestBed.createComponent(Owner).componentInstance;
    expect(owner.nested).toBe(supplied);
    expect(isMockOf(owner.direct, Direct)).toBe(true);
  });

  it('resolves an explicit child environment factory against the native root', () => {
    TestBed.configureTestingModule({ imports: [DynamicOwner] });
    const child = createEnvironmentInjector(
      [{ provide: FACTORY, useFactory: () => inject(Nested) }],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const component = createComponent(DynamicOwner, {
        environmentInjector: child,
      });
      try {
        expect(component.instance.direct).toBe(
          TestBed.inject(Direct),
        );
        expect(component.instance.nested).toBe(
          TestBed.inject(Nested),
        );
      } finally {
        component.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('shares a direct field with a child factory that requests it after the field is initialized', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(SharedOwner, { rootDependencies: 'mock' });
    const child = createEnvironmentInjector(
      [{ provide: SHARED, useFactory: () => inject(Direct) }],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const component = createComponent(SharedOwner, {
        environmentInjector: child,
      });
      try {
        expect(isMockOf(component.instance.direct, Direct)).toBe(
          true,
        );
        expect(component.instance.shared).toBe(
          component.instance.direct,
        );
        expect(TestBed.inject(Direct).name).toBe('direct');
      } finally {
        component.destroy();
      }
    } finally {
      child.destroy();
    }
  });

  it('preserves the injector of an environment factory that uses the owner’s node injector', async () => {
    const node: { current?: Injector } = {};
    await MockBuilder()
      .keep(NodeOwner, { rootDependencies: 'mock' })
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: NODE, useValue: node })
      .provide({
        provide: FACTORY,
        useFactory: () => node.current!.get(Nested),
      });

    const owner =
      TestBed.createComponent(NodeOwner).componentInstance;
    expect(owner.nested).toBe(TestBed.inject(Nested));
    expect(isMockOf(owner.direct, Direct)).toBe(true);
  });

  it('keeps a custom embedded-view injector’s factory and mocks its declaration’s direct root', async () => {
    await MockBuilder()
      .keep(EmbeddedHost, { shallow: false })
      .keep(DynamicOwner, { rootDependencies: 'mock' })
      .keep(NG_MOCKS_ROOT_PROVIDERS);
    const child = createEnvironmentInjector(
      [{ provide: FACTORY, useFactory: () => inject(Nested) }],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const fixture = TestBed.createComponent(EmbeddedHost);
      fixture.detectChanges();
      const host = fixture.componentInstance;
      host.destination.createEmbeddedView(
        host.source,
        {},
        { injector: child },
      );
      fixture.detectChanges();
      const owner = ngMocks.findInstance(fixture, DynamicOwner);
      expect(isMockOf(owner.direct, Direct)).toBe(true);
      expect(owner.nested).toBe(TestBed.inject(Nested));
    } finally {
      child.destroy();
    }
  });

  it('keeps the dependency of an explicit child environment factory real', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(DynamicOwner, { rootDependencies: 'mock' });
    const child = createEnvironmentInjector(
      [{ provide: FACTORY, useFactory: () => inject(Nested) }],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const component = createComponent(DynamicOwner, {
        environmentInjector: child,
      });
      try {
        expect(isMockOf(component.instance.direct, Direct)).toBe(
          true,
        );
        expect(component.instance.nested).toBe(
          TestBed.inject(Nested),
        );
        expect(component.instance.nested.name).toBe('nested');
      } finally {
        component.destroy();
      }
    } finally {
      child.destroy();
    }
  });
});
