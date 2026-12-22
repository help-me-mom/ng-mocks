import {
  Directive,
  Inject,
  Injectable,
  NgModule,
  Optional,
} from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[localStringPlugins]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [{ provide: 'PLUGINS', useValue: 'local', multi: true }],
})
class LocalPlugins {}

@Injectable()
class Consumer {
  public constructor(
    @Optional()
    @Inject('PLUGINS')
    public readonly plugins: string[] | null,
  ) {}
}

@NgModule({
  providers: [
    Consumer,
    { provide: 'PLUGINS', useValue: 'real', multi: true },
  ],
})
class PluginModule {}

/**
 * A mocked multi provider supplies an empty array even for a string token.
 * Angular returns null when no module registered the optional token.
 */
describe('MockBuilder:optional multi string token', () => {
  it('provides an empty array when the module registers the string token', async () => {
    await MockBuilder(Consumer, PluginModule);

    expect(ngMocks.get(Consumer).plugins).toEqual([]);
  });

  it('leaves the string token absent without its registration', async () => {
    await MockBuilder(Consumer);

    expect(ngMocks.get(Consumer).plugins).toBeNull();
  });

  it('ignores a multi registration on a separate directive', async () => {
    await MockBuilder(Consumer).mock(LocalPlugins);

    expect(ngMocks.get(Consumer).plugins).toBeNull();
  });
});
