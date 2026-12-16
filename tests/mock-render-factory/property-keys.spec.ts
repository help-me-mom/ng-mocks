import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

const first = Symbol('callback');
const second = Symbol('callback');

@Injectable()
class TargetService {
  public [first](): string {
    return 'default';
  }
}

describe('mock-render-factory:property-keys', () => {
  it('preserves a callable value selected by the string name of a numeric binding', () => {
    const keys: Array<0> = [0];
    const render = MockRenderFactory('', keys, { valueKeys: ['0'] });
    const params = { 0: () => 'initial' };
    const wrapper = render(params).componentInstance;

    // Both names refer to the same parameter, including after a write.
    expect(wrapper[0]).toBe(params[0]);
    const replacement = () => 'updated';
    wrapper[0] = replacement;
    expect(params[0]).toBe(replacement);
    expect(wrapper[0]).toBe(replacement);
  });

  it('retrieves a callback stub through a numeric binding and its parameter', () => {
    const keys: Array<0> = [0];
    const render = MockRenderFactory('', keys);
    const params: Record<number, () => string> = {
      0: () => 'initial',
    };
    const wrapper = render(params).componentInstance;
    const callback = () => 'replacement';
    ngMocks.stubMember(wrapper, 0, callback);

    expect(ngMocks.stub(params, 0)).toBe(callback);
    expect(ngMocks.stub(wrapper, 0)).toBe(callback);
    expect(wrapper[0]()).toBe('replacement');
  });

  it('discovers own symbol params without an explicit binding list', () => {
    const params = {
      [first]() {
        return this[second];
      },
      [second]: 'initial',
    };
    const wrapper = MockRender('', params).componentInstance;

    // Both symbols have the same description but represent different fields.
    expect(wrapper[first]()).toBe('initial');
    wrapper[second] = 'updated';
    expect(params[second]).toBe('updated');
    expect(wrapper[first]()).toBe('updated');

    wrapper[first] = () => 'replacement';
    expect(params[first]()).toBe('replacement');
    expect(wrapper[second]).toBe('updated');
  });

  it('discovers a prototype symbol method on an injected service without params', () => {
    TestBed.configureTestingModule({ providers: [TargetService] });
    const fixture = MockRender(TargetService);
    const wrapper = fixture.componentInstance;
    const service = fixture.point.componentInstance;

    expect(wrapper[first]()).toBe('default');
    wrapper[first] = () => 'replacement';
    expect(service[first]()).toBe('replacement');
    expect(new TargetService()[first]()).toBe('default');
  });

  it('proxies separate callbacks for symbol keys with the same description', () => {
    let receiver: object | undefined;
    const params = {
      [first]() {
        receiver = this;
        return 'first';
      },
      [second]: () => 'second',
    };
    const keys: Array<keyof typeof params> = [first, second];
    const factory = MockRenderFactory('', keys);
    const fixture = factory(params);
    const wrapper = fixture.componentInstance;
    const callback = wrapper[first];

    expect(wrapper[first]()).toBe('first');
    expect(receiver === params).toBe(true);
    expect(wrapper[second]()).toBe('second');
    expect(wrapper[first]).toBe(callback);

    wrapper[first] = () => 'replacement';
    expect(params[first]()).toBe('replacement');
    expect(wrapper[first]).not.toBe(callback);
    expect(wrapper[second]()).toBe('second');
  });

  it('forwards symbol method calls and writes to the injected service', () => {
    TestBed.configureTestingModule({ providers: [TargetService] });
    let receiver: object | undefined;
    const params = {
      [first]() {
        receiver = this;
        return 'initial';
      },
    };
    const keys: Array<keyof typeof params> = [first];
    const factory = MockRenderFactory(TargetService, keys);
    const fixture = factory(params);
    const wrapper = fixture.componentInstance;
    const service = fixture.point.componentInstance;

    expect(wrapper[first]()).toBe('initial');
    expect(receiver === service).toBe(true);

    wrapper[first] = () => 'replacement';
    expect(service[first]()).toBe('replacement');
    expect(params[first]()).toBe('initial');
  });
});
