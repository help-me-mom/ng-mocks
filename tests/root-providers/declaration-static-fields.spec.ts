import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Injectable()
class ModuleService {
  public static useExisting = RootService;
}

@Component({ standalone: true, template: '' })
class ConsumerComponent {
  public readonly service = inject(ModuleService);
}

/**
 * A static useExisting field on a class could be mistaken for an alias provider.
 * Check that the component gets the class instance and that a direct root lookup stays real.
 */
describe('root-providers:static fields', () => {
  it('does not turn a class provider into an alias when injecting its consumer', async () => {
    await MockBuilder(ConsumerComponent);
    TestBed.configureTestingModule({ providers: [ModuleService] });
    const instance =
      MockRender(ConsumerComponent).point.componentInstance;
    expect(instance.service instanceof ModuleService).toBe(true);
    expect(instance.service).toBe(TestBed.inject(ModuleService));
  });

  it('leaves a direct root lookup independent of a provider static field', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({ providers: [ModuleService] });
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(
      TestBed.inject(ModuleService) instanceof ModuleService,
    ).toBe(true);
  });
});
