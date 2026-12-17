import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-param-getters',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ count }}',
})
class TargetComponent {
  @Input() public count = 0;
}

describe('mock-render-factory:param getters', () => {
  it('proxies a param named __ngMocks__source when stubbing a member', () => {
    const params = { __ngMocks__source: 'initial' };
    const wrapper = MockRender('', params).componentInstance;

    expect(wrapper.__ngMocks__source).toBe('initial');
    ngMocks.stubMember(wrapper, '__ngMocks__source', 'updated');
    expect(params.__ngMocks__source).toBe('updated');
    expect(wrapper.__ngMocks__source).toBe('updated');
  });

  it('stubs a callback locally without invoking the parameter accessors', () => {
    let reads = 0;
    let writes = 0;
    const params = {
      get callback() {
        reads += 1;
        return () => 'original';
      },
      set callback(_next: () => string) {
        writes += 1;
      },
    };
    const fixture = MockRender('{{ callback() }}', params, false);
    const wrapper = fixture.componentInstance;
    const stub = ngMocks.stub(wrapper, 'callback');

    expect(wrapper.callback).toBe(stub);
    expect(ngMocks.stub(wrapper, 'callback')).toBe(stub);
    expect(reads).toBe(0);
    expect(writes).toBe(0);
  });

  it('keeps the original parameter when copying its own binding back', () => {
    const read = () => 'original';
    const params = { read };
    const wrapper = MockRender('', params).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stub(params, wrapper);

    // A scheduled parameter can already have its own getter and setter.
    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
    expect(params.read).toBe(read);
  });

  it('does not copy a binding back onto the prototype that supplies it', () => {
    const parent = { count: 1 };
    const params: typeof parent = Object.create(parent);
    const wrapper = MockRenderFactory(
      '',
      [],
    )(params).componentInstance;
    const before = Object.getOwnPropertyDescriptor(parent, 'count');

    // Reading the wrapper after an invalid copy would recurse through the prototype.
    ngMocks.stub(parent, wrapper);
    expect(Object.getOwnPropertyDescriptor(parent, 'count')).toEqual(
      before,
    );
  });

  it('allows a copy when an intermediate prototype shadows the target', () => {
    const target = { count: 1 };
    const parent: typeof target = Object.create(target);
    parent.count = 2;
    const params: typeof target = Object.create(parent);
    const wrapper = MockRenderFactory(
      '',
      [],
    )(params).componentInstance;

    ngMocks.stub(target, wrapper);
    expect(target.count).toBe(2);
    target.count = 3;
    expect(params.count).toBe(3);
    expect(parent.count).toBe(2);
  });

  it('keeps the parameter when stubbing it with its own wrapper getter', () => {
    const params = { count: 1 };
    const wrapper = MockRender('', params).componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      wrapper,
      'count',
    )!.get!;
    const before = Object.getOwnPropertyDescriptor(params, 'count');

    // Installing this getter on params would make it read itself.
    expect(ngMocks.stubMember(params, 'count', getter, 'get')).toBe(
      getter,
    );
    expect(Object.getOwnPropertyDescriptor(params, 'count')).toEqual(
      before,
    );
  });

  it('keeps the parameter when stubbing it with a nested wrapper setter', () => {
    const render = MockRenderFactory('', ['count']);
    const params = { count: 1 };
    const first = render(params).componentInstance;
    const second = render(first).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      second,
      'count',
    )!.set!;
    const before = Object.getOwnPropertyDescriptor(params, 'count');

    // The setter still writes to params through the first wrapper.
    expect(ngMocks.stubMember(params, 'count', setter, 'set')).toBe(
      setter,
    );
    expect(Object.getOwnPropertyDescriptor(params, 'count')).toEqual(
      before,
    );
  });

  it('keeps a stub local after a parameter is replaced by its own proxy', () => {
    const params = { read: () => 'initial' };
    const wrapper = MockRender('', params).componentInstance;
    Object.defineProperty(
      params,
      'read',
      Object.getOwnPropertyDescriptor(wrapper, 'read')!,
    );

    const read = () => 'updated';
    ngMocks.stubMember(wrapper, 'read', read);
    expect(wrapper.read).toBe(read);
  });

  it('does not copy an indirect binding back onto its parameter', () => {
    const render = MockRenderFactory('', ['read']);
    const params = { read: () => 'original' };
    const first = render(params).componentInstance;
    const second = render(first).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');

    ngMocks.stub(params, second);
    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
  });

  it('does not copy a generated setter back after replacing the getter', () => {
    const params = { read: () => 'original' };
    const wrapper = MockRender('', params).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stubMember(wrapper, 'read', () => () => 'local', 'get');

    ngMocks.stub(params, wrapper);
    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
  });

  it('does not copy a generated getter back through a replaced setter', () => {
    const render = MockRenderFactory('', ['read']);
    const params = { read: () => 'original' };
    const first = render(params).componentInstance;
    const second = render(first).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stubMember(first, 'read', () => undefined, 'set');

    ngMocks.stub(params, second);
    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
  });

  it('reads an input getter once for each wrapper read', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    let reads = 0;
    const params = {
      get count() {
        return ++reads;
      },
    };
    const fixture = MockRender(TargetComponent, params, false);
    expect(reads).toBe(0);
    expect(fixture.componentInstance.count).toBe(1);
    expect(reads).toBe(1);
    expect(fixture.componentInstance.count).toBe(2);
    expect(reads).toBe(2);
  });

  it('wraps the callback returned by the first read and reuses it while unchanged', () => {
    let reads = 0;
    let receiver: object | undefined;
    const first = function (this: object) {
      receiver = this;
      return 'first';
    };
    const second = () => 'second';
    const params = {
      get callback() {
        reads += 1;
        return reads < 3 ? first : second;
      },
    };
    const fixture = MockRender('{{ callback() }}', params, false);
    const callback = fixture.componentInstance.callback;
    expect(callback.call(fixture.componentInstance)).toBe('first');
    expect(receiver === params).toBe(true);
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(fixture.componentInstance.callback()).toBe('second');
    expect(reads).toBe(3);
  });

  it('keeps callback cache entries separate from named params', () => {
    const params = {
      callback: () => 'initial',
      __ngMocks_callback: 'label',
      __ngMocks_callback__origin: 'source',
    };
    const fixture = MockRender('{{ callback() }}', params);
    const wrapper = fixture.componentInstance;

    expect(wrapper.callback()).toBe('initial');
    expect(wrapper.__ngMocks_callback).toBe('label');
    expect(wrapper.__ngMocks_callback__origin).toBe('source');

    wrapper.callback = () => 'updated';
    expect(params.callback()).toBe('updated');
    expect(wrapper.__ngMocks_callback).toBe('label');
    expect(wrapper.__ngMocks_callback__origin).toBe('source');
  });
});
