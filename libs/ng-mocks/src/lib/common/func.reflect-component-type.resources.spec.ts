import { ResourceLoader } from '@angular/compiler';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { checkComponentResources } from './func.reflect-component-type';

// Check the JIT getter independently of Angular's resource queue.
// The public cases in tests/issue-15004/pending.spec.ts also run on older Ivy compilers.
describe('funcReflectComponentType:resources', () => {
  beforeEach(() => TestBed.compileComponents());

  it('recognizes a resolved component with a retained template URL', async () => {
    class TargetComponent {}
    Component({ standalone: false, templateUrl: 'target.html' })(
      TargetComponent,
    );
    expect(checkComponentResources(TargetComponent)).toBe(true);

    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: { get: () => Promise.resolve('loaded') },
        },
      ],
    });
    await TestBed.configureTestingModule({
      declarations: [TargetComponent],
    }).compileComponents();

    expect(checkComponentResources(TargetComponent)).toBe(false);
  });

  it('detects an unresolved stylesheet on an inline template', () => {
    class StyledComponent {}
    const metadata = {
      template: 'inline',
      styleUrls: ['pending.css'],
    };
    Component(metadata)(StyledComponent);

    expect(checkComponentResources(StyledComponent, metadata)).toBe(
      true,
    );
  });

  it('skips declarations without a component annotation', () => {
    class TargetService {}
    expect(checkComponentResources(TargetService)).toBe(false);
  });

  it('leaves external metadata without a JIT getter alone', () => {
    class CompiledComponent {
      public static readonly ɵcmp = {};
    }
    class DecoratedComponent {}
    const metadata = { templateUrl: 'target.html' };
    expect(checkComponentResources(CompiledComponent, metadata)).toBe(
      false,
    );
    expect(
      checkComponentResources(DecoratedComponent, metadata),
    ).toBe(false);
  });

  it('preserves unrelated compilation errors', () => {
    class InvalidComponent {
      public static get ɵcmp(): never {
        throw new Error('invalid component');
      }
    }

    expect(() =>
      checkComponentResources(InvalidComponent, {
        templateUrl: 'invalid.html',
      }),
    ).toThrow(new Error('invalid component'));
  });
});
