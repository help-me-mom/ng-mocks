import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
abstract class LoggerInterface {
  public abstract log(message: string): void;
}

@Injectable()
class Logger implements LoggerInterface {
  public lastMessage = '';

  public log(message: string): void {
    this.lastMessage = message;
  }
}

@NgModule({
  providers: [
    {
      provide: LoggerInterface,
      useClass: Logger,
    },
  ],
})
class TargetModule {}

const LOGGER = new InjectionToken<Logger>('LOGGER');

@NgModule({
  providers: [
    { provide: LoggerInterface, useClass: forwardRef(() => Logger) },
    { provide: LOGGER, useClass: forwardRef(() => Logger) },
  ],
})
class ForwardModule {}

describe('abstract-methods-provider', () => {
  beforeEach(() => MockBuilder().mock(TargetModule));

  it('provides a mock copy with an implemented abstract method', () => {
    const actual = ngMocks.get(LoggerInterface);
    expect(actual && actual.log).toBeDefined();
  });
});

describe('abstract-methods-provider:forward references', () => {
  it('copies methods from a forward-referenced implementation', async () => {
    await MockBuilder().mock(ForwardModule);

    const logger = ngMocks.get(LoggerInterface);
    expect(typeof logger.log).toBe('function');
    logger.log('test');
    expect(logger.log).toHaveBeenCalledWith('test');
  });

  it('mocks a forward-referenced class provided by a token', async () => {
    await MockBuilder().mock(ForwardModule);

    const logger = ngMocks.get(LOGGER);
    expect(typeof logger.log).toBe('function');
    logger.log('test');
    expect(logger.lastMessage).toBeUndefined();
  });

  it('uses the original recipe when its implementation is kept', async () => {
    await MockBuilder().mock(ForwardModule).keep(Logger);

    const logger = ngMocks.get(LOGGER);
    logger.log('test');
    expect(logger.lastMessage).toBe('test');
  });
});
