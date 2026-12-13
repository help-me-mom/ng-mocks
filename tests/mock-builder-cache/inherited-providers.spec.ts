import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

@Injectable()
abstract class AbstractService {
  public abstract read(): string;
}

@Injectable()
class TargetService implements AbstractService {
  public read(): string {
    return 'real';
  }
}

const SERVICE = new InjectionToken<TargetService>('service');

class ClassRecipe {
  public constructor(
    public readonly provide:
      typeof AbstractService | InjectionToken<TargetService>,
  ) {}

  public get useClass(): typeof TargetService {
    return TargetService;
  }
}

describe('MockBuilder:inherited providers', () => {
  afterEach(ngMocks.reset);

  it('mocks a value declared on the provider prototype', async () => {
    const token = new InjectionToken<string>('value');
    class Recipe {
      public provide = token;

      public get useValue(): string {
        return 'real';
      }
    }

    const wrapper = {
      ngModule: TargetModule,
      providers: [new Recipe()],
    };
    TestBed.configureTestingModule({ imports: [wrapper] });
    expect(ngMocks.get(token)).toBe('real');
    TestBed.resetTestingModule();

    await MockBuilder().mock(wrapper);
    expect(ngMocks.get(token)).toBe('');
  });

  it('mocks a provider method without calling the real factory', async () => {
    const token = new InjectionToken<object>('factory');
    let calls = 0;
    class Recipe {
      public provide = token;

      public useFactory(): object {
        calls += 1;
        return { value: 'real' };
      }
    }

    await MockBuilder().mock({
      ngModule: TargetModule,
      providers: [new Recipe()],
    });

    expect(ngMocks.get(token)).toEqual({});
    expect(calls).toBe(0);
  });

  it('keeps an inherited alias bound to the mocked service', async () => {
    class Recipe {
      public provide = SERVICE;

      public get useExisting(): typeof TargetService {
        return TargetService;
      }
    }

    await MockBuilder().mock({
      ngModule: TargetModule,
      providers: [TargetService, new Recipe()],
    });

    expect(ngMocks.get(SERVICE)).toBe(ngMocks.get(TargetService));
    expect(ngMocks.get(SERVICE).read()).toBeUndefined();
  });

  it('mocks the inherited implementation of an injection token', async () => {
    await MockBuilder().mock({
      ngModule: TargetModule,
      providers: [new ClassRecipe(SERVICE)],
    });

    expect(isMockOf(ngMocks.get(SERVICE), TargetService)).toBe(true);
    expect(ngMocks.get(SERVICE).read()).toBeUndefined();
  });

  it('copies abstract methods from the inherited implementation', async () => {
    await MockBuilder().mock({
      ngModule: TargetModule,
      providers: [new ClassRecipe(AbstractService)],
    });

    const instance = ngMocks.get(AbstractService);
    expect(typeof instance.read).toBe('function');
    expect(instance.read()).toBeUndefined();
  });
});
