import { Injectable, NgModule } from '@angular/core';
import { jest } from '@jest/globals';
import { ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Injectable()
abstract class Store {
  public abstract read(): string;
  public abstract write(value: string): void;
}

@Injectable()
class LocalStore implements Store {
  public value = 'real';

  public read(): string {
    return this.value;
  }

  public write(value: string): void {
    this.value = value;
  }
}

@NgModule({ providers: [{ provide: Store, useClass: LocalStore }] })
class ImplementationModule {}

@NgModule({
  providers: [
    LocalStore,
    { provide: Store, useExisting: LocalStore },
  ],
})
class AliasModule {}

/**
 * A builder and a mock can come from different package entry points.
 * Check that partial overrides extend the implementation mock and that an
 * alias keeps its own customization across CommonJS and ESM.
 */
describe('package entries:partial providers', () => {
  afterEach(ngMocks.reset);

  it('extends the implementation mock from the CommonJS builder', async () => {
    await commonJs
      .MockBuilder(undefined, ImplementationModule)
      .mock(Store, {
        read: () => 'stub',
      });
    const store = ngMocks.get(Store);
    expect(store.read()).toBe('stub');
    store.write('test');

    expect(store.write).toHaveBeenCalledWith('test');
    expect(() => ngMocks.get(LocalStore)).toThrow();
  });

  it('keeps the alias mock independent of the target across entries', async () => {
    await commonJs.MockBuilder(undefined, AliasModule).mock(Store, {
      read: () => 'stub',
    });
    const store = ngMocks.get(Store);
    expect(store.read()).toBe('stub');
    store.write('test');

    expect(store.write).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LocalStore).write).not.toHaveBeenCalled();
  });

  it('returns a precise CommonJS override unchanged', async () => {
    const supplied = { read: () => 'stub' };
    await commonJs
      .MockBuilder(undefined, ImplementationModule)
      .mock(Store, supplied, { precise: true });

    expect(ngMocks.get(Store) === supplied).toBe(true);
    expect(ngMocks.get(Store).write).toBeUndefined();
  });
});
