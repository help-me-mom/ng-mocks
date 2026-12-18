import { Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective } from '../mock-directive/mock-directive';
import { ngMocks } from '../mock-helper/mock-helper';
import { MockInstance } from '../mock-instance/mock-instance';
import { MockProvider } from '../mock-provider/mock-provider';
import { MockService } from '../mock-service/mock-service';

import {
  rememberInjectedDeclaration,
  rememberMockDeclarations,
  resetInjectedDeclarations,
  resolveMockDeclaration,
} from './ng-mocks-injected-declarations';

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

class MockTargetDirective {}
(MockTargetDirective as any).mockOf = TargetDirective;

describe('ng-mocks-injected-declarations', () => {
  afterEach(() => {
    resetInjectedDeclarations();
  });

  it('reuses a seed until the replayed local declaration becomes canonical', () => {
    // Explicit TestBed.inject should stay stable until Angular resolves a declaration-local instance.
    rememberMockDeclarations(
      new Map([[TargetDirective, MockTargetDirective]]),
    );
    const seed = {
      echo: jasmine.createSpy(),
    };

    expect(rememberInjectedDeclaration(TargetDirective, seed)).toBe(
      seed,
    );
    expect(rememberInjectedDeclaration(TargetDirective, {})).toBe(
      seed,
    );

    // Once Angular resolves the local declaration instance, the seeded descriptors should be replayed
    // onto it and the local instance becomes the canonical result.
    const local: Partial<typeof seed> = {};
    expect(resolveMockDeclaration(TargetDirective, local)).toBe(
      local,
    );
    expect(local.echo).toBe(seed.echo);
    expect(rememberInjectedDeclaration(TargetDirective, {})).toBe(
      local,
    );
  });

  it('ignores mocked declarations whose source is not a class', () => {
    // Broken metadata should never create tracking state for arbitrary non-declaration tokens.
    const token: any = () => undefined;
    token.mockOf = 'broken';

    expect(rememberInjectedDeclaration(token, {})).toEqual({});
    expect(
      (TestBed as any).ngMocksInjectedDeclarations,
    ).toBeUndefined();
  });
});

describe('ng-mocks-injected-declarations:shared spies', () => {
  MockInstance.scope();

  it('uses the Jasmine factory after the original spy factory removes itself', () => {
    // The shared spread cannot select the root runner's Jasmine factory.
    @Directive({ selector: '[oneShot]', standalone: false })
    class OneShotDirective {
      public echo(): string {
        return 'original';
      }
    }

    @Component({ template: '<div oneShot></div>', standalone: false })
    class HostComponent {}

    const shared = spyOn(
      new OneShotDirective(),
      'echo',
    ).and.returnValue('provided');
    let calls = 0;
    ngMocks.autoSpy(() => {
      calls += 1;
      ngMocks.autoSpy('reset');
      return shared;
    });
    const echo = MockService(OneShotDirective).echo;
    TestBed.configureTestingModule({
      declarations: [HostComponent, MockDirective(OneShotDirective)],
      providers: [MockProvider(OneShotDirective, { echo })],
    });
    const seed = TestBed.inject(OneShotDirective);
    MockInstance(OneShotDirective, instance => {
      expect(instance.echo).not.toBe(shared);
      expect(instance.echo()).toBe('provided');
      ngMocks
        .stub<jasmine.Spy>(instance, 'echo')
        .and.returnValue('local');
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const local = ngMocks.get(
      ngMocks.find(fixture, OneShotDirective),
      OneShotDirective,
    );
    expect(local.echo()).toBe('local');
    expect(seed.echo).toBe(shared);
    expect(seed.echo()).toBe('provided');
    expect(calls).toBe(1);
  });
});
