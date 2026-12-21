import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

const LABEL = new InjectionToken<string>('label');

/**
 * A cached factory result could survive changes to the provider's prototype or its methods.
 * Check updated helpers, factory methods and inherited getters without reading unrelated getters.
 * ngMocks.faster must still reuse an unchanged factory result from a module wrapper.
 */
describe('ngMocks.faster:factory receiver:replaced prototype', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a factory after replacing its receiver prototype', async () => {
    const recipe = {
      provide: LABEL,
      useFactory(): string {
        return this ? Object.getPrototypeOf(this).label : 'unbound';
      },
    };
    Object.setPrototypeOf(recipe, { label: 'initial' });
    const builder = MockBuilder().provide(recipe);
    const compiled = await builder;
    const initial = ngMocks.get(LABEL);
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    Object.setPrototypeOf(recipe, { label: 'current' });
    expect((await builder) === compiled).toBe(false);
    expect(ngMocks.get(LABEL)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:factory receiver:prototype helper change', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('uses the current helper on the factory prototype', async () => {
    class LabelProvider {
      public provide = LABEL;

      public label() {
        return 'initial';
      }

      public useFactory() {
        return this instanceof LabelProvider
          ? this.label()
          : 'unbound';
      }
    }

    const recipe = new LabelProvider();
    const builder = MockBuilder().provide(recipe);
    const compiled = await builder;
    const initial = ngMocks.get(LABEL);
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    ngMocks.stubMember(
      LabelProvider.prototype,
      'label',
      () => 'current',
    );
    expect((await builder) === compiled).toBe(false);
    // View Engine can invoke the same factory as a plain function.
    expect(ngMocks.get(LABEL)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:factory receiver:inherited helper change', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates inherited helpers on a kept factory without reading unrelated getters', async () => {
    let reads = 0;
    class Labels {
      public label() {
        return 'initial';
      }

      public get description() {
        reads += 1;
        return 'label';
      }
    }
    class LabelProvider extends Labels {
      public provide = LABEL;

      public useFactory() {
        return this instanceof LabelProvider
          ? this.label()
          : 'unbound';
      }
    }

    const recipe = new LabelProvider();
    @NgModule({ providers: [recipe] })
    class InheritedHelperModule {}
    const builder = MockBuilder().keep(InheritedHelperModule);
    const compiled = await builder;
    const initial = ngMocks.get(LABEL);
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    ngMocks.stubMember(Labels.prototype, 'label', () => 'current');
    expect((await builder) === compiled).toBe(false);
    expect(ngMocks.get(LABEL)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
    expect(reads).toBe(0);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:factory receiver:replaced factory method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates the factory method on a kept provider', async () => {
    class LabelProvider {
      public provide = LABEL;

      public useFactory() {
        return 'original';
      }
    }

    @NgModule({ providers: [new LabelProvider()] })
    class FactoryMethodModule {}
    const builder = MockBuilder().keep(FactoryMethodModule);
    const compiled = await builder;
    expect(ngMocks.get(LABEL)).toBe('original');
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    ngMocks.stubMember(
      LabelProvider.prototype,
      'useFactory',
      () => 'updated',
    );
    await builder;
    expect(ngMocks.get(LABEL)).toBe('updated');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:factory receiver:inherited factory getter', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('uses the current factory returned by an inherited getter', async () => {
    let selected = () => 'original';
    class LabelProvider {
      public provide = LABEL;

      public get useFactory() {
        return selected;
      }
    }

    @NgModule({ providers: [new LabelProvider()] })
    class FactoryGetterModule {}
    const builder = MockBuilder().keep(FactoryGetterModule);
    const compiled = await builder;
    expect(ngMocks.get(LABEL)).toBe('original');
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    // The getter can change without a new provider, so reuse would be unsafe.
    selected = () => 'updated';
    expect((await builder) === compiled).toBe(false);
    expect(ngMocks.get(LABEL)).toBe('updated');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:factory receiver:unchanged wrapper factory', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an unchanged class factory in a module with providers', async () => {
    const config = new InjectionToken<object>('config');
    class LabelProvider {
      public provide = config;

      public useFactory() {
        return {};
      }
    }
    @NgModule({})
    class ConfigModule {}

    const builder = MockBuilder().keep({
      ngModule: ConfigModule,
      providers: [new LabelProvider()],
    });
    await builder;
    const initial = ngMocks.get(config);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(config)).toBe(initial);
  });
});
