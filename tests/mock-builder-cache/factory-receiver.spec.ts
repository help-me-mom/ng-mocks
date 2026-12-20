import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

describe('MockBuilder:factory receiver', () => {
  ngMocks.faster();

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
    await builder;
    const initial = ngMocks.get(LABEL);
    TestBed.resetTestingModule();

    ngMocks.stubMember(
      LabelProvider.prototype,
      'label',
      () => 'current',
    );
    await builder;
    // View Engine can invoke the same factory as a plain function.
    expect(ngMocks.get(LABEL)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
  });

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
    class LabelModule {}
    const builder = MockBuilder().keep(LabelModule);
    await builder;
    const initial = ngMocks.get(LABEL);
    TestBed.resetTestingModule();

    ngMocks.stubMember(Labels.prototype, 'label', () => 'current');
    await builder;
    expect(ngMocks.get(LABEL)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
    expect(reads).toBe(0);
  });

  it('updates the factory method on a kept provider', async () => {
    class LabelProvider {
      public provide = LABEL;

      public useFactory() {
        return 'original';
      }
    }

    @NgModule({ providers: [new LabelProvider()] })
    class LabelModule {}
    const builder = MockBuilder().keep(LabelModule);
    await builder;
    expect(ngMocks.get(LABEL)).toBe('original');
    TestBed.resetTestingModule();

    ngMocks.stubMember(
      LabelProvider.prototype,
      'useFactory',
      () => 'updated',
    );
    await builder;
    expect(ngMocks.get(LABEL)).toBe('updated');
  });

  it('uses the current factory returned by an inherited getter', async () => {
    let selected = () => 'original';
    class LabelProvider {
      public provide = LABEL;

      public get useFactory() {
        return selected;
      }
    }

    @NgModule({ providers: [new LabelProvider()] })
    class LabelModule {}
    const builder = MockBuilder().keep(LabelModule);
    await builder;
    expect(ngMocks.get(LABEL)).toBe('original');
    TestBed.resetTestingModule();

    selected = () => 'updated';
    await builder;
    expect(ngMocks.get(LABEL)).toBe('updated');
  });

  it('reuses an unchanged class factory in a module with providers', async () => {
    const config = new InjectionToken<object>('config');
    class LabelProvider {
      public provide = config;

      public useFactory() {
        return {};
      }
    }
    @NgModule({})
    class LabelModule {}

    const builder = MockBuilder().keep({
      ngModule: LabelModule,
      providers: [new LabelProvider()],
    });
    await builder;
    const initial = ngMocks.get(config);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(config)).toBe(initial);
  });
});
