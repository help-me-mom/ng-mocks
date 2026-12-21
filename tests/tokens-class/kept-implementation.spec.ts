import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public readonly name: string = 'real';
}

// View Engine copies literal provider values. Class instances retain their identity.
class SuppliedService {
  public readonly name = 'supplied';
}

const TOKEN = new InjectionToken<Service>('service');

@NgModule({
  providers: [Service, { provide: TOKEN, useClass: Service }],
})
class FeatureModule {}

/**
 * Keeping a service could leave a token that uses the same class mocked or aliased to the service.
 * Check that MockBuilder, MockModule and ngMocks.guts create separate real instances.
 * Token overrides remain independent when the class policy changes or a global keep is cleared.
 */
describe('tokens-class:kept implementation', () => {
  afterEach(() => {
    ngMocks.globalWipe(Service);
    ngMocks.globalWipe(TOKEN);
    ngMocks.reset();
  });

  it('creates separate real instances for a globally kept class', async () => {
    ngMocks.globalKeep(Service);
    await MockBuilder().mock(FeatureModule);
    const service = ngMocks.get(Service);
    const token = ngMocks.get(TOKEN);
    expect(service.name).toBe('real');
    expect(token.name).toBe('real');
    expect(token).not.toBe(service);
  });

  it('honors a global keep in a directly mocked module', () => {
    ngMocks.globalKeep(Service);
    TestBed.configureTestingModule({
      imports: [MockModule(FeatureModule)],
    });
    const service = ngMocks.get(Service);
    const token = ngMocks.get(TOKEN);
    expect(service.name).toBe('real');
    expect(token.name).toBe('real');
    expect(token).not.toBe(service);
  });

  it('uses the class selected by guts without aliasing the two providers', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(Service, FeatureModule),
    );
    const service = ngMocks.get(Service);
    const token = ngMocks.get(TOKEN);
    expect(service.name).toBe('real');
    expect(token.name).toBe('real');
    expect(token).not.toBe(service);
  });

  it('respects a local mock over a global keep', async () => {
    ngMocks.globalKeep(Service);
    await MockBuilder().mock(FeatureModule).mock(Service);
    expect(ngMocks.get(Service).name).toBeUndefined();
    expect(ngMocks.get(TOKEN).name).toBeUndefined();
  });

  it('honors an explicit token mock when guts keeps its implementation', () => {
    ngMocks.defaultMock(TOKEN, () => new SuppliedService());
    TestBed.configureTestingModule(
      ngMocks.guts(Service, [FeatureModule, TOKEN]),
    );
    expect(ngMocks.get(Service).name).toBe('real');
    expect(ngMocks.get(TOKEN).name).toBe('supplied');
  });

  it('honors a global mock of the token independently of the kept class', () => {
    ngMocks.globalKeep(Service);
    ngMocks.globalMock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => new SuppliedService());
    TestBed.configureTestingModule({
      imports: [MockModule(FeatureModule)],
    });
    expect(ngMocks.get(Service).name).toBe('real');
    expect(ngMocks.get(TOKEN).name).toBe('supplied');
  });

  it('uses a supplied token value independently of the kept implementation', async () => {
    const supplied = new SuppliedService();
    ngMocks.globalKeep(Service);
    await MockBuilder().mock(FeatureModule).mock(TOKEN, supplied);
    expect(ngMocks.get(Service).name).toBe('real');
    expect(ngMocks.get(TOKEN)).toBe(supplied);
  });

  it('applies a new global keep even if the class token is supplied separately', async () => {
    const supplied = new SuppliedService();
    const builder = MockBuilder()
      .mock(FeatureModule)
      .provide({ provide: Service, useValue: supplied });
    builder.build();
    ngMocks.globalKeep(Service);
    await builder;
    expect(ngMocks.get(Service)).toBe(supplied);
    expect(ngMocks.get(TOKEN).name).toBe('real');
  });

  it('rebuilds the class provider after clearing the global keep', async () => {
    const supplied = new SuppliedService();
    ngMocks.globalKeep(Service);
    const builder = MockBuilder()
      .mock(FeatureModule)
      .provide({ provide: Service, useValue: supplied });
    builder.build();
    ngMocks.globalWipe(Service);
    await builder;
    expect(ngMocks.get(Service)).toBe(supplied);
    expect(ngMocks.get(TOKEN).name).toBeUndefined();
  });
});
