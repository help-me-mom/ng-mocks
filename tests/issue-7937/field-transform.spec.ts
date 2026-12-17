import { Component, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockInstance,
  MockPipe,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@Pipe({
  name: 'target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public transform = (value: string): string => value;

  public echo(): string {
    return 'real';
  }
}

@Component({
  selector: 'target-7937',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<span>{{ "test" | target }}</span>',
})
class TargetComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/7937
describe('issue-7937:field transform', () => {
  MockInstance.scope();

  it('shares the injected transform when MockInstance sets another method', () => {
    const pipe = MockPipe(TargetPipe);
    TestBed.configureTestingModule({
      declarations: [TargetComponent, pipe],
      providers: [{ provide: TargetPipe, useClass: pipe }],
    });
    MockInstance(TargetPipe, 'echo', () => 'configured');
    const seed = ngMocks.get(TargetPipe);

    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();
    const element = ngMocks.find(fixture, 'span');
    const local = ngMocks.get(element, TargetPipe);

    // MockPipe generates the transform during initialization because the field has no prototype method.
    expect(local).not.toBe(seed);
    expect(local.echo()).toBe('configured');
    expect(local.transform).toBe(seed.transform);
    expect(ngMocks.get(TargetPipe)).toBe(local);
  });

  it('keeps the injected getter when MockPipe supplies a transform', () => {
    const pipe = MockPipe(TargetPipe, () => 'declared');
    const partial = {
      get transform() {
        return (value: string) => `provided:${value}`;
      },
    };
    TestBed.configureTestingModule({
      declarations: [TargetComponent, pipe],
      providers: [MockProvider(TargetPipe, partial)],
    });
    const seed = ngMocks.get(TargetPipe);
    const descriptor = Object.getOwnPropertyDescriptor(
      partial,
      'transform',
    );
    expect(
      Object.getOwnPropertyDescriptor(seed, 'transform'),
    ).toEqual(descriptor);

    // Install the declared transform before the provider replaces it with a getter.
    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();
    const element = ngMocks.find(fixture, 'span');
    const local = ngMocks.get(element, TargetPipe);

    expect(ngMocks.formatText(element)).toBe('provided:test');
    expect(local).not.toBe(seed);
    expect(
      Object.getOwnPropertyDescriptor(local, 'transform'),
    ).toEqual(descriptor);
    expect(ngMocks.get(TargetPipe)).toBe(local);
  });
});
