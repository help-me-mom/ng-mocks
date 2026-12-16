import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  forwardRef,
  inject,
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
  it('does not count a fresh outlet value as an embedded root provider', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    let reads = 0;
    const outletInjector = {
      get: (token: unknown, fallback: unknown) => {
        if (token !== VALUE) {
          return fallback;
        }
        reads += 1;
        return { reads };
      },
    };
    const fixture = MockRender(
      `
        <ng-template #body><span></span></ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    // A second read from the same injector would give a different object.
    expect(child.providerTokens).not.toContain(VALUE);
    expect(child.injector.get(VALUE)).toEqual({ reads: 1 });
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(reads).toBe(4);
  });

  it('does not count a fresh outlet value as a nested provider', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    let reads = 0;
    const outletInjector = {
      get: (token: unknown, fallback: unknown) => {
        if (token !== VALUE) {
          return fallback;
        }
        reads += 1;
        return { reads };
      },
    };
    const fixture = MockRender(
      `
        <ng-template #body><div><span></span></div></ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    // Both elements inherit from the same outlet.
    expect(child.providerTokens).not.toContain(VALUE);
    expect(child.injector.get(VALUE)).toEqual({ reads: 1 });
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(reads).toBe(4);
  });

  it('does not count a fresh outlet value inside a component view', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost],
      imports: [CommonModule],
    });
    const outlet = new InjectionToken<object>('outlet');
    let reads = 0;
    const outletInjector = {
      get: (token: unknown, fallback: unknown) => {
        if (token !== outlet) {
          return fallback;
        }
        reads += 1;
        return { reads };
      },
    };
    const fixture = MockRender(
      `
        <ng-template #body><projection-host></projection-host></ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        ></ng-container>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'section');

    // The component template inherits the outlet injector across the view boundary.
    expect(child.providerTokens).not.toContain(outlet);
    expect(child.injector.get(outlet)).toEqual({ reads: 1 });
    expect(ngMocks.get(child, outlet, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, outlet, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, outlet)).toEqual([]);
    expect(reads).toBe(4);
  });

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

  it('excludes an inherited alias when the outlet overrides its own anchor service', () => {
    let calls = 0;
    @Directive({
      selector: '[anchorSource]',
      standalone: false,
      providers: [
        {
          provide: SOURCE,
          useFactory: () => {
            calls += 1;
            return {};
          },
        },
      ],
    })
    class AnchorSource {}

    TestBed.configureTestingModule({
      declarations: [AnchorSource, ProjectedAlias],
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
        <ng-template
          #body anchorSource
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        >
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    // The outlet supplies the alias target before Angular checks the anchor.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(calls).toBe(0);

    expect(ngMocks.get(child, SOURCE)).not.toBe(shared);
    expect(calls).toBe(1);
  });

  it('excludes the outlet alias after the anchor resolves the same object', () => {
    @Directive({
      selector: '[sharedSource]',
      standalone: false,
      providers: [{ provide: SOURCE, useValue: shared }],
    })
    class SharedSource {}

    TestBed.configureTestingModule({
      declarations: [SharedSource, ProjectedAlias],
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
        <ng-template #body sharedSource [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector">
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    // Resolving the anchor's own provider cannot change who supplied the alias.
    expect(ngMocks.get(child, SOURCE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
  });

  it('returns the anchor provider when the outlet supplies the child alias', () => {
    const anchorValue = {};
    @Directive({
      selector: '[anchorValue]',
      standalone: false,
      providers: [{ provide: VALUE, useValue: anchorValue }],
    })
    class AnchorValue {}

    TestBed.configureTestingModule({
      declarations: [AnchorValue, ProjectedAlias],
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
        <ng-template
          #body anchorValue
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        >
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    // The inherited value belongs to the outlet. The structural parent has its own value.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
    expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
    const instances = ngMocks.findInstances(child, VALUE);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(anchorValue);
  });

  it('collects the child and anchor when the outlet comparison fails', () => {
    let calls = 0;
    const anchorValue = {};
    @Directive({
      selector: '[anchorValue]',
      standalone: false,
      providers: [{ provide: VALUE, useValue: anchorValue }],
    })
    class AnchorValue {}

    TestBed.configureTestingModule({
      declarations: [AnchorValue, ProjectedAlias],
      imports: [CommonModule],
    });
    const outletInjector = Injector.create({
      providers: [
        { provide: SOURCE, useValue: shared },
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            throw new Error('outlet comparison failed');
          },
        },
      ],
    });
    const fixture = MockRender(
      `
        <ng-template #body anchorValue [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector">
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    // The outlet supplies SOURCE, but its own VALUE is outside the search.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(calls).toBe(0);
    const instances = ngMocks.findInstances(child, VALUE);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(shared);
    expect(instances[1]).toBe(anchorValue);
    expect(calls).toBe(1);
  });

  it('preserves the first anchor error when the outlet has no matching provider', () => {
    let calls = 0;
    const failure = new Error('anchor failed');
    @Directive({
      selector: '[failingAnchor]',
      standalone: false,
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            throw failure;
          },
        },
      ],
    })
    class FailingAnchor {}

    TestBed.configureTestingModule({
      declarations: [FailingAnchor, ProjectedAlias],
      imports: [CommonModule],
    });
    const outletInjector = Injector.create({
      providers: [{ provide: SOURCE, useValue: shared }],
    });
    const fixture = MockRender(
      `
        <ng-template #body failingAnchor [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector">
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector },
    );
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(VALUE)).toBe(shared);
    expect(() => ngMocks.findInstances(child, VALUE)).toThrow(
      failure,
    );
    expect(calls).toBe(1);
  });

  it('does not retry the anchor factory through a delegating outlet injector', () => {
    let calls = 0;
    const failure = new Error('anchor failed');
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            throw failure;
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector = Injector.create({
        providers: [{ provide: SOURCE, useValue: shared }],
        parent: inject(Injector),
      });
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
    });
    const fixture = MockRender(`
      <ng-template #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    // The outlet supplies SOURCE but delegates VALUE to the anchor.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(calls).toBe(0);
    expect(() => ngMocks.findInstances(child, VALUE)).toThrow(
      failure,
    );
    expect(calls).toBe(1);
  });

  it('keeps the first anchor error for a plural search after singular lookups through a delegating outlet', () => {
    let calls = 0;
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            throw new Error(`anchor failed on call ${calls}`);
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector = Injector.create({
        providers: [{ provide: SOURCE, useValue: shared }],
        parent: inject(Injector),
      });
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
    });
    const fixture = MockRender(`
      <ng-template #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    // The outlet supplies SOURCE. Only the plural search needs VALUE from the anchor.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE)).toBe(shared);
    expect(ngMocks.findInstance(child, VALUE)).toBe(shared);
    expect(calls).toBe(0);

    expect(() => ngMocks.findInstances(child, VALUE)).toThrow(
      new Error('anchor failed on call 1'),
    );
    expect(calls).toBe(1);
  });

  it('stops at the anchor after checking nested outlet injectors', () => {
    let calls = 0;
    const anchorValue = {};
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return anchorValue;
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector = Injector.create({
        providers: [],
        parent: Injector.create({
          providers: [{ provide: SOURCE, useValue: shared }],
          parent: inject(Injector),
        }),
      });
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
    });
    const fixture = MockRender(`
      <ng-template #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    expect(ngMocks.get(child, VALUE)).toBe(shared);
    expect(ngMocks.findInstance(child, VALUE)).toBe(shared);
    expect(calls).toBe(0);
    const instances = ngMocks.findInstances(child, VALUE);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(shared);
    expect(instances[1]).toBe(anchorValue);
    expect(calls).toBe(1);
  });

  describe('custom outlet injectors', () => {
    const anchorValue = {};
    @Directive({
      selector: '[anchorValue]',
      standalone: false,
      providers: [{ provide: VALUE, useValue: anchorValue }],
    })
    class AnchorValue {}

    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [AnchorValue, ProjectedAlias],
        imports: [CommonModule],
      });
    });

    it('uses the public lookup without reading the parent getter', () => {
      const outletInjector = {
        records: new Map([
          [SOURCE, shared],
          [VALUE, shared],
        ]),
        get parent(): never {
          throw new Error('unexpected parent lookup');
        },
        get(token: InjectionToken<object>, fallback: unknown) {
          return this.records.get(token) ?? fallback;
        },
      };
      const fixture = MockRender(
        `
          <ng-template #body anchorValue [ngTemplateOutlet]="body"
            [ngTemplateOutletInjector]="outletInjector">
            <span projectedAlias></span>
          </ng-template>
        `,
        { outletInjector },
      );
      const child = ngMocks.find(fixture, 'span');

      // The outlet supplies the alias. Only the anchor owns a separate value.
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
      expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
      const instances = ngMocks.findInstances(child, VALUE);
      expect(instances.length).toBe(1);
      expect(instances[0]).toBe(anchorValue);
    });

    it('resolves an alias through a custom injector without a parent', () => {
      const outletInjector = {
        records: new Map([[SOURCE, shared]]),
        get(token: InjectionToken<object>, fallback: unknown) {
          const key = token === VALUE ? SOURCE : token;
          return this.records.get(key) ?? fallback;
        },
      };
      const fixture = MockRender(
        `
          <ng-template #body anchorValue [ngTemplateOutlet]="body"
            [ngTemplateOutletInjector]="outletInjector">
            <span projectedAlias></span>
          </ng-template>
        `,
        { outletInjector },
      );
      const child = ngMocks.find(fixture, 'span');

      // The public lookup resolves VALUE even though the map only contains SOURCE.
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
      const instances = ngMocks.findInstances(child, VALUE);
      expect(instances.length).toBe(1);
      expect(instances[0]).toBe(anchorValue);
    });

    it('uses an outlet lookup that overrides the anchor method', () => {
      @Directive({
        selector: '[outletAnchor]',
        standalone: false,
        exportAs: 'outletAnchor',
      })
      class OutletAnchor {
        public readonly injector: Injector = Object.create(
          inject(Injector),
          {
            get: {
              value: (token: unknown, fallback: unknown) =>
                token === SOURCE || token === VALUE
                  ? shared
                  : fallback,
            },
          },
        );
      }

      TestBed.configureTestingModule({
        declarations: [OutletAnchor],
      });
      const fixture = MockRender(`
        <ng-template #body anchorValue outletAnchor #anchor="outletAnchor"
          [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
          <span projectedAlias></span>
        </ng-template>
      `);
      const child = ngMocks.find(fixture, 'span');

      // The outlet inherits the anchor fields but supplies its own alias.
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
      expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
      const instances = ngMocks.findInstances(child, VALUE);
      expect(instances.length).toBe(1);
      expect(instances[0]).toBe(anchorValue);
      expect(child.injector.get(VALUE)).toBe(shared);
    });

    it('uses an inherited lookup on the parent of an outlet injector', () => {
      let reads = 0;
      @Directive({
        selector: '[outletAnchor]',
        standalone: false,
        exportAs: 'outletAnchor',
      })
      class OutletAnchor {
        private readonly adapter: Injector = Object.create(
          inject(Injector),
          {
            get: {
              get: () => {
                reads += 1;
                return (token: unknown, fallback: unknown) =>
                  token === VALUE ? shared : fallback;
              },
            },
          },
        );
        public readonly injector = Injector.create({
          providers: [{ provide: SOURCE, useValue: shared }],
          parent: Object.create(this.adapter),
        });
      }

      TestBed.configureTestingModule({
        declarations: [OutletAnchor],
      });
      const fixture = MockRender(`
        <ng-template #body anchorValue outletAnchor #anchor="outletAnchor"
          [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
          <span projectedAlias></span>
        </ng-template>
      `);
      const child = ngMocks.find(fixture, 'span');

      // Only a lookup of VALUE needs the parent. SOURCE belongs to the outlet.
      expect(child.injector.get(VALUE)).toBe(shared);
      const initial = reads;
      expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
      expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
      const instances = ngMocks.findInstances(child, VALUE);
      expect(instances.length).toBe(1);
      expect(instances[0]).toBe(anchorValue);
      expect(child.injector.get(SOURCE)).toBe(shared);
      expect(reads).toBe(initial + 3);
    });

    it('leaves the node getter on a custom parent untouched', () => {
      const parent = {
        get _tNode(): never {
          throw new Error('unexpected node lookup');
        },
        get: Injector.NULL.get.bind(Injector.NULL),
      };
      const outletInjector = Injector.create({
        providers: [
          { provide: SOURCE, useValue: shared },
          { provide: VALUE, useExisting: SOURCE },
        ],
        parent,
      });
      const fixture = MockRender(
        `
          <ng-template #body anchorValue [ngTemplateOutlet]="body"
            [ngTemplateOutletInjector]="outletInjector">
            <span projectedAlias></span>
          </ng-template>
        `,
        { outletInjector },
      );
      const child = ngMocks.find(fixture, 'span');

      // The outlet can resolve both tokens without consulting its parent.
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
      expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
      const instances = ngMocks.findInstances(child, VALUE);
      expect(instances.length).toBe(1);
      expect(instances[0]).toBe(anchorValue);
    });
  });

  it('respects an alias on an intermediate outlet injector before the anchor', () => {
    const anchorValue = {};
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [{ provide: VALUE, useValue: anchorValue }],
    })
    class OutletAnchor {
      public readonly injector = Injector.create({
        providers: [],
        parent: Injector.create({
          providers: [
            { provide: SOURCE, useValue: shared },
            { provide: VALUE, useExisting: SOURCE },
          ],
          parent: inject(Injector),
        }),
      });
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
    });
    const fixture = MockRender(`
      <ng-template #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE)).toBe(anchorValue);
    expect(ngMocks.findInstance(child, VALUE)).toBe(anchorValue);
    const instances = ngMocks.findInstances(child, VALUE);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(anchorValue);
  });

  it('recognizes an outlet that inherits the anchor injector', () => {
    let calls = 0;
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return {};
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector: Injector = Object.create(
        inject(Injector),
      );
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
      providers: [{ provide: SOURCE, useValue: shared }],
    });
    const fixture = MockRender(`
      <ng-template #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector">
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    expect(ngMocks.get(child, VALUE)).toBe(shared);
    expect(calls).toBe(0);
    expect(ngMocks.findInstances(child, VALUE).length).toBe(2);
    expect(calls).toBe(1);
  });

  it('leaves the anchor factory lazy when the outlet uses the anchor injector', () => {
    let calls = 0;
    const anchorValue = {};
    @Directive({
      selector: '[outletAnchor]',
      standalone: false,
      exportAs: 'outletAnchor',
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return anchorValue;
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector = inject(Injector);
    }

    TestBed.configureTestingModule({
      declarations: [OutletAnchor, ProjectedAlias],
      imports: [CommonModule],
      providers: [{ provide: SOURCE, useValue: shared }],
    });
    const fixture = MockRender(`
      <ng-template
        #body outletAnchor #anchor="outletAnchor"
        [ngTemplateOutlet]="body"
        [ngTemplateOutletInjector]="anchor.injector"
      >
        <span projectedAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');

    // The outlet points back to the same anchor. Only a plural search needs both values.
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE)).toBe(shared);
    expect(ngMocks.findInstance(child, VALUE)).toBe(shared);
    expect(calls).toBe(0);

    const instances = ngMocks.findInstances(child, VALUE);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(shared);
    expect(instances[1]).toBe(anchorValue);
    expect(calls).toBe(1);
  });

  it('keeps a forwarded anchor service when the outlet leaves it visible', () => {
    class Service {}
    @Directive({
      selector: '[visibleSource]',
      standalone: false,
      providers: [{ provide: SOURCE, useClass: Service }],
    })
    class VisibleSource {}

    let calls = 0;
    let reads = 0;
    TestBed.configureTestingModule({
      declarations: [VisibleSource, ProjectedAlias],
      imports: [CommonModule],
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return {};
          },
        },
      ],
    }).overrideDirective(ProjectedAlias, {
      set: {
        providers: [
          {
            provide: VALUE,
            useExisting: forwardRef(() => {
              reads += 1;
              return SOURCE;
            }),
          },
        ],
      },
    });
    const fixture = MockRender(
      `
        <ng-template
          #body visibleSource
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outletInjector"
        >
          <span projectedAlias></span>
        </ng-template>
      `,
      { outletInjector: Injector.create({ providers: [] }) },
    );
    const child = ngMocks.find(fixture, 'span');
    const service = child.injector.get(SOURCE);
    expect(child.injector.get(VALUE)).toBe(service);
    const initial = reads;

    // The resolved service is on the anchor. Neither the reference nor the ancestor needs a probe.
    expect(ngMocks.get(child, VALUE)).toBe(service);
    expect(ngMocks.findInstance(child, VALUE)).toBe(service);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([service]);
    expect(reads).toBe(initial);
    expect(calls).toBe(0);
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
