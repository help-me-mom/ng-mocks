import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockService, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-14924-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Child {
  public plain = '';

  public echo() {
    return 'real';
  }
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:reset', () => {
  it('replays a method on the same useValue mock after a reset', () => {
    const child = MockComponent(Child);
    const seed = new child();
    const config = {
      declarations: [child],
      providers: [{ provide: Child, useValue: seed }],
    };
    TestBed.configureTestingModule(config);
    const echo = () => 'configured';
    ngMocks.stub(ngMocks.get(Child), { echo });
    const first = TestBed.createComponent(child).componentInstance;
    expect(first.echo).toBe(echo);

    // The provider keeps the configured method across TestBed resets.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(config);
    expect(ngMocks.get(Child)).toBe(seed);
    const second = TestBed.createComponent(child).componentInstance;
    expect(second).not.toBe(first);
    expect(second.echo).toBe(echo);
    expect(second.echo()).toBe('configured');
  });

  it('keeps a supplied MockService method when the rendered child has a default', () => {
    const child = MockComponent(Child);
    const seed = MockService(Child, { echo: () => 'configured' });
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      TestBed.configureTestingModule({
        declarations: [child],
        providers: [{ provide: Child, useValue: seed }],
      });
      expect(ngMocks.get(Child)).toBe(seed);
      const local = TestBed.createComponent(child).componentInstance;
      expect(local.echo).toBe(seed.echo);
      expect(local.echo()).toBe('configured');
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('keeps a method assigned directly to a useValue mock ahead of a later default', () => {
    const child = MockComponent(Child);
    const seed = new child();
    const echo = () => 'configured';
    seed.echo = echo;
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      const config = {
        declarations: [child],
        providers: [{ provide: Child, useValue: seed }],
      };
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child)).toBe(seed);
      const first = TestBed.createComponent(child).componentInstance;
      expect(first.echo).toBe(echo);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child)).toBe(seed);
      const second = TestBed.createComponent(child).componentInstance;
      expect(second.echo).toBe(echo);
      expect(second.echo()).toBe('configured');
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('keeps each default callback local when the useValue mock survives a reset', () => {
    ngMocks.defaultMock(Child, instance => ({
      echo: () => instance.plain,
    }));
    try {
      const child = MockComponent(Child);
      // The same default runs on the provider before TestBed creates either child.
      const seed = new child();
      seed.plain = 'injected';
      const config = {
        declarations: [child],
        providers: [{ provide: Child, useValue: seed }],
      };
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child)).toBe(seed);
      const first = TestBed.createComponent(child).componentInstance;
      first.plain = 'first';
      expect(first.echo()).toBe('first');
      expect(seed.echo()).toBe('injected');

      TestBed.resetTestingModule();
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child)).toBe(seed);
      const second = TestBed.createComponent(child).componentInstance;
      second.plain = 'second';
      expect(second.echo()).toBe('second');
      expect(seed.echo()).toBe('injected');
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('keeps a preconfigured useValue spy ahead of a default mock after a reset', () => {
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      const child = MockComponent(Child);
      const seed = new child();
      const echo = ngMocks.stub<Child['echo']>(
        { echo: () => 'real' },
        'echo',
      );
      // The provider already has the explicit spy when TestBed first returns it.
      ngMocks.stub(seed, { echo });
      const config = {
        declarations: [child],
        providers: [{ provide: Child, useValue: seed }],
      };
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child).echo).toBe(echo);
      const first = TestBed.createComponent(child).componentInstance;
      expect(first.echo).toBe(echo);
      expect(first.echo()).toBeUndefined();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule(config);
      expect(ngMocks.get(Child)).toBe(seed);
      const second = TestBed.createComponent(child).componentInstance;
      expect(second).not.toBe(first);
      expect(second.echo).toBe(echo);
      expect(second.echo()).toBeUndefined();
    } finally {
      ngMocks.defaultMock(Child);
    }
  });
});
