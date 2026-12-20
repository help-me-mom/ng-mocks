import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockModule, ngMocks } from 'ng-mocks';

@Injectable()
class DefaultService {
  public read() {
    return 'real';
  }
}

@Injectable()
class SharedService {
  public read() {
    return 'shared';
  }
}

const TOKEN = new InjectionToken<DefaultService>('service');
let alias: typeof SharedService | undefined;

class Recipe {
  public readonly provide = TOKEN;
  public readonly useClass = DefaultService;

  public get useExisting() {
    return alias;
  }
}

@NgModule({ providers: [SharedService, new Recipe()] })
class TargetModule {}

/**
 * A cached module could keep the wrong provider when a useExisting getter changed.
 * Compare class and alias precedence with Angular as either strategy becomes unavailable.
 * Check instance identity through MockModule and ngMocks.guts with modules and provider lists.
 */
describe('MockModule:optional alias', () => {
  afterEach(ngMocks.reset);

  it('checks the class and alias precedence in Angular', () => {
    alias = SharedService;
    TestBed.configureTestingModule({ imports: [TargetModule] });
    const instance = ngMocks.get(TOKEN);
    expect(instance === ngMocks.get(SharedService)).toBe(
      'ɵmod' in TargetModule,
    );
    if (!('ɵmod' in TargetModule)) {
      expect(instance.read()).toBe('real');
    }
  });

  it('uses the selected recipe when a previously absent target becomes active', () => {
    alias = undefined;
    MockModule(TargetModule);
    alias = SharedService;
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    if ('ɵmod' in TargetModule) {
      expect(ngMocks.get(TOKEN)).toBe(ngMocks.get(SharedService));
    } else {
      const instance = ngMocks.get(TOKEN);
      expect(isMockOf(instance, DefaultService)).toBe(true);
      expect(instance.read()).toBeUndefined();
      expect(instance).not.toBe(ngMocks.get(SharedService));
    }
  });

  it('selects the same strategy for a module passed to guts', () => {
    alias = SharedService;
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, TargetModule),
    );
    const instance = ngMocks.get(TOKEN);
    expect(instance === ngMocks.get(SharedService)).toBe(
      'ɵmod' in TargetModule,
    );
    expect(instance.read()).toBeUndefined();
  });

  it('selects the same strategy for a provider list passed to guts', () => {
    alias = SharedService;
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [SharedService, new Recipe()]),
    );
    const instance = ngMocks.get(TOKEN);
    expect(instance === ngMocks.get(SharedService)).toBe(
      'ɵmod' in TargetModule,
    );
    expect(instance.read()).toBeUndefined();
  });

  it('retains the alias when a class getter returns undefined', () => {
    class OptionalClass {
      public readonly provide = TOKEN;
      public readonly useExisting = SharedService;

      public get useClass() {
        return undefined;
      }
    }

    @NgModule({ providers: [SharedService, new OptionalClass()] })
    class AliasModule {}

    TestBed.configureTestingModule({ imports: [AliasModule] });
    expect(ngMocks.get(TOKEN)).toBe(ngMocks.get(SharedService));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockModule(AliasModule)],
    });
    expect(ngMocks.get(TOKEN)).toBe(ngMocks.get(SharedService));
    expect(ngMocks.get(TOKEN).read()).toBeUndefined();
  });

  it('uses the class after the alias becomes inactive', () => {
    alias = SharedService;
    MockModule(TargetModule);
    alias = undefined;
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(isMockOf(ngMocks.get(TOKEN), DefaultService)).toBe(true);
    expect(ngMocks.get(TOKEN)).not.toBe(ngMocks.get(SharedService));
  });
});
