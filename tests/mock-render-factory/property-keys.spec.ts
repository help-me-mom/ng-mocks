import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRenderFactory } from 'ng-mocks';

const first = Symbol('callback');
const second = Symbol('callback');

@Injectable()
class TargetService {
  public [first](): string {
    return 'default';
  }
}

describe('mock-render-factory:property-keys', () => {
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
