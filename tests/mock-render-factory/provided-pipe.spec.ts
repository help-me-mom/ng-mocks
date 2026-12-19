import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockPipe, MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'readValue',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public current?: string;

  public transform(value: string): string {
    this.current = value;
    return value;
  }
}

describe('mock-render-factory:provided pipe', () => {
  afterEach(ngMocks.reset);

  it('finds the directly rendered mock beside a provided source pipe', () => {
    const mock = MockPipe(TargetPipe, value => 'mock:' + value);
    const provided = new TargetPipe();
    TestBed.configureTestingModule({
      declarations: [mock],
      providers: [{ provide: TargetPipe, useValue: provided }],
    });

    const fixture = MockRender(mock, { $implicit: 'first' });
    expect(ngMocks.formatText(fixture)).toBe('mock:first');
    expect(
      isMockOf(fixture.point.componentInstance, TargetPipe, 'p'),
    ).toBe(true);
    expect(fixture.point.componentInstance).not.toBe(provided);
    expect(provided.current).toBeUndefined();
  });

  it('exposes the pipe used by the template without constructing its injectable sibling', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      declarations: [TargetPipe],
      providers: [
        {
          provide: TargetPipe,
          useFactory: () => {
            calls += 1;
            return new TargetPipe();
          },
        },
      ],
    });
    const params = { $implicit: 'first' };
    const fixture = MockRender(TargetPipe, params);
    const rendered = fixture.point.componentInstance;
    expect(ngMocks.formatText(fixture)).toBe('first');
    expect(rendered.current).toBe('first');
    expect(calls).toBe(0);

    params.$implicit = 'next';
    fixture.detectChanges();
    expect(fixture.point.componentInstance).toBe(rendered);
    expect(rendered.current).toBe('next');
    expect(ngMocks.get(TargetPipe)).not.toBe(rendered);
    expect(calls).toBe(1);
  });

  it('renders the wrapper provider for a pipe without an implicit value', () => {
    const provided = new TargetPipe();
    const fixture = MockRender(TargetPipe, null, {
      providers: [{ provide: TargetPipe, useValue: provided }],
    });

    expect(fixture.point.componentInstance).toBe(provided);
    expect(provided.current).toBeUndefined();
    expect(() => ngMocks.get(TargetPipe)).toThrow();
  });

  it('returns the injectable pipe without an implicit value', () => {
    const provided = new TargetPipe();
    TestBed.configureTestingModule({
      declarations: [TargetPipe],
      providers: [{ provide: TargetPipe, useValue: provided }],
    });
    expect(MockRender(TargetPipe).point.componentInstance).toBe(
      provided,
    );
    expect(provided.current).toBeUndefined();
  });
});
