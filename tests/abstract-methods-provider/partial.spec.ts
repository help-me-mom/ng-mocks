import { Injectable, NgModule } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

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

describe('abstract-methods-provider:partial', () => {
  it('extends the implementation mock with the supplied method', async () => {
    await MockBuilder(undefined, ImplementationModule).mock(Store, {
      read: () => 'stub',
    });
    const store = ngMocks.get(Store);
    expect(store.read()).toBe('stub');
    store.write('test');

    expect(store.write).toHaveBeenCalledWith('test');
    expect(() => ngMocks.get(LocalStore)).toThrow();
  });

  it('extends the alias mock independently of the target', async () => {
    await MockBuilder(undefined, AliasModule).mock(Store, {
      read: () => 'stub',
    });
    const store = ngMocks.get(Store);
    expect(store.read()).toBe('stub');
    store.write('test');

    expect(store.write).toHaveBeenCalledWith('test');
    expect(ngMocks.get(LocalStore).write).not.toHaveBeenCalled();
  });

  it('preserves the exact object for a precise override', async () => {
    const supplied = { read: () => 'stub' };
    await MockBuilder(undefined, ImplementationModule).mock(
      Store,
      supplied,
      {
        precise: true,
      },
    );

    expect(ngMocks.get(Store) === supplied).toBe(true);
    expect(ngMocks.get(Store).write).toBeUndefined();
  });
});
