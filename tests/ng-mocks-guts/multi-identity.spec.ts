import { forwardRef, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockModule, ngMocks } from 'ng-mocks';

@Injectable()
class Plugin {}

const shared = { provide: Plugin, useClass: Plugin, multi: true };

@NgModule({ providers: [shared, { ...shared }, shared] })
class PluginsModule {}

/**
 * Copying a repeated multi provider could create a separate instance for each registration.
 * Compare instance sharing with Angular for direct lists, independent modules and wrappers.
 * Include a forwarded key, a cached module and a separate copy of the same provider.
 */
describe('ng-mocks-guts:multi identity', () => {
  it('shares a class recipe across independent module mocks', () => {
    @NgModule({ providers: [shared] })
    class FirstModule {}
    @NgModule({ providers: [shared] })
    class SecondModule {}
    TestBed.configureTestingModule({
      imports: [FirstModule, SecondModule],
    });
    const original = ngMocks.get(Plugin);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockModule(FirstModule), MockModule(SecondModule)],
    });
    const values = ngMocks.get(Plugin);
    if (!Array.isArray(original) || !Array.isArray(values)) {
      throw new Error('Expected multi providers');
    }
    expect(values.length).toBe(2);
    expect(isMockOf(values[0], Plugin)).toBe(true);
    expect(values[0] === values[1]).toBe(original[0] === original[1]);
  });

  it('shares a forwarded class recipe in a wrapper and its module', () => {
    const recipe = {
      provide: forwardRef(() => Plugin),
      useClass: Plugin,
      multi: true,
    };
    @NgModule({ providers: [recipe] })
    class ForwardedModule {}
    const wrapper = {
      ngModule: ForwardedModule,
      providers: [recipe],
    };
    TestBed.configureTestingModule({ imports: [wrapper] });
    const original = ngMocks.get(Plugin);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(ngMocks.guts([], wrapper));
    const values = ngMocks.get(Plugin);
    if (!Array.isArray(original) || !Array.isArray(values)) {
      throw new Error('Expected multi providers');
    }
    expect(values.length).toBe(2);
    expect(isMockOf(values[0], Plugin)).toBe(true);
    expect(values[0] === values[1]).toBe(original[0] === original[1]);
  });

  it('shares the class recipe with a wrapper after caching the module', () => {
    @NgModule({ providers: [shared] })
    class SharedModule {}
    const wrapper = { ngModule: SharedModule, providers: [shared] };
    TestBed.configureTestingModule({
      imports: [SharedModule, wrapper],
    });
    const original = ngMocks.get(Plugin);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockModule(SharedModule), MockModule(wrapper)],
    });
    const values = ngMocks.get(Plugin);
    if (!Array.isArray(original) || !Array.isArray(values)) {
      throw new Error('Expected multi providers');
    }
    expect(values.length).toBe(2);
    expect(isMockOf(values[0], Plugin)).toBe(true);
    expect(isMockOf(values[1], Plugin)).toBe(true);
    expect(values[0] === values[1]).toBe(original[0] === original[1]);
  });

  it('preserves repeated class recipes when mocking a module', () => {
    TestBed.configureTestingModule({ imports: [PluginsModule] });
    const original = ngMocks.get(Plugin);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(ngMocks.guts([], PluginsModule));
    const values = ngMocks.get(Plugin);
    if (!Array.isArray(original) || !Array.isArray(values)) {
      throw new Error('Expected multi providers');
    }
    expect(values.length).toBe(3);
    expect(isMockOf(values[0], Plugin)).toBe(true);
    expect(values[0]).not.toBe(values[1]);
    expect(values[0] === values[2]).toBe(original[0] === original[2]);
  });

  it('preserves repeated class recipes in a direct provider list', () => {
    const providers = [shared, { ...shared }, shared];
    TestBed.configureTestingModule({ providers });
    const original = ngMocks.get(Plugin);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(ngMocks.guts([], providers));
    const values = ngMocks.get(Plugin);
    if (!Array.isArray(original) || !Array.isArray(values)) {
      throw new Error('Expected multi providers');
    }
    expect(values.length).toBe(3);
    expect(isMockOf(values[0], Plugin)).toBe(true);
    expect(values[0]).not.toBe(values[1]);
    expect(values[0] === values[2]).toBe(original[0] === original[2]);
  });
});
