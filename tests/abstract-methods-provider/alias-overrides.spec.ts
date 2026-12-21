import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Injectable()
abstract class LoggerInterface {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends LoggerInterface {}

let constructions = 0;

@Injectable()
class Logger implements LoggerPort {
  public constructor() {
    constructions += 1;
  }

  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

@NgModule({
  providers: [
    { provide: LoggerPort, useClass: Logger },
    { provide: LoggerInterface, useExisting: LoggerPort },
  ],
})
class TargetModule {}

@NgModule({
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * Mocked aliases could retain the imported class after a TestBed override or flush.
 * Check the current provider without calling its factory or reusing spies from the previous injector.
 */
describe('abstract-methods-provider:alias overrides', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('respects a bare TestBed class that replaces the imported implementation', () => {
    @Injectable()
    class ExtendedLogger extends Logger {
      public flush() {}
    }

    @NgModule({
      providers: [
        { provide: LoggerInterface, useExisting: Logger },
        { provide: Logger, useClass: ExtendedLogger },
      ],
    })
    class ExtendedModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(ExtendedModule)],
      providers: [Logger],
    });
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect('flush' in alias).toBe(false);
    expect(constructions).toBe(0);
    expect(ngMocks.get(Logger) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('respects a TestBed value override of an imported implementation', () => {
    const provided = { log: () => undefined };
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    TestBed.overrideProvider(LoggerPort, { useValue: provided });

    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    expect(ngMocks.get(LoggerPort)).toBe(provided);
    expect(constructions).toBe(0);
  });

  it('does not call an overriding factory to find the alias methods', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    TestBed.overrideProvider(LoggerPort, {
      useFactory: () => new Logger(),
      deps: [],
    });

    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof Logger).toBe(true);
    expect(constructions).toBe(1);
  });

  it('uses the current implementation after flushing TestBed', () => {
    @Injectable()
    class ReplacementLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    const original = ngMocks.get(LoggerInterface);
    original.log('first');
    expect('flush' in original).toBe(false);
    ngMocks.flushTestBed();

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ReplacementLogger },
      ],
    });
    const updated = ngMocks.get(LoggerInterface);
    expect('flush' in updated).toBe(true);
    expect(updated.log).not.toHaveBeenCalled();
    expect(original.log).toHaveBeenCalledWith('first');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ReplacementLogger).toBe(
      true,
    );
  });

  it('uses a newly supplied implementation after flushing TestBed', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
    });
    expect(ngMocks.get(LoggerInterface).log).toBeUndefined();
    ngMocks.flushTestBed();

    TestBed.configureTestingModule({
      providers: [{ provide: LoggerPort, useClass: Logger }],
    });
    const updated = ngMocks.get(LoggerInterface);
    updated.log('next');
    expect(updated.log).toHaveBeenCalledWith('next');
    expect(constructions).toBe(0);
  });
});
