import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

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
