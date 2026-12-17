import { Component, forwardRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getIvyDirectives } from '../mock-helper/func.parse-provider-tokens-directives';

import { IvyScope } from './ng-mocks-ivy-scope';
import {
  getObservedProviders,
  observeAliases,
  resetAliases,
} from './ng-mocks-provider-aliases';

// The root compiler has separate provider resolvers. The spread cases in
// tests/ng-mocks-find-instance-token/view-providers exercise the combined resolver on early Ivy.
describe('ng-mocks-provider-aliases:combined resolver', () => {
  afterEach(resetAliases);

  it('leaves a compiled definition without decorator metadata alone', () => {
    let calls = 0;
    class Compiled {
      public static ɵcmp = {
        type: Compiled,
        template: '',
        providersResolver: () => {
          calls += 1;
        },
      };
    }

    observeAliases(Compiled);
    Compiled.ɵcmp.providersResolver();
    expect(calls).toBe(1);
    expect(
      getObservedProviders(Compiled.ɵcmp, Compiled, true, 0, 0),
    ).toBeUndefined();
  });

  it('delegates an unchanged private list to the original resolver', () => {
    @Component({
      template: '',
      viewProviders: [{ provide: 'value', useValue: false }],
    })
    class Target {}

    const definition = (Target as typeof Target & { ɵcmp: IvyScope })
      .ɵcmp;
    definition.viewProvidersResolver = undefined;
    let calls = 0;
    definition.providersResolver = () => {
      calls += 1;
    };

    TestBed.configureTestingModule({ imports: [Target] });
    observeAliases(Target);
    TestBed.createComponent(Target);
    expect(calls).toBe(1);
  });

  it('prepares private aliases only when Angular registers the host', () => {
    const recipe = {
      provide: 'alias',
      useExisting: forwardRef(() => 'source'),
    };
    @Component({ template: '', viewProviders: [recipe] })
    class Target {}

    TestBed.configureTestingModule({ imports: [Target] });
    const definition = (Target as typeof Target & { ɵcmp: IvyScope })
      .ɵcmp;
    definition.viewProvidersResolver = undefined;
    expect(
      getObservedProviders(definition, Target, true, 0, 0),
    ).toBeUndefined();

    const fixture = TestBed.createComponent(Target);
    const { view, node } = getIvyDirectives(fixture.debugElement)!;
    const privateList = getObservedProviders(
      view![1],
      Target,
      true,
      0,
      node.directiveStart,
    );
    expect(privateList?.length).toBe(1);
    expect(privateList?.[0]).not.toBe(recipe);
    expect(
      getObservedProviders(
        view![1],
        Target,
        false,
        0,
        node.directiveStart,
      ),
    ).toEqual([]);
  });

  it('preserves public providers while observing private aliases', () => {
    const publicValue = { provide: 'source', useValue: false };
    @Component({
      template: '',
      providers: [publicValue],
      viewProviders: [{ provide: 'alias', useExisting: 'source' }],
    })
    class Target {}

    TestBed.configureTestingModule({ imports: [Target] });
    const definition = (Target as typeof Target & { ɵcmp: IvyScope })
      .ɵcmp;
    definition.viewProvidersResolver = undefined;
    const fixture = TestBed.createComponent(Target);

    expect(fixture.debugElement.injector.get('source')).toBe(false);
    const { view, node } = getIvyDirectives(fixture.debugElement)!;
    expect(
      getObservedProviders(
        view![1],
        Target,
        false,
        0,
        node.directiveStart,
      ),
    ).toEqual([publicValue]);
  });
});
