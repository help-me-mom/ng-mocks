import { CommonModule } from '@angular/common';
import { importProvidersFrom, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

/**
 * An environment provider group can replace a token after MockBuilder has compiled the module.
 * A reset must restore the original value even when the builder configuration has not changed.
 */
describe('ngMocks.faster:late environment providers', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores a provider replaced by an imported provider group', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    await builder;
    TestBed.configureTestingModule({
      providers: [
        importProvidersFrom({
          ngModule: CommonModule,
          providers: [{ provide: mode, useValue: 'later' }],
        }),
      ],
    });
    expect(ngMocks.get(mode)).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(mode)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      'ngMocks.faster has zero effect due to changes in testing module between runs',
    );
  });
});
