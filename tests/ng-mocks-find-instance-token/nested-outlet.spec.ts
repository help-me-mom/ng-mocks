import { CommonModule } from '@angular/common';
import {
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
  selector: '[outletAnchor]',
  standalone: false,
  exportAs: 'outletAnchor',
})
class InsertionAnchor {
  public readonly injector = inject(Injector);
}

describe('ng-mocks-find-instance-token:nested outlet', () => {
  it('continues to the outer injector when the inner outlet returns its fallback', () => {
    let reads = 0;
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const outer = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          reads += 1;
          return 'outer';
        }
        return fallback;
      },
    };
    const inner = {
      get: (token: unknown, fallback: unknown) =>
        token === LABEL ? 'inner' : fallback,
    };
    MockRender(
      `
        <ng-template #body>
          <ng-template #content><section></section></ng-template>
          <ng-container [ngTemplateOutlet]="content" [ngTemplateOutletInjector]="inner"></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outer"></ng-container>
      `,
      { inner, outer },
    );

    const section = ngMocks.find('section');
    expect(section.injector.get(LABEL)).toBe('inner');
    expect(section.injector.get(VALUE)).toBe('outer');
    expect(reads).toBe(1);
    expect(ngMocks.get(section, VALUE, undefined)).toBeUndefined();
    expect(reads).toBe(2);
  });

  it('passes through an unrelated native injector to a custom outlet with a provider map', () => {
    let reads = 0;
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const records = new Map<unknown, string>([[VALUE, 'outer']]);
    const outer = {
      records,
      get: (token: unknown, fallback: unknown) => {
        if (records.has(token)) {
          reads += 1;
          return records.get(token);
        }
        return fallback;
      },
    };
    const inner = Injector.create({
      providers: [{ provide: LABEL, useValue: 'inner' }],
    });
    MockRender(
      `
        <ng-template #body>
          <ng-template #content><section></section></ng-template>
          <ng-container [ngTemplateOutlet]="content" [ngTemplateOutletInjector]="inner"></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outer"></ng-container>
      `,
      { inner, outer },
    );

    const section = ngMocks.find('section');
    expect(section.injector.get(LABEL)).toBe('inner');
    expect(section.injector.get(VALUE)).toBe('outer');
    expect(reads).toBe(1);
    expect(ngMocks.get(section, VALUE, undefined)).toBeUndefined();
    expect(reads).toBe(2);
  });

  it('continues through the insertion node when it belongs to the outer view', () => {
    let reads = 0;
    TestBed.configureTestingModule({
      declarations: [InsertionAnchor],
      imports: [CommonModule],
    });
    const outer = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          reads += 1;
          return 'outer';
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #body>
          <ng-template #content><section></section></ng-template>
          <ng-container outletAnchor #anchor="outletAnchor"
            [ngTemplateOutlet]="content" [ngTemplateOutletInjector]="anchor.injector"></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outer"></ng-container>
      `,
      { outer },
    );

    const section = ngMocks.find('section');
    expect(section.injector.get(VALUE)).toBe('outer');
    expect(reads).toBe(1);
    expect(ngMocks.get(section, VALUE, undefined)).toBeUndefined();
    expect(reads).toBe(2);
  });

  it('follows the insertion injector when a sibling template supplies the content', () => {
    let reads = 0;
    TestBed.configureTestingModule({
      declarations: [InsertionAnchor],
      imports: [CommonModule],
    });
    const outer = {
      get: (token: unknown, fallback: unknown) => {
        if (token === VALUE) {
          reads += 1;
          return 'outer';
        }
        return fallback;
      },
    };
    MockRender(
      `
        <ng-template #content><section></section></ng-template>
        <ng-template #body>
          <ng-container outletAnchor #anchor="outletAnchor"
            [ngTemplateOutlet]="content" [ngTemplateOutletInjector]="anchor.injector"></ng-container>
        </ng-template>
        <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletInjector]="outer"></ng-container>
      `,
      { outer },
    );

    const section = ngMocks.find('section');
    expect(section.injector.get(VALUE)).toBe('outer');
    expect(reads).toBe(1);
    expect(ngMocks.get(section, VALUE, undefined)).toBeUndefined();
    expect(reads).toBe(2);
  });
});
