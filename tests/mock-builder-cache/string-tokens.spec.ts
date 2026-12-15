import { forwardRef, NgModule } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({
  providers: [{ provide: '', useValue: 'real' }],
})
class TargetModule {}

describe('MockBuilder:string tokens', () => {
  afterEach(() => {
    ngMocks.defaultMock('');
  });

  it('keeps an empty string token in a mocked module', async () => {
    await MockBuilder('', TargetModule);

    expect(ngMocks.get('')).toBe('real');
  });

  it('uses the default for an empty string in the mock argument', async () => {
    ngMocks.defaultMock('', () => 'default');
    await MockBuilder(undefined, '');

    expect(ngMocks.get('')).toBe('default');
  });

  it('replaces an empty string provider after a previous build', async () => {
    const builder = MockBuilder().provide({
      provide: '',
      useValue: 'real',
    });
    builder.build();
    await builder.mock('', false);

    expect(ngMocks.get('')).toBe(false);
  });

  it('overrides the default with undefined through a forward reference', async () => {
    ngMocks.defaultMock('', () => 'default');
    await MockBuilder().mock(
      forwardRef(() => ''),
      undefined,
    );

    expect(ngMocks.get('')).toBeUndefined();
  });
});
