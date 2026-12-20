import { InjectionToken, Injector } from '@angular/core';

import { MockProvider } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

class Logger {
  constructor(public label: string) {}
}

describe('MockProvider:static class', () => {
  it('passes a dependency list to a class in a standalone injector', () => {
    const provider = MockProvider(Logger, Logger, 'useClass', [
      LABEL,
    ]);
    const injector = Injector.create({
      providers: [{ provide: LABEL, useValue: 'log' }, provider],
    });

    expect(injector.get(Logger).label).toBe('log');
  });

  it('accepts an explicitly typed class without losing its dependency list', () => {
    const provider = MockProvider<Logger>(
      Logger,
      Logger,
      'useClass',
      [LABEL],
    );
    const injector = Injector.create({
      providers: [{ provide: LABEL, useValue: 'typed' }, provider],
    });

    expect(injector.get(Logger).label).toBe('typed');
  });

  it('preserves explicit dependencies alongside the multi flag', () => {
    const provider = MockProvider(Logger, Logger, 'useClass', {
      deps: [LABEL],
      multi: false,
    });
    const injector = Injector.create({
      providers: [{ provide: LABEL, useValue: 'entry' }, provider],
    });

    expect(injector.get(Logger).label).toBe('entry');
  });
});
