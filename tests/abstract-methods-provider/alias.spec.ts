import { forwardRef, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockModule,
  ngMocks,
} from 'ng-mocks';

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
    Logger,
    { provide: LoggerInterface, useExisting: Logger },
  ],
})
class TargetModule {}

@NgModule({
  providers: [
    {
      provide: LoggerInterface,
      useExisting: forwardRef(() => Logger),
    },
    Logger,
  ],
})
class ForwardModule {}

@NgModule({
  providers: [{ provide: LoggerInterface, useClass: Logger }],
})
class ImplementationModule {}

describe('abstract-methods-provider:alias', () => {
  MockInstance.scope();

  it('supplies abstract methods on the independent class mock', async () => {
    await MockBuilder().mock(TargetModule);
    const alias = ngMocks.get(LoggerInterface);
    const logger = ngMocks.get(Logger);

    // A mocked class provider has its own spies, even when it uses an alias.
    expect(alias instanceof LoggerInterface).toBe(true);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(logger.log).not.toHaveBeenCalled();
    expect(logger.lastMessage).toBeUndefined();
  });

  it('uses the methods of a forwarded implementation registered after its alias', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ForwardModule)],
    });
    const alias = ngMocks.get(LoggerInterface);
    const logger = ngMocks.get(Logger);

    expect(alias instanceof LoggerInterface).toBe(true);
    alias.log('test');
    expect(alias.log).toHaveBeenCalledWith('test');
    expect(logger.log).not.toHaveBeenCalled();
    expect(logger.lastMessage).toBeUndefined();
  });

  it('supplies abstract methods for an explicitly mocked module dependency', async () => {
    await MockBuilder(undefined, TargetModule).mock(LoggerInterface);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(Logger).log).not.toHaveBeenCalled();
  });

  it('supplies abstract methods for an explicitly mocked useClass provider', async () => {
    await MockBuilder(undefined, ImplementationModule).mock(
      LoggerInterface,
    );
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(() => ngMocks.get(Logger)).toThrow();
  });

  it('supplies abstract methods for an explicitly mocked forwarded alias', async () => {
    await MockBuilder(undefined, ForwardModule).mock(LoggerInterface);
    const alias = ngMocks.get(LoggerInterface);
    alias.log('test');

    expect(alias.log).toHaveBeenCalledWith('test');
    expect(ngMocks.get(Logger).log).not.toHaveBeenCalled();
  });

  it('customizes only the alias method', async () => {
    let message = '';
    MockInstance(LoggerInterface, 'log', (value: string) => {
      message = value;
    });
    await MockBuilder().mock(TargetModule);
    ngMocks.get(LoggerInterface).log('custom');

    expect(message).toBe('custom');
    expect(ngMocks.get(Logger).log).not.toHaveBeenCalled();
  });

  it('shares the implementation mock when the alias is kept', async () => {
    await MockBuilder(LoggerInterface, TargetModule);
    const alias = ngMocks.get(LoggerInterface);
    const logger = ngMocks.get(Logger);

    expect(alias).toBe(logger);
    alias.log('test');
    expect(logger.log).toHaveBeenCalledWith('test');
    expect(logger.lastMessage).toBeUndefined();
  });

  it('keeps an explicit alias override separate from its target', async () => {
    const supplied = new Logger();
    await MockBuilder()
      .mock(TargetModule)
      .provide({ provide: LoggerInterface, useValue: supplied });

    expect(ngMocks.get(LoggerInterface)).toBe(supplied);
    expect(ngMocks.get(Logger)).not.toBe(supplied);
  });
});
