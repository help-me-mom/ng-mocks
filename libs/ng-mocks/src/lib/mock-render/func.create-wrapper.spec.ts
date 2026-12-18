import {
  Component,
  Directive,
  InjectionToken,
  Input,
  input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective } from '../mock-directive/mock-directive';
import { ngMocks } from '../mock-helper/mock-helper';

import funcCreateWrapper from './func.create-wrapper';
import funcInstallPropReader from './func.install-prop-reader';
import { MockRender } from './mock-render';
import { MockRenderFactory } from './mock-render-factory';

describe('funcCreateWrapper', () => {
  // Root tests need explicit signal metadata. The spread suite checks the
  // compiler-generated metadata in mock-render-metadata/host-signals.
  it('uses the direct signal when a matching host exposes the same input after a delayed registration', () => {
    @Directive({ selector: '[target]', standalone: true })
    class TargetDirective {
      @Input({ isSignal: true } as never)
      public readonly target = input('host');
    }

    @Directive({
      selector: '[target]',
      standalone: true,
      hostDirectives: [
        { directive: TargetDirective, inputs: ['target'] },
      ],
    })
    class SiblingDirective {}

    const render = MockRenderFactory(TargetDirective, undefined, {
      configureTestBed: false,
    });
    const mock = MockDirective(TargetDirective);
    TestBed.configureTestingModule({ imports: [SiblingDirective] });
    TestBed.configureTestingModule({ imports: [mock] });
    const fixture = render();
    expect(fixture.point.componentInstance).toBe(
      fixture.point.injector.get(mock),
    );
    expect(fixture.point.componentInstance.target()).toBeUndefined();
  });

  it('reads the new mock host when a sibling still exposes the original signal', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ isSignal: true } as never)
      public readonly value = input('original');
    }

    @Directive({
      selector: '[shared]',
      standalone: true,
      hostDirectives: [
        { directive: HostDirective, inputs: ['value: shared'] },
      ],
    })
    class SiblingDirective {}

    @Component({
      selector: 'target-switched-host',
      standalone: true,
      template: '',
      hostDirectives: [
        { directive: HostDirective, inputs: ['value: shared'] },
      ],
    })
    class TargetComponent {}

    const render = MockRenderFactory(TargetComponent, undefined, {
      configureTestBed: false,
    });
    const mock = MockDirective(HostDirective);
    // Both directives receive the binding. Only the component's host supplies its default.
    TestBed.configureTestingModule({
      imports: [TargetComponent, SiblingDirective],
    }).overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          { directive: mock, inputs: ['value: shared'] },
        ],
      },
    });
    const fixture = render();
    const host = fixture.point.injector.get(mock);
    expect(host.value()).toBeUndefined();
    fixture.componentRef.setInput('shared', 'next');
    fixture.detectChanges();
    expect(host.value()).toBe('next');
  });

  it('uses the exposed host signal without masking the component field', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ alias: 'original', isSignal: true } as never)
      public readonly count = input(7, { transform: Number });

      @Input({ isSignal: true } as never)
      public readonly size = input(3);

      @Input() public classic = 'classic';
    }

    @Component({
      selector: 'target-wrapper-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: HostDirective,
          inputs: ['original: total', 'size', 'classic'],
        },
      ],
    })
    class TargetComponent {
      public readonly count = 'own';
    }
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent, undefined, false);
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(fixture.componentInstance.count).toBe('own');
    expect(Reflect.get(fixture.componentInstance, 'total')).toBe(7);
    fixture.componentRef.setInput('total', '9');
    fixture.detectChanges();
    expect(host.count()).toBe(9);
    expect(host.size()).toBe(3);
    expect(host.classic).toBeNull();
  });

  it('keeps separate signal defaults when the wrapper and host share an input', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ isSignal: true } as never)
      public readonly size = input(3, { transform: Number });
    }

    @Component({
      selector: 'target-wrapper-shared',
      standalone: true,
      template: '',
      hostDirectives: [
        { directive: HostDirective, inputs: ['size'] },
      ],
    })
    class TargetComponent {
      @Input({ isSignal: true } as never)
      public readonly size = input('owner');
    }

    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent);
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(fixture.point.componentInstance.size()).toBe('owner');
    expect(host.size()).toBe(3);

    fixture.componentRef.setInput('size', '9');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.size()).toBe('9');
    expect(host.size()).toBe(9);
  });

  it('separates providers from view providers in the wrapper cache', () => {
    class TargetComponent {}

    const token = new InjectionToken<string>('cache-provider');
    const provider = { provide: token, useValue: 'value' };
    const meta = { selector: 'target-14998-scopes' };
    const providersWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      { providers: [provider], viewProviders: [] },
    );
    const viewProvidersWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      { providers: [], viewProviders: [provider] },
    );

    expect(viewProvidersWrapper).not.toBe(providersWrapper);
  });

  it('preserves boundaries between nonempty provider sections', () => {
    class TargetComponent {}

    const token = new InjectionToken<string>('cache-partition');
    const first = { provide: token, useValue: 'first' };
    const second = { provide: token, useValue: 'second' };
    const third = { provide: token, useValue: 'third' };
    const meta = { selector: 'target-14998-partition' };
    const firstWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      { providers: [first], viewProviders: [second, third] },
    );
    const secondWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      { providers: [first, second], viewProviders: [third] },
    );

    expect(secondWrapper).not.toBe(firstWrapper);
  });

  it('reuses a wrapper for the same binding and provider entries in fresh arrays', () => {
    class TargetComponent {}

    const token = new InjectionToken<string>('cache-reuse');
    const bindings = ['value'];
    const providers = [{ provide: token, useValue: 'provider' }];
    const viewProviders = [
      { provide: token, useValue: 'view-provider' },
    ];
    const meta = {
      inputs: ['value'],
      selector: 'target-14998-reuse',
    };
    const firstWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      bindings,
      { providers, viewProviders },
    );
    const secondWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [...bindings],
      {
        providers: [...providers],
        viewProviders: [...viewProviders],
      },
    );

    expect(secondWrapper).toBe(firstWrapper);
  });

  it('preserves provider identity and order in both cache sections', () => {
    class TargetComponent {}

    const token = new InjectionToken<string>('cache-identity');
    const first = { provide: token, useValue: 'first' };
    const second = { provide: token, useValue: 'second' };
    const meta = { selector: 'target-14998-identity' };
    const wrapper = funcCreateWrapper(TargetComponent, meta, [], {
      providers: [first, second],
      viewProviders: [first, second],
    });
    const providerIdentity = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      {
        providers: [{ ...first }, second],
        viewProviders: [first, second],
      },
    );
    const viewProviderIdentity = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      {
        providers: [first, second],
        viewProviders: [{ ...first }, second],
      },
    );
    const providerOrder = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      {
        providers: [second, first],
        viewProviders: [first, second],
      },
    );
    const viewProviderOrder = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      {
        providers: [first, second],
        viewProviders: [second, first],
      },
    );

    expect(providerIdentity).not.toBe(wrapper);
    expect(viewProviderIdentity).not.toBe(wrapper);
    expect(providerOrder).not.toBe(wrapper);
    expect(viewProviderOrder).not.toBe(wrapper);
  });

  it('keeps default binding markers separate from empty provider sections', () => {
    class TargetComponent {}

    const meta = {
      inputs: ['value'],
      selector: 'target-14998-defaults',
    };
    const DefaultWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      undefined,
      { providers: [], viewProviders: [] },
    );
    const nullWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      null,
      { providers: [], viewProviders: [] },
    );
    const EmptyWrapper = funcCreateWrapper(
      TargetComponent,
      meta,
      [],
      { viewProviders: [] },
    );
    const defaults: { value?: string | null } = new DefaultWrapper();
    const empty: { value?: string | null } = new EmptyWrapper();

    expect(nullWrapper).toBe(DefaultWrapper);
    expect(EmptyWrapper).not.toBe(DefaultWrapper);
    expect(defaults.value).toBeNull();
    expect(empty.value).toBeUndefined();
  });

  it('accepts a missing signal query before the view is available', () => {
    class TargetComponent {}
    const inputs = [{ name: 'value', isSignal: true }];
    const Wrapper = funcCreateWrapper(
      TargetComponent,
      { inputs, selector: 'target-missing-query' },
      undefined,
      {},
    );
    // A rendered fixture always has its query target. Exercise the generated setter directly.
    const instance = new Wrapper();
    instance.__ngMocksSignalTarget = undefined;
    expect(instance.value).toBeNull();
    instance.value = 'explicit';
    expect(instance.value).toBe('explicit');
  });

  it('uses signal defaults until the wrapper input is changed', () => {
    class TargetComponent {}

    const transform = (value: string) => `${value}-transformed`;
    const signalNode: any = {
      applyValueToInputSignal: () => undefined,
      transformFn: transform,
    };
    const targetInput = () => 'signal-default';
    Object.defineProperty(targetInput, Symbol('empty'), {
      value: null,
    });
    Object.defineProperty(targetInput, Symbol('primitive'), {
      value: () => undefined,
    });
    Object.defineProperty(targetInput, Symbol('no-transform'), {
      value: { applyValueToInputSignal: () => undefined },
    });
    Object.defineProperty(targetInput, Symbol('no-apply'), {
      value: {
        applyValueToInputSignal: null,
        transformFn: transform,
      },
    });
    Object.defineProperty(targetInput, Symbol('signal'), {
      value: signalNode,
    });

    const Wrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          {
            alias: 'publicValue',
            isSignal: true,
            name: 'value',
          },
        ],
        selector: 'target-11101-default',
      } as any,
      undefined,
      {},
    );
    const instance: any = new Wrapper();
    instance.__ngMocksPoint = { value: targetInput };

    expect(instance.publicValue).toEqual('signal-default');
    expect(instance.value).toEqual('signal-default');
    expect(signalNode.transformFn('signal-default')).toEqual(
      'signal-default',
    );
    expect(signalNode.transformFn).toBe(transform);

    instance.publicValue = 'updated';
    expect(instance.publicValue).toEqual('updated');
    expect(instance.value).toEqual('updated');

    instance.value = 'original-name';
    expect(instance.publicValue).toEqual('original-name');
    expect(instance.__ngMocksPoint.value).toBe(targetInput);
  });

  it('reserves public input names while preserving ordinary input mirrors', () => {
    class TargetComponent {}

    const Wrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          {
            alias: 'publicValue',
            isSignal: true,
            name: 'value',
          },
          {
            alias: 'otherValue',
            isSignal: true,
            name: 'publicValue',
          },
          'classic:publicClassic',
        ],
        selector: 'target-14894-collision',
      } as any,
      undefined,
      {},
    );
    const instance: any = new Wrapper();
    const target = { classic: 'classic-default' };
    funcInstallPropReader(instance, target, []);

    instance.publicValue = 'first';
    instance.otherValue = 'second';
    expect(instance.value).toEqual('first');
    expect(instance.publicValue).toEqual('first');
    expect(instance.otherValue).toEqual('second');

    instance.value = 'updated';
    expect(instance.publicValue).toEqual('updated');
    expect(instance.otherValue).toEqual('second');

    expect(instance.classic).toEqual('classic-default');
    instance.classic = 'classic-updated';
    expect(target.classic).toEqual('classic-updated');
    expect(instance.publicClassic).toBeNull();
  });

  it('keeps explicit params and empty binding lists independent of original input names', () => {
    class TargetComponent {}

    const BoundWrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          {
            alias: 'publicValue',
            isSignal: true,
            name: 'value',
          },
        ],
        selector: 'target-14894-explicit',
      } as any,
      ['publicValue'],
      {},
    );
    const bound: any = new BoundWrapper();
    const params = { publicValue: 'initial' };
    funcInstallPropReader(
      bound,
      params,
      ['publicValue'],
      false,
      BoundWrapper.inputBindings,
    );

    expect(bound.publicValue).toEqual('initial');
    expect(
      Object.getOwnPropertyDescriptor(bound, 'value'),
    ).toBeUndefined();
    bound.publicValue = 'updated';
    expect(params.publicValue).toEqual('updated');
    params.publicValue = 'from-params';
    expect(bound.publicValue).toEqual('from-params');

    const UnboundWrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          {
            alias: 'publicValue',
            isSignal: true,
            name: 'value',
          },
        ],
        selector: 'target-14894-explicit',
      } as any,
      [],
      {},
    );
    const unbound: any = new UnboundWrapper();

    expect(
      Object.getOwnPropertyDescriptor(unbound, 'value'),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(unbound, 'publicValue'),
    ).toBeUndefined();
  });

  it('keeps the null binding for required signal inputs', () => {
    class TargetComponent {}

    const signalNode = {
      applyValueToInputSignal: () => undefined,
      transformFn: undefined,
    };
    const targetInput = () => {
      throw new Error('Required signal has no value');
    };
    Object.defineProperty(targetInput, Symbol('signal'), {
      value: signalNode,
    });

    const Wrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          {
            isSignal: true,
            name: 'required',
            required: true,
          },
        ],
        selector: 'target-11101-required',
      } as any,
      undefined,
      {},
    );
    const instance: any = new Wrapper();
    instance.__ngMocksPoint = { required: targetInput };

    expect(instance.required).toBeNull();
    expect(instance.required).toBeNull();
  });

  it('keeps the first signal query when host metadata repeats an exposure', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ isSignal: true } as never)
      public readonly count = input(7);
    }

    class TargetComponent {}

    const exposure = {
      directive: HostDirective,
      inputs: ['count: total'],
    };
    const Wrapper = funcCreateWrapper(
      TargetComponent,
      {
        selector: 'target-repeated-host',
        hostDirectives: [exposure, exposure],
      },
      undefined,
      {},
    );
    const instance = new Wrapper();
    instance.__ngMocksHost0 = TestBed.runInInjectionContext(
      () => new HostDirective(),
    );

    expect(instance.total).toBe(7);
  });

  it('waits for the host directive query before reading its signal default', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ isSignal: true } as never)
      public readonly count = input(7);
    }

    class TargetComponent {}

    const Wrapper = funcCreateWrapper(
      TargetComponent,
      {
        selector: 'target-wrapper-host-query',
        hostDirectives: [
          { directive: HostDirective, inputs: ['count: total'] },
        ],
      },
      undefined,
      {},
    );
    // Angular assigns the static view query after constructing the wrapper.
    const instance = new Wrapper();
    expect(instance.total).toBeNull();
    instance.__ngMocksHost0 = TestBed.runInInjectionContext(
      () => new HostDirective(),
    );
    expect(instance.total).toBe(7);
  });

  it('waits until the rendered signal input is available', () => {
    class TargetComponent {}

    const Wrapper: any = funcCreateWrapper(
      TargetComponent,
      {
        inputs: [
          { isSignal: true, name: 'missing' },
          { isSignal: true, name: 'notSignal' },
        ],
        selector: 'target-11101-missing',
      } as any,
      undefined,
      {},
    );
    const instance: any = new Wrapper();

    expect(instance.missing).toBeNull();

    instance.__ngMocksPoint = {
      missing: () => 'missing-node',
      notSignal: null,
    };
    expect(instance.missing).toBeNull();
    expect(instance.notSignal).toBeNull();
  });
});
