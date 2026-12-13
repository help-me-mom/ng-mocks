import {
  Component,
  Directive,
  forwardRef,
  Inject,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const LOCAL = new InjectionToken<string>('local');
const VIEW = new InjectionToken<string>('view');

@Directive({
  selector: '[replacementLocal]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [{ provide: LOCAL, useValue: 'directive' }],
})
class ReplacementDirective {}

@Component({
  selector: 'replacement-view',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ value }}',
  viewProviders: [{ provide: VIEW, useValue: 'component' }],
})
class ReplacementComponent {
  public constructor(@Inject(VIEW) public readonly value: string) {}
}

@NgModule({})
class OriginalModule {}

@NgModule({
  declarations: [ReplacementDirective, ReplacementComponent],
  exports: [ReplacementDirective, ReplacementComponent],
})
class ReplacementModule {}

@NgModule({
  providers: [
    { provide: LOCAL, useValue: 'sibling' },
    { provide: VIEW, useValue: 'sibling' },
  ],
})
class SiblingModule {}

@NgModule({
  imports: [OriginalModule, SiblingModule],
  exports: [OriginalModule],
})
class ParentModule {}

describe('MockBuilder:replacement node providers', () => {
  afterEach(() => ngMocks.globalWipe(OriginalModule));

  it('does not resolve providers of a replaced directive', async () => {
    let reads = 0;
    // Keep the forward reference inside the recipe. JIT can stringify a bare
    // forward reference while it compiles the original declaration.
    const provider = {
      provide: forwardRef(() => {
        reads += 1;
        return LOCAL;
      }),
      useValue: 'original',
    };
    @Directive({
      selector: '[originalLocal]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [provider],
    })
    class OriginalDirective {}

    await MockBuilder().replace(
      OriginalDirective,
      ReplacementDirective,
    );
    const fixture = MockRender('<div replacementLocal></div>');

    expect(ngMocks.get(ngMocks.find(fixture, 'div'), LOCAL)).toBe(
      'directive',
    );
    expect(reads).toBe(0);
  });

  it('does not resolve providers of a replaced component', async () => {
    let reads = 0;
    const provider = {
      provide: forwardRef(() => {
        reads += 1;
        return VIEW;
      }),
      useValue: 'original',
    };
    @Component({
      selector: 'original-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [provider],
    })
    class OriginalComponent {}

    await MockBuilder().replace(
      OriginalComponent,
      ReplacementComponent,
    );
    const fixture = MockRender(
      '<replacement-view></replacement-view>',
    );

    expect(ngMocks.formatText(fixture)).toBe('component');
    expect(reads).toBe(0);
  });

  it('keeps a directive provider local to the replacement module', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(SiblingModule);
    const fixture = MockRender('<div replacementLocal></div>');

    expect(ngMocks.get(ngMocks.find(fixture, 'div'), LOCAL)).toBe(
      'directive',
    );
    expect(ngMocks.get(LOCAL)).toBe('');
  });

  it('keeps a view provider local after a global replacement', async () => {
    const builder = MockBuilder(null, ParentModule);
    builder.build();
    ngMocks.globalReplace(OriginalModule, ReplacementModule);
    await builder;
    const fixture = MockRender(
      '<replacement-view></replacement-view>',
    );

    expect(ngMocks.formatText(fixture)).toBe('component');
    expect(ngMocks.get(VIEW)).toBe('');
  });

  it('keeps node providers local when TestBed mixes real and mocked modules', () => {
    TestBed.configureTestingModule({
      imports: [ReplacementModule, MockModule(SiblingModule)],
    });
    const fixture = MockRender(
      '<div replacementLocal></div><replacement-view></replacement-view>',
    );
    expect(ngMocks.get(ngMocks.find(fixture, 'div'), LOCAL)).toBe(
      'directive',
    );
    expect(ngMocks.formatText(fixture)).toBe('component');
    expect(ngMocks.get(LOCAL)).toBe('');
    expect(ngMocks.get(VIEW)).toBe('');
  });
});
