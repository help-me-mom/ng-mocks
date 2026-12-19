import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  inject,
  InjectionToken,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');
const LABEL = new InjectionToken<string>('label');

@Directive({
  selector: '[localChild]',
  standalone: false,
  providers: [{ provide: VALUE, useValue: 'child' }],
})
class LocalChild {}

@Directive({
  selector: '[localParent]',
  standalone: false,
  providers: [{ provide: VALUE, useValue: 'parent' }],
})
class LocalParent {}

@Component({
  selector: 'local-host',
  standalone: false,
  providers: [{ provide: VALUE, useValue: 'host' }],
  template: '<section><span localChild></span></section>',
})
class LocalHost {}

describe('ng-mocks-find-instance-token:scoped outlet', () => {
  it('respects a container provider between the child and a custom outlet', () => {
    TestBed.configureTestingModule({
      declarations: [LocalParent],
      imports: [CommonModule],
    });
    const outlet = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          throw new Error('shadowed outlet provider');
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #body>
          <ng-container localParent><span></span></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('span').injector.get(VALUE)).toBe('parent');
    expect(ngMocks.get('span', VALUE)).toBe('parent');
    expect(ngMocks.findInstance('span', VALUE)).toBe('parent');
    expect(ngMocks.findInstances('span', VALUE)).toEqual(['parent']);
  });

  it('checks the declaration container of a nested template before the outer outlet', () => {
    TestBed.configureTestingModule({
      declarations: [LocalChild, LocalParent],
      imports: [CommonModule],
    });
    const outlet = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          throw new Error('shadowed outlet provider');
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #body>
          <ng-container localParent>
            <ng-template #inner><section><span localChild></span></section></ng-template>
            <ng-container [ngTemplateOutlet]="inner"></ng-container>
          </ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(VALUE)).toBe(
      'parent',
    );
    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(ngMocks.findInstances('section', VALUE)).toEqual([
      'child',
    ]);
  });

  it('checks the component host before the outer outlet', () => {
    TestBed.configureTestingModule({
      declarations: [LocalChild, LocalHost],
      imports: [CommonModule],
    });
    const outlet = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          throw new Error('shadowed outlet provider');
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #body><local-host></local-host></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(VALUE)).toBe('host');
    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
  });

  it('checks the custom outlet before providers at the insertion site', () => {
    let reads = 0;
    TestBed.configureTestingModule({
      declarations: [LocalParent],
      imports: [CommonModule],
    });
    const outlet = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          reads += 1;
          return 'outlet';
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #body><section></section></ng-template>
        <div localParent>
          <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
        </div>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(VALUE)).toBe(
      'outlet',
    );
    expect(reads).toBe(1);
    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(reads).toBe(2);
  });

  it('respects a custom outlet fallback without searching outside the section', () => {
    let reads = 0;
    TestBed.configureTestingModule({
      declarations: [LocalChild, LocalParent],
      imports: [CommonModule],
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            throw new Error('module provider');
          },
        },
      ],
    });
    const outlet = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          reads += 1;
        }
        return token === LABEL ? 'outlet' : fallback;
      },
    };
    MockRender(
      `
        <ng-template #body>
          <div localParent><aside><span localChild></span></aside></div>
          <section><span localChild></span></section>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(LABEL)).toBe(
      'outlet',
    );
    expect(ngMocks.findInstance('aside', VALUE)).toBe('child');
    expect(reads).toBe(0);
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(reads).toBe(1);
  });

  it('keeps an anchor provider lazy when an outlet delegates to the node injector', () => {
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
            return 'anchor';
          },
        },
      ],
    })
    class OutletAnchor {
      public readonly injector = Injector.create({
        providers: [{ provide: LABEL, useValue: 'label' }],
        parent: inject(Injector),
      });
    }

    TestBed.configureTestingModule({
      declarations: [LocalChild, OutletAnchor],
      imports: [CommonModule],
    });
    MockRender(`
      <ng-template #body><section><span localChild></span></section></ng-template>
      <div outletAnchor #anchor="outletAnchor">
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="anchor.injector"></ng-container>
      </div>
    `);

    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(calls).toBe(0);
    expect(ngMocks.find('section').injector.get(VALUE)).toBe(
      'anchor',
    );
    expect(calls).toBe(1);
  });

  it('does not fall through an empty outlet to a failing module provider', () => {
    const failure = new Error('module provider');
    TestBed.configureTestingModule({
      declarations: [LocalChild],
      imports: [CommonModule],
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            throw failure;
          },
        },
      ],
    });
    MockRender(
      `
        <ng-template #body><section><span localChild></span></section></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet: Injector.NULL },
    );

    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(() => ngMocks.get(VALUE)).toThrow(failure);
  });

  it('leaves a shadowed outlet provider lazy while searching the inner section', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      declarations: [LocalParent, LocalChild],
      imports: [CommonModule],
    });
    const outlet = Injector.create({
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return 'outlet';
          },
          deps: [],
        },
      ],
    });
    MockRender(
      `
        <ng-template #body>
          <div localParent><section><span localChild></span></section></div>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(VALUE)).toBe(
      'parent',
    );
    expect(ngMocks.get('section', VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(ngMocks.findInstances('section', VALUE)).toEqual([
      'child',
    ]);
    expect(calls).toBe(0);
    expect(outlet.get(VALUE)).toBe('outlet');
    expect(calls).toBe(1);
  });

  it('does not fall through an unrelated outlet to the module factory', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      declarations: [LocalChild],
      imports: [CommonModule],
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return 'module';
          },
        },
      ],
    });
    const outlet = Injector.create({
      providers: [{ provide: LABEL, useValue: 'outlet' }],
    });
    MockRender(
      `
        <ng-template #body><section><span localChild></span></section></ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outlet"></ng-container>
      `,
      { outlet },
    );

    expect(ngMocks.find('section').injector.get(LABEL)).toBe(
      'outlet',
    );
    expect(ngMocks.findInstance('section', VALUE)).toBe('child');
    expect(calls).toBe(0);
    expect(ngMocks.get(VALUE)).toBe('module');
    expect(calls).toBe(1);
  });
});
