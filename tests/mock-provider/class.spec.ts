import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockProvider, ngMocks } from 'ng-mocks';

function LegacyService() {}

describe('MockProvider:class', () => {
  it('applies a partial to the callable returned by the default mock', () => {
    @Injectable()
    class Service {
      public label = 'real';
    }

    ngMocks.defaultMock(Service, () =>
      Object.assign(() => 'called', { label: 'default' }),
    );
    try {
      TestBed.configureTestingModule({
        providers: [MockProvider(Service, { label: 'partial' })],
      });
      const instance = ngMocks.get(Service);
      expect(typeof instance).toBe('function');
      expect(instance.label).toBe('partial');
    } finally {
      ngMocks.defaultMock(Service);
    }
  });

  it('applies a partial to a downlevel service with static decorators', () => {
    Object.assign(LegacyService, {
      decorators: [{ type: Injectable }],
    });
    TestBed.configureTestingModule({
      providers: [
        MockProvider<{ label: string }>(LegacyService, {
          label: 'partial',
        }),
      ],
    });

    expect(ngMocks.get<{ label: string }>(LegacyService).label).toBe(
      'partial',
    );
  });

  it('creates a mock without caching metadata on a frozen service', () => {
    class FrozenService {
      public run(): string {
        return 'real';
      }
    }
    Object.freeze(FrozenService);
    TestBed.configureTestingModule({
      providers: [MockProvider(FrozenService)],
    });

    expect(ngMocks.get(FrozenService).run()).toBeUndefined();
  });

  it('does not inspect constructor parameters to identify a declaration', () => {
    let calls = 0;
    class TargetService {
      public static get parameters(): undefined {
        calls += 1;
        return undefined;
      }

      public run(): string {
        return 'real';
      }
    }

    TestBed.configureTestingModule({
      providers: [MockProvider(TargetService)],
    });

    expect(ngMocks.get(TargetService).run()).toBeUndefined();
    expect(calls).toBe(0);
  });
});
