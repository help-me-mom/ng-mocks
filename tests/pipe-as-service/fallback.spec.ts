import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockPipe } from 'ng-mocks';

@Pipe({
  name: 'lookup',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LookupPipe implements PipeTransform {
  public transform(value: string): string {
    return 'real:' + value;
  }
}

describe('pipe-as-service:missing provider fallbacks', () => {
  it('returns each caller fallback on a non-provided pipe', () => {
    const mock = MockPipe(LookupPipe, () => 'configured');
    TestBed.configureTestingModule({ declarations: [mock] });
    const first = { transform: () => 'a' };
    const second = { transform: () => 'b' };
    expect(TestBed.inject(LookupPipe, first)).toBe(first);
    expect(TestBed.inject(LookupPipe, second)).toBe(second);
    expect(new mock().transform('x')).toBe('configured');
  });

  it('does not silently supply a missing provider on a required lookup', () => {
    const mock = MockPipe(LookupPipe, () => 'configured');
    TestBed.configureTestingModule({ declarations: [mock] });
    const fallback = { transform: () => 'x' };
    expect(TestBed.inject(LookupPipe, fallback)).toBe(fallback);
    expect(() => TestBed.inject(LookupPipe)).toThrow();
  });
});
