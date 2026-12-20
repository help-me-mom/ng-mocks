import {
  forwardRef,
  Injectable,
  Injector,
  makeEnvironmentProviders,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Injectable()
abstract class LoggerInterface {
  public abstract log(message: string): void;
}

@Injectable()
abstract class LoggerPort extends LoggerInterface {}

@Injectable()
class Logger implements LoggerPort {
  public log(message: string) {
    return message;
  }
}

@NgModule({
  providers: [{ provide: LoggerInterface, useExisting: LoggerPort }],
})
class LoggingModule {}

/**
 * Resolving a forward reference again could change the class inside makeEnvironmentProviders.
 * Check that the alias retains the registered class's methods without a second read or construction.
 */
describe('abstract-methods-provider:environment providers', () => {
  it('uses the class registered by TestBed from an environment provider', () => {
    let constructions = 0;
    @Injectable()
    class ApplicationLogger extends Logger {
      public constructor() {
        super();
        constructions += 1;
      }

      public flush() {}
    }

    let reads = 0;
    let selected: typeof Logger = ApplicationLogger;
    const provider = {
      provide: LoggerPort,
      useClass: forwardRef(() => {
        reads += 1;
        return selected;
      }),
    };
    TestBed.configureTestingModule({
      imports: [MockModule(LoggingModule)],
      providers: [makeEnvironmentProviders([provider])],
    });
    // Let Angular register the class before the reference changes.
    ngMocks.get(Injector);
    const registered = reads;
    selected = Logger;
    const alias = ngMocks.get(LoggerInterface);

    expect('flush' in alias).toBe(true);
    expect(reads).toBe(registered);
    expect(constructions).toBe(0);
    expect(ngMocks.get(LoggerPort) instanceof ApplicationLogger).toBe(
      true,
    );
  });
});
