import {
  Component,
  InjectionToken,
  NgZone,
  makeEnvironmentProviders,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getTestBedProviders } from '../common/core.helpers';
import ngMocksUniverse from '../common/ng-mocks-universe';

import { ngMocks } from './mock-helper';

@Component({
  selector: 'temporary-scheduler-host',
  template: '',
  standalone: true,
})
class SchedulerHost {}

/**
 * Angular keeps destroyed fixtures in its internal list until teardown.
 * Check which scheduler registration survives reset before another injector
 * can hide the difference in ng-mocks-faster/zoneless-reset.
 */
describe('mock-helper.faster:scheduler lifetime', () => {
  ngMocks.faster();
  let shared: ReturnType<typeof provideZonelessChangeDetection>;
  let local: ReturnType<typeof provideZonelessChangeDetection>;

  beforeAll(() => {
    // The root runner loads Zone.js alongside the zoneless provider.
    const warn = console.warn;
    const warnings: string[] = [];
    try {
      console.warn = (message: string) => warnings.push(message);
      shared = provideZonelessChangeDetection();
      local = provideZonelessChangeDetection();
    } finally {
      console.warn = warn;
    }
    expect(warnings[0]).toContain('NG0914');
    TestBed.configureTestingModule({
      imports: [SchedulerHost],
      providers: [shared],
    });
  });

  it('keeps the suite scheduler after the last local fixture is destroyed', () => {
    TestBed.configureTestingModule({ providers: [local] });
    const fixture = TestBed.createComponent(SchedulerHost);
    const zone = TestBed.inject(NgZone);
    fixture.destroy();
    TestBed.resetTestingModule();
    expect(
      getTestBedProviders()?.some(entry => entry === shared),
    ).toBe(true);
    expect(
      getTestBedProviders()?.some(entry => entry === local),
    ).toBe(false);
    expect(TestBed.inject(NgZone)).not.toBe(zone);
  });

  it('treats a lazy environment provider as a local registration', () => {
    const label = new InjectionToken<string>('label');
    const providers = [{ provide: label, useValue: 'local' }];
    const environment = makeEnvironmentProviders(providers);
    let reads = 0;
    Object.defineProperty(environment, 'ɵproviders', {
      get: () => {
        reads += 1;
        return providers;
      },
    });
    TestBed.configureTestingModule({ providers: [environment] });
    expect(ngMocksUniverse.global.has('bullet:native')).toBe(true);
    expect(TestBed.inject(label)).toBe('local');
    const before = reads;
    TestBed.resetTestingModule();
    expect(reads).toBe(before);
    expect(TestBed.inject(label, null)).toBeNull();
  });
});
