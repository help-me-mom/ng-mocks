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

describe('func.is-local-instance:unobserved provider groups', () => {
  it('uses an unobserved factory before its alias without reading the alias', () => {
    const local = new InjectionToken<string>('local');
    let calls = 0;
    const provider = {
      provide: local,
      useFactory: () => 'local',
      get useExisting() {
        calls += 1;
        return 'source';
      },
    };
    @Directive({ selector: '[localFactory]', providers: [provider] })
    class LocalFactory {}
    @Component({
      imports: [LocalFactory],
      template: '<span localFactory></span>',
    })
    class Host {}

    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.inject(Injector);
    resetAliases();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, LocalFactory);

    expect(ngMocks.get(child, local)).toBe('local');
    expect(calls).toBe(0);
  });

  it('matches a repeated forwarded key to the remaining slot without reading it again', () => {
    const local = new InjectionToken<boolean>('local');
    let reads = 0;
    const key = forwardRef(() => {
      reads += 1;
      return local;
    });
    @Directive({
      selector: '[repeatedKey]',
      providers: [
        { provide: key, useValue: true },
        { provide: 'other', useValue: 'other' },
        { provide: key, useValue: false },
      ],
    })
    class RepeatedKey {}
    @Component({
      imports: [RepeatedKey],
      providers: [{ provide: local, useValue: false }],
      template: '<span repeatedKey></span>',
    })
    class Host {}

    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.inject(Injector);
    // Simulate providers registered before the observer was installed.
    resetAliases();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, RepeatedKey);
    const resolved = reads;

    expect(ngMocks.get(child, local)).toBe(false);
    expect(ngMocks.findInstances(child, local)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('keeps a local value beside a forwarded multi recipe without resolving the recipe again', () => {
    const local = new InjectionToken<boolean>('local');
    const items = new InjectionToken<string[]>('items');
    let reads = 0;
    @Directive({
      selector: '[group]',
      providers: [
        { provide: items, useValue: 'first', multi: true },
        forwardRef(() => {
          reads += 1;
          return { provide: items, useValue: 'second', multi: true };
        }),
        { provide: local, useValue: false },
      ],
    })
    class Group {}
    @Component({
      imports: [Group],
      providers: [{ provide: local, useValue: false }],
      template: '<span group></span>',
    })
    class Host {}

    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.inject(Injector);
    // Let Angular register the group without an ng-mocks provider resolver.
    resetAliases();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, Group);
    const resolved = reads;

    expect(ngMocks.get(child, local)).toBe(false);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(reads).toBe(resolved);
  });
});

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
