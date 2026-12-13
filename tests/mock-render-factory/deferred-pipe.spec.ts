import {
  Pipe,
  PipeTransform,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'echo', standalone: false })
class EchoPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

describe('mock-render-factory:deferred-pipe', () => {
  // Zone.js is present in some runners and emits NG0914 in zoneless mode.
  ngMocks.ignoreOnConsole('warn');

  it('defers reading the pipe parameter until detection', () => {
    TestBed.configureTestingModule({
      declarations: [EchoPipe],
      providers: [provideZonelessChangeDetection()],
    });
    let current: string | undefined;
    const params = {
      get $implicit(): string {
        if (current === undefined) {
          throw new Error('parameter read before initialization');
        }
        return current;
      },
      set $implicit(value: string) {
        current = value;
      },
    };
    const fixture = MockRender(EchoPipe, params, false);
    params.$implicit = 'ready';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('ready');
  });
});
