import { TestBed } from '@angular/core/testing';

import { installTemplateOverrides } from './ng-mocks-template-overrides';

describe('ng-mocks-template-overrides', () => {
  it('preserves the compiler result when the TestBed does not expose its queues', () => {
    // The installed TestBed always has both queues. Other implementations
    // can expose the compile hook without exposing pending declarations.
    const result = {};
    let calls = 0;
    const compiler = {
      compileTypesSync: () => {
        calls += 1;
        return result;
      },
    };
    installTemplateOverrides({
      _compiler: compiler,
      overrideComponent: TestBed.overrideComponent,
      overrideDirective: TestBed.overrideDirective,
      overridePipe: TestBed.overridePipe,
    });
    expect(compiler.compileTypesSync()).toBe(result);
    expect(calls).toBe(1);
  });
});
