import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

const TOKEN = new InjectionToken<string>('customized');
const UNUSED = new InjectionToken<string>('unused');

@Injectable()
class TargetService {
  public value = 'real';
}

@Component({
  selector: 'cache-instance-overrides',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  public value = 'real';
}

@NgModule({
  declarations: [TargetComponent],
  providers: [TargetComponent],
})
class TargetModule {}

/**
 * A copied override can become stale when the original object changes.
 * Check that resets refresh changed overrides and preserve the injector for unchanged values.
 */
describe('MockBuilder:instance overrides', () => {
  MockInstance.scope();

  it('applies the current token customization after reset', async () => {
    const builder = MockBuilder().mock(TOKEN);
    MockInstance(TOKEN, () => 'first');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('first');
    TestBed.resetTestingModule();

    MockInstance(TOKEN, () => 'second');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('second');
  });

  it('copies the current service overrides after reset', async () => {
    const partial = { value: 'first' };
    const builder = MockBuilder().mock(TargetService, partial);
    await builder;
    const previous = ngMocks.get(TargetService);
    expect(previous.value).toBe('first');
    TestBed.resetTestingModule();

    partial.value = 'second';
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('second');
    expect(previous.value).toBe('first');
  });

  describe('faster:later token customization', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('applies a later token customization after reset', async () => {
      const builder = MockBuilder().mock(TOKEN);
      MockInstance(TOKEN, () => 'first');
      const compiled = await builder;
      expect(ngMocks.get(TOKEN)).toBe('first');
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      MockInstance(TOKEN, () => 'second');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('second');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:removed token customization', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('discards a removed customization after reset', async () => {
      const builder = MockBuilder().mock(TOKEN, 'base');
      MockInstance(TOKEN, () => 'custom');
      const compiled = await builder;
      expect(ngMocks.get(TOKEN)).toBe('custom');
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      MockInstance(TOKEN);
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('base');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:changed service partial', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('copies changed service overrides after reset', async () => {
      const partial = { value: 'first' };
      const builder = MockBuilder().mock(TargetService, partial);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:generated accessor value', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('refreshes copied generated accessors only when their value changes', async () => {
      const partial = { value: '' };
      ngMocks.stub(partial, 'value', 'get');
      ngMocks.stub(partial, 'value', 'set');
      partial.value = 'first';
      const builder = MockBuilder().mock(TargetService, partial);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      // The generated getter and setter stay the same after a write.
      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:callable partial properties', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('refreshes copied properties on a callable MockInstance partial', async () => {
      const partial = Object.assign(() => 'called', {
        value: 'first',
      });
      MockInstance(TargetService, () => partial);
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(typeof previous).toBe('function');
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:MockInstance callback partial', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('copies a changed partial returned by the same MockInstance callback', async () => {
      const partial = { value: 'first' };
      MockInstance(TargetService, () => partial);
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:defaultMock callback partial', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('copies a changed partial returned by the same defaultMock callback', async () => {
      const partial = { value: 'first' };
      ngMocks.defaultMock(TargetService, () => partial);
      try {
        const builder = MockBuilder().mock(TargetService);
        await builder;
        const previous = ngMocks.get(TargetService);
        expect(previous.value).toBe('first');
        TestBed.resetTestingModule();

        await builder;
        expect(ngMocks.get(TargetService)).toBe(previous);
        expect(console.warn).not.toHaveBeenCalled();
        TestBed.resetTestingModule();

        partial.value = 'second';
        await builder;
        expect(ngMocks.get(TargetService).value).toBe('second');
        expect(previous.value).toBe('first');
      } finally {
        ngMocks.defaultMock(TargetService);
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:injected component partial', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('refreshes the partial copied onto an injected component', async () => {
      const partial = { value: 'first' };
      MockInstance(TargetComponent, () => partial);
      const builder = MockBuilder().mock(TargetModule);
      await builder;
      // The module injector can retain this instance even without a fixture.
      const previous = ngMocks.get(TargetComponent);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetComponent)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetComponent).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:unchanged callback partial', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('reuses an unchanged partial without running the callback again', async () => {
      let calls = 0;
      const partial = { value: 'custom' };
      MockInstance(TargetService, () => {
        calls += 1;
        return partial;
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('custom');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(calls).toBe(1);
    });
  });

  describe('faster:MockProvider recipe partial', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('copies changed overrides from the same MockProvider recipe', async () => {
      const partial = { value: 'first' };
      const builder = MockBuilder().provide(
        MockProvider(TargetService, partial),
      );
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(previous.value).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:multi provider partials', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('tracks both partials when the same class supplies two multi entries', async () => {
      const all = new InjectionToken<TargetService[]>('all');
      const first = { value: 'first' };
      const builder = MockBuilder().provide([
        {
          ...MockProvider(TargetService, first),
          provide: all,
          multi: true,
        },
        {
          ...MockProvider(TargetService, { value: 'other' }),
          provide: all,
          multi: true,
        },
      ]);
      await builder;
      const previous = ngMocks.get(all);
      expect(previous.map(service => service.value)).toEqual([
        'first',
        'other',
      ]);
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(all)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      first.value = 'second';
      await builder;
      expect(ngMocks.get(all).map(service => service.value)).toEqual([
        'second',
        'other',
      ]);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:precise value reuse', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('reuses precise values because no properties were copied', async () => {
      let compilations = 0;
      const supplied = { value: 'first' };
      const builder = MockBuilder()
        .mock(TargetService, supplied, { precise: true })
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      expect(ngMocks.get(TargetService)).toBe(supplied);
      TestBed.resetTestingModule();

      supplied.value = 'second';
      await builder;
      expect(ngMocks.get(TargetService)).toBe(supplied);
      expect(compilations).toBe(1);
    });
  });

  describe('faster:replacement member override', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('applies a replacement member with the same number of overrides', async () => {
      const builder = MockBuilder().mock(TargetService);
      MockInstance(TargetService, 'value', 'first');
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      MockInstance(TargetService);
      MockInstance(TargetService, 'value', 'second');
      await builder;
      expect(ngMocks.get(TargetService).value).toBe('second');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('faster:callback returns instance', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('reuses a customized service when the callback returns the instance', async () => {
      const builder = MockBuilder().mock(TargetService);
      MockInstance(TargetService, service => {
        service.value = 'custom';
        return service;
      });
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.value).toBe('custom');
      previous.value = 'updated';
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(previous.value).toBe('updated');
    });
  });

  describe('faster:unchanged lazy getter', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('reuses unchanged overrides without invoking their getters', async () => {
      let reads = 0;
      let ready = false;
      const builder = MockBuilder().mock(TargetService, {
        get value() {
          if (!ready) {
            throw new Error('value read before initialization');
          }
          reads += 1;
          return 'custom';
        },
      });
      await builder;
      const previous = ngMocks.get(TargetService);
      TestBed.resetTestingModule();

      MockInstance(UNUSED, () => 'unused');
      await builder;
      // Comparing service objects directly can make the assertion library read the accessor.
      expect(ngMocks.get(TargetService) === previous).toBe(true);
      expect(reads).toBe(0);
      ready = true;
      expect(previous.value).toBe('custom');
      expect(reads).toBe(1);
    });
  });
});
