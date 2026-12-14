import { Directive } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';

@Directive({ standalone: true })
class TargetDirective {}

describe('resolve-queued-bindings', () => {
  it('applies queued selector changes without a compiler resolver', () => {
    // View Engine queues the selector separately from the input and output lists.
    TestBed.overrideDirective(TargetDirective, {
      set: { selector: '[first]' },
    });
    TestBed.overrideDirective(TargetDirective, {
      remove: { selector: '[first]' },
    });
    TestBed.overrideDirective(TargetDirective, {
      add: { selector: '[second]' },
    });

    const testBed = getTestBed() as unknown as { _compiler: unknown };
    const compiler = testBed._compiler;
    try {
      testBed._compiler = undefined;
      expect(
        coreReflectDirectiveResolve(TargetDirective).selector,
      ).toBe('[second]');
    } finally {
      testBed._compiler = compiler;
    }
  });

  it('clears only the explicitly undefined list without a compiler resolver', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs: ['value'], outputs: ['changed'] },
    });
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs: undefined },
    });

    const testBed = getTestBed() as unknown as { _compiler: unknown };
    const compiler = testBed._compiler;
    try {
      testBed._compiler = undefined;
      const metadata = coreReflectDirectiveResolve(TargetDirective);
      expect(metadata.inputs).toEqual([]);
      expect(metadata.outputs).toEqual(['changed']);
    } finally {
      testBed._compiler = compiler;
    }
  });

  it('applies queued class bindings when TestBed exposes no compiler resolver', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs: ['value: old'], outputs: ['changed'] },
    });
    TestBed.overrideDirective(TargetDirective, {
      remove: { inputs: ['value: old'] },
      add: { inputs: ['value: current'] },
    });

    // The root runner always has Ivy. View Engine runs the public override specs.
    const testBed = getTestBed() as unknown as { _compiler: unknown };
    const compiler = testBed._compiler;
    try {
      testBed._compiler = null;
      const metadata = coreReflectDirectiveResolve(TargetDirective);
      expect(metadata.inputs).toEqual(['value: current']);
      expect(metadata.outputs).toEqual(['changed']);
    } finally {
      testBed._compiler = compiler;
    }
  });
});
