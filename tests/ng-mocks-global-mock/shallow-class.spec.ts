import { Component, Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public readonly name: string = 'real';
}

const TOKEN = new InjectionToken<Service>('service');

@Component({
  standalone: true,
  template: '',
  providers: [{ provide: TOKEN, useClass: Service }],
})
class View {}

/**
 * Keeping a service could also keep a component token that uses it via useClass.
 * The implicit provider must create a separate real instance.
 * A global mock of the token must leave the service itself real.
 */
describe('ng-mocks-global-mock:shallow class', () => {
  afterEach(() => {
    ngMocks.globalWipe(TOKEN);
    ngMocks.globalWipe(Service);
  });

  it('uses the kept implementation for an implicit class provider', async () => {
    await MockBuilder(View).keep(Service);
    const injector =
      TestBed.createComponent(View).debugElement.injector;

    expect(injector.get(TOKEN).name).toBe('real');
    expect(injector.get(TOKEN)).not.toBe(injector.get(Service));
  });

  it('mocks a selected token separately from the kept implementation', async () => {
    ngMocks.globalMock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => ({ name: 'supplied' }));
    await MockBuilder(View).keep(Service);
    const injector =
      TestBed.createComponent(View).debugElement.injector;

    expect(injector.get(TOKEN).name).toBe('supplied');
    expect(injector.get(Service).name).toBe('real');
  });
});
