import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  InjectionToken,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<object>('value');
const SOURCE = new InjectionToken<object>('source');
const shared = {};

@Component({
  selector: 'projection-host',
  standalone: false,
  template: '<section><ng-content></ng-content></section>',
  providers: [
    { provide: SOURCE, useValue: shared },
    { provide: VALUE, useExisting: SOURCE },
  ],
})
class ProjectionHost {}

@Directive({
  selector: '[projectedAlias]',
  standalone: false,
  providers: [{ provide: VALUE, useExisting: SOURCE }],
})
class ProjectedAlias {}

describe('ng-mocks-find-instance-token:embedded-injector', () => {
  it('compares embedded roots with the injector supplied to the outlet', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectedAlias],
      imports: [CommonModule],
    });
    const outletInjector = Injector.create({
      providers: [
        { provide: SOURCE, useValue: shared },
        { provide: VALUE, useExisting: SOURCE },
      ],
    });
    const fixture = MockRender(
      `
        <ng-template #body><span></span><i projectedAlias></i></ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');
    const alias = ngMocks.find(fixture, 'i');
    const directive = alias.injector.get(ProjectedAlias);
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(alias.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.get(alias, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(alias, VALUE)).toEqual([]);
    // The parent comparison must leave the element's own injector intact.
    expect(alias.injector.get(ProjectedAlias)).toBe(directive);
  });

  it('excludes the projection host provider when the outlet has an injector', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectedAlias],
      imports: [CommonModule],
    });
    const outlet = new InjectionToken<object>('outlet');
    const inherited = {};
    const outletInjector = Injector.create({
      providers: [{ provide: outlet, useValue: inherited }],
    });
    const fixture = MockRender(
      `
        <ng-template #body>
          <projection-host>
            <span></span>
            <div projectedAlias></div>
          </projection-host>
        </ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');
    const alias = ngMocks.find(fixture, ProjectedAlias);

    // Angular checks that each node belongs to the embedded view during lookup.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(alias.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(alias, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([shared]);
    // An outlet provider can also be inherited without a matching host provider.
    expect(child.injector.get(outlet)).toBe(inherited);
    expect(ngMocks.get(child, outlet, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, outlet)).toEqual([]);
  });

  it('excludes a token inherited through the outlet when the host also has a private provider', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost],
      imports: [CommonModule],
    });
    TestBed.overrideComponent(ProjectionHost, {
      set: { viewProviders: [{ provide: VALUE, useValue: {} }] },
    });
    const fixture = MockRender(
      `
        <ng-template #body>
          <projection-host><span></span></projection-host>
        </ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector: Injector.create({ providers: [] }) },
    );
    const child = ngMocks.find(fixture, 'span');

    // Whichever host value the native outlet makes visible, it belongs to the host.
    expect(child.injector.get(VALUE)).toBeDefined();
    expect(child.providerTokens).not.toContain(VALUE);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
  });

  it('compares a projected alias with the value provided by the outlet', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectedAlias],
      imports: [CommonModule],
    });
    TestBed.overrideComponent(ProjectionHost, {
      set: { providers: [{ provide: SOURCE, useValue: shared }] },
    });
    const outletInjector = Injector.create({
      providers: [{ provide: VALUE, useValue: shared }],
    });
    const fixture = MockRender(
      `
        <ng-template #body>
          <projection-host><div projectedAlias></div></projection-host>
        </ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const alias = ngMocks.find(fixture, ProjectedAlias);
    expect(alias.injector.get(VALUE)).toBe(shared);
    expect(
      ngMocks.find(fixture, ProjectionHost).injector.get(VALUE),
    ).toBe(shared);
    expect(ngMocks.get(alias, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(alias, VALUE)).toEqual([]);
  });
});
