import {
  Component,
  createComponent,
  createEnvironmentInjector,
  createNgModule,
  EnvironmentInjector,
  forwardRef,
  Injectable,
  NgModule,
  resolveForwardRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockProvider } from 'ng-mocks';

@Injectable()
class FirstService {}

@Injectable()
class SecondService {}

/**
 * Sharing a forwarded provider across injectors could replace the first injector's token.
 * Check independent module, component and environment registrations before the first request.
 * Aliases and factory dependencies must use the mock from the correct sibling or parent.
 */
describe('MockProvider:environment reference', () => {
  it('keeps the registered token when the recipe is inspected again', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const injector = createEnvironmentInjector(
      [provider],
      TestBed.inject(EnvironmentInjector),
    );
    try {
      service = SecondService;
      expect(resolveForwardRef(provider.provide)).toBe(SecondService);
      expect(injector.get(FirstService) instanceof FirstService).toBe(
        true,
      );
    } finally {
      injector.destroy();
    }
  });

  it('keeps the token selected by each independent module injector', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));

    @NgModule({ providers: [provider] })
    class ServiceModule {}

    const first = createNgModule(ServiceModule);
    service = SecondService;
    const second = createNgModule(ServiceModule);
    try {
      expect(
        first.injector.get(FirstService) instanceof FirstService,
      ).toBe(true);
      expect(
        second.injector.get(SecondService) instanceof SecondService,
      ).toBe(true);
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('uses the key registered by a dynamically created component without TestBed declarations', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));

    @Component({
      standalone: true,
      selector: 'first-dynamic-service',
      template: '',
      providers: [provider],
    })
    class FirstComponent {}

    @Component({
      standalone: true,
      selector: 'second-dynamic-service',
      template: '',
      viewProviders: [provider],
    })
    class SecondComponent {}

    const environmentInjector = TestBed.inject(EnvironmentInjector);
    const first = createComponent(FirstComponent, {
      environmentInjector,
    });
    service = SecondService;
    const second = createComponent(SecondComponent, {
      environmentInjector,
    });
    try {
      expect(
        first.injector.get(FirstService) instanceof FirstService,
      ).toBe(true);
      expect(
        second.injector.get(SecondService) instanceof SecondService,
      ).toBe(true);
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  // @see https://github.com/help-me-mom/ng-mocks/issues/15942
  it('uses the second registration when another factory depends on the mock', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector([provider], parent);
    service = SecondService;
    const second = createEnvironmentInjector(
      [
        provider,
        {
          provide: FirstService,
          useFactory: (dependency: SecondService) => dependency,
          deps: [SecondService],
        },
      ],
      parent,
    );
    try {
      const instance = second.get(FirstService);
      expect(instance instanceof SecondService).toBe(true);
      expect(instance).toBe(second.get(SecondService));
      expect(first.get(FirstService) instanceof FirstService).toBe(
        true,
      );
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('uses the key registered by each sibling before either mock is requested', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector([provider], parent);
    service = SecondService;
    const second = createEnvironmentInjector([provider], parent);
    try {
      expect(first.get(FirstService) instanceof FirstService).toBe(
        true,
      );
      expect(second.get(SecondService) instanceof SecondService).toBe(
        true,
      );
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('uses the second registration when its sibling key aliases the mock', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector([provider], parent);
    service = SecondService;
    const second = createEnvironmentInjector(
      [
        provider,
        { provide: FirstService, useExisting: SecondService },
      ],
      parent,
    );
    try {
      const alias = second.get(FirstService);
      expect(alias instanceof SecondService).toBe(true);
      expect(alias).toBe(second.get(SecondService));
      expect(first.get(FirstService) instanceof FirstService).toBe(
        true,
      );
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('keeps the first key when the other service depends on its mock', () => {
    @Injectable()
    class Consumer {
      public constructor(public readonly service: FirstService) {}
    }

    let service: typeof FirstService | typeof Consumer = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector(
      [provider, { provide: Consumer, useClass: Consumer }],
      parent,
    );
    service = Consumer;
    const second = createEnvironmentInjector([provider], parent);
    try {
      const consumer = first.get(Consumer);
      expect(consumer.service instanceof FirstService).toBe(true);
      expect(consumer.service).toBe(first.get(FirstService));
      expect(second.get(Consumer) instanceof Consumer).toBe(true);
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('keeps the other service in each sibling independent of the mock', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const parent = TestBed.inject(EnvironmentInjector);
    const first = createEnvironmentInjector(
      [provider, SecondService],
      parent,
    );
    service = SecondService;
    const second = createEnvironmentInjector(
      [FirstService, provider],
      parent,
    );
    try {
      expect(first.get(FirstService) instanceof FirstService).toBe(
        true,
      );
      expect(second.get(SecondService) instanceof SecondService).toBe(
        true,
      );
      expect(first.get(SecondService)).not.toBe(
        second.get(SecondService),
      );
      expect(first.get(FirstService)).not.toBe(
        second.get(FirstService),
      );
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('keeps the parent mock when the parent also provides the child service', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    TestBed.configureTestingModule({
      providers: [provider, SecondService],
    });
    const parent = TestBed.inject(EnvironmentInjector);
    service = SecondService;
    const child = createEnvironmentInjector([provider], parent);
    try {
      expect(parent.get(FirstService) instanceof FirstService).toBe(
        true,
      );
      expect(child.get(SecondService) instanceof SecondService).toBe(
        true,
      );
      expect(child.get(SecondService)).not.toBe(
        parent.get(SecondService),
      );
    } finally {
      child.destroy();
    }
  });

  it('keeps the registered mock separate in a parent and a child injector', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    TestBed.configureTestingModule({ providers: [provider] });
    const parent = TestBed.inject(EnvironmentInjector);
    service = SecondService;
    const child = createEnvironmentInjector([provider], parent);
    try {
      expect(parent.get(FirstService) instanceof FirstService).toBe(
        true,
      );
      expect(child.get(SecondService) instanceof SecondService).toBe(
        true,
      );
      expect(child.get(FirstService)).toBe(parent.get(FirstService));
    } finally {
      child.destroy();
    }
  });
});
