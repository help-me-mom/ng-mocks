import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockRenderFactory, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Component({
  selector: '.metadata-card',
  standalone: false,
  template: '{{ label }}',
})
class ClassComponent {
  @Input() public label = '';
}

describe('package entries:generated selectors', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
  });

  it('shares the generated selector across wrappers with different bindings', () => {
    const unbound = MockRenderFactory(ClassComponent, []);
    const bound = commonJs.MockRenderFactory(ClassComponent, [
      'label',
    ]);
    unbound.configureTestBed();
    bound.configureTestBed();

    expect(ngMocks.formatText(unbound())).toBe('');
    expect(ngMocks.formatText(bound({ label: 'bound' }))).toBe(
      'bound',
    );
  });

  it('reinstalls the selector for a cached ESM wrapper after reset', () => {
    const esm = MockRenderFactory(ClassComponent);
    expect(ngMocks.formatText(esm({ label: 'first' }))).toBe('first');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const cjs = commonJs.MockRenderFactory(ClassComponent);
    expect(cjs.declaration).toBe(esm.declaration);
    const fixture = cjs({ label: 'second' });
    expect(
      fixture.point.componentInstance instanceof ClassComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('second');
  });
});
