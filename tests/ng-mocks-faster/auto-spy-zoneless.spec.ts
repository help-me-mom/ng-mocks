import {
  InjectionToken,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockRender,
  MockRenderFactory,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * Zoneless input scheduling wraps methods and setters that can contain generated spies.
 * Check that a new spy factory refreshes them without reading unrelated user getters.
 */
describe('ngMocks.faster:auto-spy:zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('scheduled method', () => {
    ngMocks.faster();

    it('updates a generated method stored in a scheduled parameter', async () => {
      const params = { read: () => 'original' };
      const token = new InjectionToken<typeof params>('params');
      MockInstance(token, () => {
        const read = MockService<() => string>(() => 'real');
        ngMocks.stubMember(params, 'read', read);
        return params;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });

      // The scheduler already owns the field when the token installs its method.
      const fixture = MockRender('{{ read() }}', params);
      await fixture.whenStable();
      const previous = ngMocks.get(token).read;
      expect(previous()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token).read).toBe(previous);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).read()).toBe('custom');
        expect(previous()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('copied method', () => {
    ngMocks.faster();

    it('updates a generated method reached through a copied wrapper binding', async () => {
      const params = { read: () => 'original' };
      const copy = { read: () => 'copy' };
      const token = new InjectionToken<typeof copy>('copy');
      MockInstance(token, () => {
        const read = MockService<() => string>(() => 'real');
        ngMocks.stubMember(params, 'read', read);
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });
      const fixture = MockRender('{{ read() }}', params, {
        valueKeys: ['read'],
      });
      await fixture.whenStable();
      ngMocks.stub(copy, fixture.componentInstance);
      const previous = ngMocks.get(token).read;
      expect(previous).toBe(params.read);
      expect(previous()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).read()).toBe('custom');
        expect(previous()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('user getter', () => {
    ngMocks.faster();

    it('reuses scheduled parameters without calling a user getter during cache checks', async () => {
      let reads = 0;
      let current = () => 'original';
      const params = {
        get read() {
          reads += 1;
          return current;
        },
        set read(value: () => string) {
          current = value;
        },
      };
      const token = new InjectionToken<{ params: typeof params }>(
        'params',
      );
      MockInstance(token, () => ({ params }));
      const builder = MockBuilder().mock(token);
      await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });
      const fixture = MockRender('{{ read() }}', params);
      await fixture.whenStable();
      expect(ngMocks.formatText(fixture)).toBe('original');

      // Rendering reads the getter. Tracking and reusing the token must leave it idle.
      reads = 0;
      const previous = ngMocks.get(token);
      expect(reads).toBe(0);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token) === previous).toBe(true);
        expect(reads).toBe(0);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('copied setter', () => {
    ngMocks.faster();

    it('tracks a copied setter after replacing only the getter', async () => {
      const writes: string[] = [];
      const setter = Object.assign(
        (value: string): void => setter.write(value),
        { write: (value: string): void => void value },
      );
      const params = { value: 'initial' };
      const copy = { value: 'copy' };
      const token = new InjectionToken<typeof copy>('copy');
      ngMocks.stubMember(params, 'value', setter, 'set');
      MockInstance(token, () => {
        setter.write = MockService<(value: string) => void>(
          () => undefined,
        );
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });
      const fixture = MockRender('{{ value }}', params);
      await fixture.whenStable();
      ngMocks.stub(copy, fixture.componentInstance);
      // The local getter leaves the original scheduled setter in place.
      ngMocks.stubMember(copy, 'value', () => 'local', 'get');
      ngMocks.get(token).value = 'first';
      expect(copy.value).toBe('local');
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => (value: string) => writes.push(value));
      try {
        await builder;
        ngMocks.get(token).value = 'next';
        expect(writes).toEqual(['next']);
        expect(copy.value).toBe('local');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('replacement setter', () => {
    ngMocks.faster();

    it('tracks a replacement setter scheduled through a second wrapper', async () => {
      const writes: string[] = [];
      const setter = Object.assign(
        (value: string): void => setter.write(value),
        { write: (value: string): void => void value },
      );
      const copy = { value: 'copy' };
      const token = new InjectionToken<typeof copy>('copy');
      MockInstance(token, () => {
        setter.write = MockService<(value: string) => void>(
          () => undefined,
        );
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });
      const source = MockRenderFactory('', [], {
        configureTestBed: false,
      });
      const render = MockRenderFactory('{{ value }}', ['value'], {
        configureTestBed: false,
      });
      source.configureTestBed();
      render.configureTestBed();
      const wrapper = source({ value: 'initial' }).componentInstance;
      ngMocks.stubMember(wrapper, 'value', setter, 'set');
      const fixture = render(wrapper);
      await fixture.whenStable();

      // The copied setter reaches the stub through the first wrapper's scheduled setter.
      ngMocks.stub(copy, fixture.componentInstance);
      ngMocks.get(token).value = 'first';
      expect(copy.value).toBe('initial');
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => (value: string) => writes.push(value));
      try {
        await builder;
        ngMocks.get(token).value = 'next';
        expect(writes).toEqual(['next']);
        expect(copy.value).toBe('initial');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('scheduled setter', () => {
    ngMocks.faster();

    it('updates a generated setter wrapped by a zoneless input scheduler', async () => {
      const params = { value: 'initial' };
      const token = new InjectionToken<typeof params>('params');
      const writes: string[] = [];
      MockInstance(token, () => {
        const setter = MockService<(value: string) => void>(
          () => undefined,
        );
        ngMocks.stubMember(params, 'value', setter, 'set');
        return params;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection()],
      });

      // Render first so the scheduler wraps the setter when the token is injected.
      const fixture = MockRender('{{ value }}', params);
      await fixture.whenStable();
      ngMocks.get(token).value = 'first';
      expect(params.value).toBe('initial');
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      TestBed.resetTestingModule();

      expect(console.warn).not.toHaveBeenCalledWith(fasterWarning);
      ngMocks.autoSpy(() => (value: string) => writes.push(value));
      try {
        await builder;
        ngMocks.get(token).value = 'next';
        expect(writes).toEqual(['next']);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
