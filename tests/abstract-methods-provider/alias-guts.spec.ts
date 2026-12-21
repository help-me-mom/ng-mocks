import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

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

@NgModule({ providers: [{ provide: LoggerPort, useClass: Logger }] })
class LoggerModule {}

@NgModule({
  imports: [LoggerModule],
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class ConsumerModule {}

/**
 * Aliases in ngMocks.guts could lose the methods of a class supplied directly or through an import.
 * Check that a later TestBed provider supplies the methods without constructing the target.
 */
describe('abstract-methods-provider:alias guts', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('uses the declared implementation in the providers supplied to guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [
        { provide: LoggerInterface, useExisting: LoggerPort },
        { provide: LoggerPort, useClass: Logger },
      ]),
    );
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('resolves an alias through the module imports in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [ConsumerModule]),
    );
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LoggerPort).log).not.toHaveBeenCalled();
    expect(constructions).toBe(0);
  });

  it('uses the later TestBed provider after guts supplies the alias', () => {
    @Injectable()
    class ApplicationLogger extends Logger {
      public flush() {}
    }

    TestBed.configureTestingModule(
      ngMocks.guts(undefined, TargetModule),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerPort, useClass: ApplicationLogger },
      ],
    });
    const alias = ngMocks.get(LoggerInterface);
    expect('flush' in alias).toBe(true);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });
});
