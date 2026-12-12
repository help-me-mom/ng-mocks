import {
  Component,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Injectable()
class ModuleService {
  public readonly root = inject(RootService);
}

@NgModule({ providers: [ModuleService] })
class ServiceModule {}

const OWNER = new InjectionToken<ModuleService>('owner');

@NgModule({
  providers: [{ provide: OWNER, useClass: ModuleService }],
})
class TokenModule {}

@NgModule({
  providers: [
    {
      provide: OWNER,
      useFactory: () => ({ root: inject(RootService) }),
    },
  ],
})
class FactoryModule {}

@Component({
  selector: 'root-policy-classic-target',
  standalone: false,
  template: '',
})
class TargetComponent {
  public readonly service = inject(RootService);
}

@NgModule({
  declarations: [TargetComponent],
  exports: [TargetComponent],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:declaration-kept-module', () => {
  afterEach(() => {
    ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);
  });

  it('mocks the root field of a service behind a token', async () => {
    await MockBuilder(TokenModule).mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = TestBed.inject(OWNER);
    expect(service instanceof ModuleService).toBe(true);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
  });

  it('mocks the root requested by a kept module factory', async () => {
    await MockBuilder(FactoryModule).mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = TestBed.inject(OWNER);
    expect(service).toBe(TestBed.inject(OWNER));
    expect(service instanceof ModuleService).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
  });

  it('preserves the root of a module service by default', async () => {
    await MockBuilder(ServiceModule);

    const service = TestBed.inject(ModuleService);
    expect(isMockOf(service.root, RootService)).toBe(false);
    expect(service.root).toBe(TestBed.inject(RootService));
  });

  it('mocks a root field on a service provided only by a kept module', async () => {
    await MockBuilder(ServiceModule).mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = TestBed.inject(ModuleService);
    expect(isMockOf(service, ModuleService)).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
  });

  it('mocks inject() in declarations of a kept module with the global sentinel', async () => {
    ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
    await MockBuilder(TargetModule);
    expect(
      isMockOf(
        MockRender(TargetComponent).point.componentInstance.service,
        RootService,
      ),
    ).toBe(true);
  });

  it('mocks inject() in declarations of a kept module with the local sentinel', async () => {
    await MockBuilder(TargetModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(
      isMockOf(
        MockRender(TargetComponent).point.componentInstance.service,
        RootService,
      ),
    ).toBe(true);
  });
});
