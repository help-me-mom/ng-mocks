import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  MockComponent,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';
import { vi } from 'vitest';

class Api {
  public value?: string;

  public read(): string {
    return 'real';
  }

  public reset(): void {}
}

@Component({
  selector: 'child-api-14924',
  standalone: false,
  template: '',
})
class Child {
  public api = new Api();
}

@Component({
  standalone: false,
  template:
    '<child-api-14924></child-api-14924><child-api-14924></child-api-14924>',
})
class Parent {}

/**
 * Configuring a nested spy changes neither the method nor the API reference.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:nested spy', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('shares only the configured method with the rendered children', () => {
    MockInstance(Child, () => ({ api: MockService(Api) }));
    const seed = TestBed.inject(Child);
    vi.mocked(seed.api.read).mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(seed.api.read);
    expect(second.api.read()).toBe('updated');
    expect(seed.api.read).toHaveBeenCalledTimes(1);
    expect(first.api.reset).not.toBe(seed.api.reset);
    expect(first.api.reset).not.toBe(second.api.reset);
  });

  it('replays a spy configured directly on a plain API object', () => {
    MockInstance(Child, () => ({
      api: {
        read: vi.fn<Api['read']>(),
        reset: vi.fn<Api['reset']>(),
      },
    }));
    const seed = TestBed.inject(Child);
    vi.mocked(seed.api.read).mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(seed.api.read);
    expect(second.api.read()).toBe('updated');
    expect(seed.api.read).toHaveBeenCalledTimes(1);
    expect(first.api.reset).not.toBe(seed.api.reset);
    expect(first.api.reset).not.toBe(second.api.reset);
  });

  it('uses the spy installed on an existing API method after injection', () => {
    MockInstance(Child, () => ({
      api: { read: () => 'initial', reset: () => undefined },
    }));
    const seed = TestBed.inject(Child);
    const read = vi
      .spyOn(seed.api, 'read')
      .mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(read);
    expect(second.api.read()).toBe('updated');
    expect(read).toHaveBeenCalledTimes(1);
    expect(first.api.reset).not.toBe(second.api.reset);
  });

  it('keeps a spy installed on an inherited method local to this test', () => {
    MockInstance(Child, () => ({ api: new Api() }));
    const seed = TestBed.inject(Child);
    const read = vi
      .spyOn(seed.api, 'read')
      .mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(read);
    expect(second.api.read()).toBe('updated');
    expect(read).toHaveBeenCalledTimes(1);
    expect(first.api).not.toBe(second.api);
    expect(new Api().read()).toBe('real');
  });

  it('keeps the setter local when a getter is spied on after injection', () => {
    MockInstance(Child, () => {
      let value = 'initial';
      return {
        api: {
          read: () => value,
          reset: () => {
            value = 'initial';
          },
          get value() {
            return value;
          },
          set value(next: string) {
            value = next;
          },
        },
      };
    });
    const seed = TestBed.inject(Child);
    const read = vi
      .spyOn(seed.api, 'value', 'get')
      .mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    first.api.value = 'first';
    expect(first.api.read()).toBe('first');
    expect(second.api.read()).toBe('initial');
    expect(seed.api.read()).toBe('initial');
    expect(second.api.value).toBe('updated');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('shares only the edited spy on a fake service instance', () => {
    class FakeApi {
      public read = vi.fn<Api['read']>();
      public reset = vi.fn<Api['reset']>();
    }

    MockInstance(Child, () => ({ api: new FakeApi() }));
    const seed = TestBed.inject(Child);
    vi.mocked(seed.api.read).mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(seed.api.read);
    expect(second.api.read()).toBe('updated');
    expect(seed.api.read).toHaveBeenCalledTimes(1);
    expect(first.api.reset).not.toBe(seed.api.reset);
    expect(first.api.reset).not.toBe(second.api.reset);
  });

  it('replays a pre-existing spy configured through ngMocks.stub', () => {
    MockInstance(Child, () => ({
      api: {
        read: vi.fn<Api['read']>(),
        reset: vi.fn<Api['reset']>(),
      },
    }));
    const seed = TestBed.inject(Child);
    const read = ngMocks.stub<Api['read']>(seed.api, 'read');
    expect(read).toBe(seed.api.read);
    vi.mocked(read).mockReturnValue('updated');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read()).toBe('updated');
    expect(read).toHaveBeenCalledTimes(1);
    expect(first.api.reset).not.toBe(seed.api.reset);
  });
});
