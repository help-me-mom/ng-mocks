import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockInstance, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Component({
  selector: 'entry-child',
  template: '',
  standalone: false,
})
class Child {
  public field = '';

  public read(): string {
    return 'real';
  }
}

@Component({
  template: '<entry-child></entry-child>',
  standalone: false,
})
class Parent {}

describe('package entries:injected settings', () => {
  MockInstance.scope();
  afterEach(() => ngMocks.autoSpy('reset'));

  it('keeps the private factory key of a CommonJS mock when ESM installs the spy', () => {
    ngMocks.autoSpy(() => {
      const key = {};
      const rows = new Map([[key, 'initial']]);
      return Object.assign(() => rows.get(key), { rows });
    });
    const child = commonJs.MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      instance.field = instance.read();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const instance = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(instance.field).toBe('initial');
    expect(seed.read()).toBe('initial');
  });
});
