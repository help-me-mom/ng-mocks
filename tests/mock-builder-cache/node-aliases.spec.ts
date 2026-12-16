import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

describe('MockBuilder:forwarded node aliases', () => {
  it('resolves a component self alias shared by providers and viewProviders once', () => {
    const local = new InjectionToken<TargetComponent>('local');
    const view = new InjectionToken<TargetComponent>('view');
    let reads = 0;
    const shared = forwardRef(() => {
      reads += 1;
      return TargetComponent;
    });
    @Component({
      selector: 'target-node-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: local, useExisting: shared }],
      viewProviders: [{ provide: view, useExisting: shared }],
    })
    class TargetComponent {}

    const metadata = MockBuilder().mock(TargetComponent).build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(TargetComponent).point;
    expect(isMockOf(point.componentInstance, TargetComponent)).toBe(
      true,
    );
    expect(ngMocks.get(point, local)).toBe(point.componentInstance);
    expect(ngMocks.get(point, view)).toBe(point.componentInstance);
  });

  it('skips an excluded view alias while keeping the public alias', () => {
    const local = new InjectionToken<object>('local');
    const view = new InjectionToken<object>('view');
    let reads = 0;
    @Component({
      selector: 'excluded-view-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: local, useExisting: forwardRef(() => AliasView) },
      ],
      viewProviders: [
        {
          provide: view,
          useExisting: forwardRef(() => {
            reads += 1;
            return AliasView;
          }),
        },
      ],
    })
    class AliasView {}

    const metadata = MockBuilder()
      .mock(AliasView)
      .keep(local)
      .exclude(view)
      .build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(AliasView).point;
    expect(ngMocks.get(point, local)).toBe(point.componentInstance);
    expect(ngMocks.get(point, view, undefined)).toBeUndefined();
  });

  it('drops a cached directive self alias when the token is excluded', () => {
    const alias = new InjectionToken<object>('alias');
    let reads = 0;
    let multiReads = 0;
    @Directive({
      selector: '[excludedDirectiveAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: alias,
          useExisting: forwardRef(() => {
            reads += 1;
            return AliasDirective;
          }),
          get multi() {
            multiReads += 1;
            return true;
          },
        },
      ],
    })
    class AliasDirective {}

    const builder = MockBuilder().mock(AliasDirective);
    builder.build();
    expect(reads).toBe(1);
    expect(multiReads).toBe(1);
    const metadata = builder.exclude(alias).build();
    expect(reads).toBe(1);
    expect(multiReads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const fixture = MockRender('<div excludedDirectiveAlias></div>');
    const point = ngMocks.find(fixture, 'div');
    expect(
      isMockOf(ngMocks.get(point, AliasDirective), AliasDirective),
    ).toBe(true);
    expect(ngMocks.get(point, alias, undefined)).toBeUndefined();
  });

  it('uses the explicit token mock instead of a component self alias', () => {
    class Replacement {}
    const alias = new InjectionToken<object>('alias');
    let reads = 0;
    @Component({
      selector: 'replaced-node-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        {
          provide: alias,
          useExisting: forwardRef(() => {
            reads += 1;
            return ReplacedView;
          }),
        },
      ],
    })
    class ReplacedView {}

    const supplied = new Replacement();
    const metadata = MockBuilder()
      .mock(ReplacedView)
      .mock(alias, supplied)
      .build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(ReplacedView).point;
    expect(isMockOf(point.componentInstance, ReplacedView)).toBe(
      true,
    );
    expect(ngMocks.get(point, alias)).toBe(supplied);
  });

  it('leaves a view alias getter idle when a token mock replaces it', () => {
    class Replacement {}
    const alias = new InjectionToken<object>('alias');
    let reads = 0;
    @Component({
      selector: 'replaced-view-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        {
          provide: alias,
          get useExisting() {
            reads += 1;
            return GetterView;
          },
        },
      ],
    })
    class GetterView {}

    const supplied = new Replacement();
    const metadata = MockBuilder()
      .mock(GetterView)
      .mock(alias, supplied)
      .build();
    expect(reads).toBe(0);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(GetterView).point;
    expect(ngMocks.get(point, alias)).toBe(supplied);
    expect(reads).toBe(0);
  });

  it('keeps an implicit alias to a retained service in a shallow build', async () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<LocalService>('alias');
    @Component({
      selector: 'shallow-service-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        LocalService,
        { provide: alias, useExisting: LocalService },
      ],
    })
    class ShallowView {}

    await MockBuilder()
      .keep(ShallowView, { shallow: true })
      .keep(LocalService);
    const point = MockRender(ShallowView).point;
    const service = ngMocks.get(point, LocalService);
    expect(service instanceof LocalService).toBe(true);
    expect(ngMocks.get(point, alias)).toBe(service);
  });

  it('keeps a child self alias when a shallow host also provides the token', async () => {
    const alias = new InjectionToken<object>('alias');
    @Component({
      selector: 'child-self-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: alias, useExisting: forwardRef(() => AliasChild) },
      ],
    })
    class AliasChild {}

    @Component({
      selector: 'shallow-alias-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<child-self-alias></child-self-alias>',
      providers: [{ provide: alias, useValue: {} }],
    })
    class AliasHost {}

    await MockBuilder()
      .keep(AliasHost, { shallow: true })
      .mock(AliasChild);
    const fixture = MockRender(AliasHost);
    const child = ngMocks.find(fixture, AliasChild);
    expect(isMockOf(child.componentInstance, AliasChild)).toBe(true);
    expect(ngMocks.get(child, alias)).toBe(child.componentInstance);
  });

  it('reuses the supplied service token when checking a directive alias', () => {
    @Injectable()
    class TargetService {}
    const alias = new InjectionToken<TargetService>('alias');
    let reads = 0;
    const shared = forwardRef(() => {
      reads += 1;
      return TargetService;
    });
    @Directive({
      selector: '[targetNodeAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: alias, useExisting: shared }],
    })
    class TargetDirective {}

    const supplied = new TargetService();
    const metadata = MockBuilder()
      .mock(TargetDirective)
      .provide({ provide: shared, useValue: supplied })
      .build();
    // Angular also resolves the alias when it instantiates the directive.
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(TargetDirective).point;
    expect(ngMocks.get(point, alias)).toBe(supplied);
    expect(ngMocks.get(TargetService)).toBe(supplied);
  });
});
