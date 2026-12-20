import { Injectable, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends PageLogger {}

let constructions = 0;

@Injectable()
class Logger extends LoggerPort {
  public constructor() {
    super();
    constructions += 1;
  }

  public log(message: string) {
    return message;
  }
}

@Injectable()
class ApplicationLogger extends Logger {
  public flush() {}
}

/**
 * An alias from ngMocks.guts could lose its methods outside TestBed.
 * Check Injector.create with no parent, a local override and a target supplied only by the parent.
 * The alias must have independent spies without constructing the real class.
 */
describe('abstract-methods-provider:direct injector', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('uses the class registered in a parentless injector', () => {
    const metadata = ngMocks.guts(undefined, [
      { provide: PageLogger, useExisting: LoggerPort },
      { provide: LoggerPort, useClass: Logger },
    ]);
    const injector = Injector.create({
      providers: metadata.providers!,
    });
    const alias = injector.get(PageLogger);
    alias.log('message');
    expect(alias.log).toHaveBeenCalledWith('message');
    expect(injector.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('prefers the child implementation to the parent environment', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const metadata = ngMocks.guts(undefined, [
      { provide: PageLogger, useExisting: LoggerPort },
      { provide: LoggerPort, useClass: Logger },
    ]);
    const injector = Injector.create({
      providers: metadata.providers!,
      parent: ngMocks.get(Injector),
    });
    const alias = injector.get(PageLogger);
    expect('flush' in alias).toBe(false);
    alias.log('message');
    expect(alias.log).toHaveBeenCalledWith('message');
    expect(injector.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the parent class when the child only supplies the alias', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const metadata = ngMocks.guts(undefined, [
      { provide: PageLogger, useExisting: LoggerPort },
    ]);
    const injector = Injector.create({
      providers: metadata.providers!,
      parent: ngMocks.get(Injector),
    });
    const alias = injector.get(PageLogger);
    expect('flush' in alias).toBe(true);
    alias.log('message');
    expect(alias.log).toHaveBeenCalledWith('message');
    expect(constructions).toBe(0);
  });
});
