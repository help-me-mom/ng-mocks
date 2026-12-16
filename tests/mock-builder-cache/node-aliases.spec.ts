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
