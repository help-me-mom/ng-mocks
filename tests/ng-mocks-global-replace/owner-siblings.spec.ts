import { Component, Directive, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Directive({ selector: '[badge]', ['standalone' as never]: false })
class BadgeDirective {}

@Component({
  selector: 'test-child',
  ['standalone' as never]: false,
  template: 'source',
})
class ChildComponent {}

@Component({
  selector: 'test-child',
  ['standalone' as never]: false,
  host: { 'data-replacement': 'module-sibling' },
  template: 'replacement',
})
class ReplacementComponent {}

@Component({
  selector: 'test-page',
  ['standalone' as never]: false,
  template: '<test-child></test-child><span badge></span>',
})
class PageComponent {}

@NgModule({
  declarations: [ChildComponent, PageComponent],
  exports: [PageComponent],
})
class SourceModule {}

@NgModule({
  declarations: [ReplacementComponent, BadgeDirective],
  exports: [ReplacementComponent, BadgeDirective],
})
class OwnerModule {}

@NgModule({
  imports: [OwnerModule, SourceModule],
  exports: [SourceModule],
})
class OwnerFirstModule {}

@NgModule({
  imports: [SourceModule, OwnerModule],
  exports: [SourceModule],
})
class SourceFirstModule {}

@NgModule({
  declarations: [ReplacementComponent, BadgeDirective],
  exports: [ReplacementComponent],
})
class PrivateOwnerModule {}

@NgModule({
  imports: [PrivateOwnerModule, SourceModule],
  exports: [SourceModule],
})
class ConfiguredModule {}

/**
 * Importing the whole module for a replacement could activate an unrelated
 * badge directive in the source template. Check both module orders,
 * explicit and late exports, and declarations added by TestBed.
 * Only the replaced child should change on the page.
 */
describe('ng-mocks-global-replace:owner siblings', () => {
  it('keeps the directive outside the native source scope', () => {
    TestBed.configureTestingModule({ imports: [OwnerFirstModule] });
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('source');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('imports only the replacement when its owner comes first', async () => {
    await MockBuilder(OwnerFirstModule).replace(
      ChildComponent,
      ReplacementComponent,
    );
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('keeps an explicit directive export outside the source scope', async () => {
    await MockBuilder(ConfiguredModule)
      .replace(ChildComponent, ReplacementComponent)
      .keep(BadgeDirective, { export: true });
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('keeps a late TestBed export outside the source scope', async () => {
    await MockBuilder(ConfiguredModule)
      .replace(ChildComponent, ReplacementComponent)
      .beforeCompileComponents(testBed => {
        testBed.overrideModule(PrivateOwnerModule, {
          add: { exports: [BadgeDirective] },
        });
      });
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('isolates declarations added with their exports after the build', async () => {
    @NgModule({
      declarations: [ReplacementComponent],
      exports: [ReplacementComponent],
    })
    class SingleOwnerModule {}

    @NgModule({
      imports: [SingleOwnerModule, SourceModule],
      exports: [SourceModule],
    })
    class AppModule {}

    await MockBuilder(AppModule)
      .replace(ChildComponent, ReplacementComponent)
      .beforeCompileComponents(testBed => {
        testBed.overrideModule(SingleOwnerModule, {
          add: {
            declarations: [BadgeDirective],
            exports: [BadgeDirective],
          },
        });
      });
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('keeps the source scope isolated inside a replacement feature module', async () => {
    @NgModule({})
    class InitialModule {}

    @NgModule({ imports: [InitialModule] })
    class RootModule {}

    await MockBuilder(RootModule)
      .replace(InitialModule, OwnerFirstModule)
      .replace(ChildComponent, ReplacementComponent);
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });

  it('imports only the replacement when the source comes first', async () => {
    await MockBuilder(SourceFirstModule).replace(
      ChildComponent,
      ReplacementComponent,
    );
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, BadgeDirective, undefined),
    ).toBeUndefined();
  });
});
