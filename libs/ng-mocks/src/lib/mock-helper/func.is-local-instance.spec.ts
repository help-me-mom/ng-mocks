import {
  Component,
  Directive,
  forwardRef,
  InjectionToken,
  Injector,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { resetAliases } from '../common/ng-mocks-provider-aliases';

import { ngMocks } from './mock-helper';

describe('func.is-local-instance:unobserved aliases', () => {
  const value = new InjectionToken<object>('value');
  const container = new InjectionToken<object>('container');
  const template = new InjectionToken<object>('template');
  let reads = 0;
  let calls = 0;
  class Service {}

  @Directive({
    selector: '[referenceAliases]',
    providers: [
      {
        provide: value,
        get useExisting() {
          reads += 1;
          return Injector;
        },
      },
      {
        provide: container,
        get useExisting() {
          reads += 1;
          return ViewContainerRef;
        },
      },
      {
        provide: template,
        get useExisting() {
          reads += 1;
          return TemplateRef;
        },
      },
    ],
  })
  class ReferenceAliases {}

  @Directive({ selector: '[serviceOnly]', providers: [Service] })
  class ServiceOnly {}

  @Directive({
    selector: '[childAlias]',
    providers: [
      {
        provide: value,
        get useExisting() {
          reads += 1;
          return Service;
        },
      },
    ],
  })
  class ChildAlias {}

  @Component({
    selector: 'private-alias',
    template: '',
    viewProviders: [
      { provide: Service, useClass: Service },
      {
        provide: value,
        useExisting: forwardRef(() => {
          reads += 1;
          return Service;
        }),
      },
    ],
  })
  class PrivateAlias {}

  @Component({
    imports: [
      ReferenceAliases,
      ServiceOnly,
      ChildAlias,
      PrivateAlias,
    ],
    providers: [
      {
        provide: value,
        useFactory: () => {
          calls += 1;
          return {};
        },
      },
      { provide: container, useExisting: value },
      { provide: template, useExisting: value },
    ],
    template: `
      <ng-template #body referenceAliases></ng-template>
      <ng-container serviceOnly
        ><span childAlias></span
      ></ng-container>
      <private-alias></private-alias>
    `,
  })
  class Host {}

  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    calls = 0;
    reads = 0;
    TestBed.configureTestingModule({ imports: [Host] });
    // Early Ivy does not expose a separate resolver for view providers.
    // Restore Angular's resolvers after compilation and before the first view.
    TestBed.inject(Injector);
    resetAliases();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('keeps native references on the template without reading alias getters again', () => {
    const anchor = ngMocks.reveal(fixture, '#body');
    const injector = anchor.injector.get(value);
    const view = anchor.injector.get(container);
    const body = anchor.injector.get(template);
    const resolved = reads;
    expect(ngMocks.get(anchor, value)).toBe(injector);
    expect(ngMocks.get(anchor, container)).toBe(view);
    expect(ngMocks.get(anchor, template)).toBe(body);
    expect(reads).toBe(resolved);
    expect(calls).toBe(0);
  });

  it('uses the resolved container service without reading an alias getter again', () => {
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(value);
    const resolved = reads;
    expect(ngMocks.get(child, value)).toBe(instance);
    expect(ngMocks.findInstances(child, value)).toEqual([instance]);
    expect(reads).toBe(resolved);
    expect(calls).toBe(0);
  });

  it('recognizes a forwarded alias to a private service without resolving the parent', () => {
    const child = ngMocks.find(fixture, PrivateAlias);
    const instance = child.injector.get(Service);
    expect(child.injector.get(value)).toBe(instance);
    const resolved = reads;
    expect(ngMocks.get(child, value)).toBe(instance);
    expect(reads).toBe(resolved);
    expect(calls).toBe(0);
  });
});
