/* eslint-disable no-console */

import {
  EnvironmentProviders,
  NgModule,
  NgZone,
  provideZoneChangeDetection,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({
  providers: [provideZoneChangeDetection()],
})
class ZoneModule {}

/**
 * An extra provider group selects zoneless change detection for one injector.
 * Reusing the module after reset must restore its original NgZone.
 */
describe('ngMocks.faster:zoneless reset', () => {
  let zoneless: EnvironmentProviders;

  beforeAll(() => {
    // Zone.js is required for the control. Angular reports its presence when
    // creating the provider group. Keep TestBed and builder warnings visible.
    const warnings: string[] = [];
    const warn = console.warn;
    try {
      console.warn = (message: string) => warnings.push(message);
      zoneless = provideZonelessChangeDetection();
    } finally {
      console.warn = warn;
    }
    expect(warnings.length).toBe(1);
    expect(warnings[0]).toContain('NG0914');
  });

  it('uses the zoned module without the extra registration', async () => {
    await MockBuilder().keep(ZoneModule);
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(true);
  });

  describe('repeated builder', () => {
    ngMocks.faster();

    it('reuses the module without retaining a one-off scheduler', async () => {
      const builder = MockBuilder().keep(ZoneModule);
      const first = await builder;
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [zoneless] });
      expect((await builder) === first).toBe(true);
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(false);

      ngMocks.flushTestBed();
      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(true);
    });
  });

  describe('instantiated scheduler', () => {
    ngMocks.faster();

    it('replaces a one-off scheduler without an explicit flush', async () => {
      const builder = MockBuilder().keep(ZoneModule);
      const first = await builder;
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [zoneless] });
      expect((await builder) === first).toBe(true);
      const temporary = TestBed.inject(NgZone);
      expect(temporary.run(() => NgZone.isInAngularZone())).toBe(
        false,
      );

      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      const restored = TestBed.inject(NgZone);
      expect(restored === temporary).toBe(false);
      expect(restored.run(() => NgZone.isInAngularZone())).toBe(true);

      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(TestBed.inject(NgZone) === restored).toBe(true);
    });
  });

  describe('shared module', () => {
    ngMocks.faster();
    beforeAll(() => MockBuilder().keep(ZoneModule));

    it('accepts a zoneless scheduler in one test', () => {
      TestBed.configureTestingModule({ providers: [zoneless] });
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(false);
    });

    it('uses the original scheduler in the next test', () => {
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(true);
    });

    it('restores the original scheduler before a direct lookup', () => {
      TestBed.configureTestingModule({ providers: [zoneless] });
      const temporary = TestBed.inject(NgZone);
      expect(temporary.run(() => NgZone.isInAngularZone())).toBe(
        false,
      );

      TestBed.resetTestingModule();
      const restored = TestBed.inject(NgZone);
      expect(restored === temporary).toBe(false);
      expect(restored.run(() => NgZone.isInAngularZone())).toBe(true);
    });
  });

  describe('shared scheduler followed by an unrelated provider', () => {
    ngMocks.faster();

    it('retains the injector after dropping a duplicate scheduler', async () => {
      class Service {}
      const builder = MockBuilder()
        .keep(ZoneModule)
        .beforeCompileComponents(bed => {
          bed.configureTestingModule({
            providers: [zoneless, Service],
          });
        });
      const first = await builder;
      TestBed.configureTestingModule({ providers: [zoneless] });
      const shared = TestBed.inject(NgZone);
      const service = TestBed.inject(Service);
      expect(shared.run(() => NgZone.isInAngularZone())).toBe(false);

      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(TestBed.inject(NgZone) === shared).toBe(true);
      expect(TestBed.inject(Service) === service).toBe(true);
    });
  });

  describe('shared scheduler followed by an NgZone override', () => {
    ngMocks.faster();

    it('restores the override when the local scheduler expires', async () => {
      const zone = new NgZone({});
      const builder = MockBuilder().beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [zoneless, { provide: NgZone, useValue: zone }],
        });
      });
      const first = await builder;
      TestBed.configureTestingModule({ providers: [zoneless] });
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(false);

      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(TestBed.inject(NgZone) === zone).toBe(true);
    });
  });

  describe('shared scheduler', () => {
    ngMocks.faster();

    const builder = MockBuilder()
      .keep(ZoneModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({ providers: [zoneless] });
      });

    it('retains the same provider group installed by the builder', async () => {
      const first = await builder;
      // Only the second registration of this group belongs to the test.
      TestBed.configureTestingModule({ providers: [zoneless] });
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(false);

      ngMocks.flushTestBed();
      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(
        TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
      ).toBe(false);
    });

    it('keeps the injector when the same scheduler remains registered', async () => {
      const first = await builder;
      TestBed.configureTestingModule({ providers: [zoneless] });
      const shared = TestBed.inject(NgZone);
      expect(shared.run(() => NgZone.isInAngularZone())).toBe(false);

      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(TestBed.inject(NgZone) === shared).toBe(true);
    });
  });
});
