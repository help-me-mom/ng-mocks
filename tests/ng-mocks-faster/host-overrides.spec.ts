import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class Host {
  @Input('original') public value = '';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

@Directive({
  selector: '[hostOwner]',
  standalone: true,
  hostDirectives: [
    {
      directive: Host,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
})
class Owner {}

/**
 * The builder applies its own host directive override when it mocks the host.
 * Check that this override preserves the compiled module and the exposed input.
 */
describe('ngMocks.faster:host overrides', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses the testing module after the builder applies its own host override', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner)
      .mock(Host)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    TestBed.resetTestingModule();
    await builder;

    expect(compilations).toBe(1);
    const fixture = MockRender(
      '<div hostOwner exposed="bound"></div>',
    );
    const host = ngMocks.findInstance(fixture, Host);
    expect(isMockOf(host, Host)).toBe(true);
    expect(host.value).toBe('bound');
  });
});
