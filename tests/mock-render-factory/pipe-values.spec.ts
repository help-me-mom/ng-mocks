import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'readValue',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public current?: () => string;

  public transform(value: () => string): string {
    this.current = value;
    return value();
  }
}

describe('mock-render-factory:pipe values', () => {
  it('passes callable values to the pipe without changing their identity', () => {
    TestBed.configureTestingModule({ declarations: [TargetPipe] });
    const params = { $implicit: () => 'first' };
    const fixture = MockRender(TargetPipe, params);

    expect(fixture.componentInstance.$implicit).toBe(
      params.$implicit,
    );
    expect(fixture.point.componentInstance.current).toBe(
      params.$implicit,
    );
    expect(ngMocks.formatText(fixture)).toBe('first');

    params.$implicit = () => 'next';
    fixture.detectChanges();
    expect(fixture.point.componentInstance.current).toBe(
      params.$implicit,
    );
    expect(ngMocks.formatText(fixture)).toBe('next');
  });
});
