import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

const LABEL = new InjectionToken<string>('label', {
  providedIn: TargetModule,
  factory: () => 'original',
});

describe('ng-mocks-global-mock:private configuration', () => {
  afterEach(() => ngMocks.globalWipe(LABEL));

  it('keeps global providers out of a reusable provider list', () => {
    class Setup {
      readonly #providers = [TargetModule];

      public get providers() {
        return this.#providers;
      }
    }

    const setup = new Setup();
    ngMocks.globalMock(LABEL);
    TestBed.configureTestingModule(setup);
    expect(TestBed.inject(TargetModule)).toBeDefined();
    expect(setup.providers).toEqual([TargetModule]);
  });

  it('reads inherited imports on the original configuration instance', () => {
    class Setup {
      readonly #modules = [TargetModule];

      public get imports() {
        return this.#modules;
      }
    }

    const setup = new Setup();
    TestBed.configureTestingModule(setup);
    expect(TestBed.inject(LABEL)).toBe('original');
    TestBed.resetTestingModule();

    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule(setup);
    expect(TestBed.inject(LABEL)).toBe('mock');
    expect('providers' in setup).toBe(false);
  });
});
