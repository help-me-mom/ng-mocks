import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');
const REPLACEMENT = new InjectionToken<string>('replacement');

@NgModule({ providers: [{ provide: VALUE, useValue: 'original' }] })
class OriginalModule {}

@NgModule({
  providers: [{ provide: REPLACEMENT, useValue: 'replacement' }],
})
class ReplacementModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'sibling' }] })
class SiblingModule {}

@NgModule({ imports: [OriginalModule, SiblingModule] })
class ParentModule {}

describe('MockBuilder:replacement providers', () => {
  afterEach(() => ngMocks.globalWipe(OriginalModule));

  it('keeps only the providers of the active replacement', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(SiblingModule);

    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('still mocks a sibling provider after a global replacement', async () => {
    const builder = MockBuilder(null, ParentModule);
    builder.build();
    ngMocks.globalReplace(OriginalModule, ReplacementModule);
    await builder;

    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(ngMocks.get(VALUE)).toBe('');
  });

  it('ignores a multi registration inside a replaced module', () => {
    const token = new InjectionToken<object[]>('multi');
    let reads = 0;
    const recipe = {
      provide: forwardRef(() => {
        reads += 1;
        return token;
      }),
      multi: true,
      useFactory: () => ({}),
    };
    @NgModule({
      imports: [{ ngModule: OriginalModule, providers: [recipe] }],
    })
    class WrappedModule {}

    // Only the direct registration reaches TestBed.
    const metadata = MockBuilder()
      .replace(WrappedModule, ReplacementModule)
      .provide(recipe)
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(token).length).toBe(1);
    expect(reads).toBe(1);
  });
});
