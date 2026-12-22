import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[baseField]',
  ['standalone' as never]: false,
  inputs: ['value: original'],
})
class BaseField {
  public value = '';
}

@Directive({
  selector: '[childField]',
  ['standalone' as never]: false,
})
class ChildField extends BaseField {}

/**
 * Ivy applies inherited input overrides while compiling the derived directive.
 * Repeating the same setup must keep the updated input and reuse the compilation.
 */
describe('ngMocks.faster:inherited input override', () => {
  ngMocks.faster();

  it('reuses the compiled input override', async () => {
    let calls = 0;
    // View Engine needs the input directly on the child. Only Ivy inherits the compiled base.
    const ivy = 'ɵdir' in ChildField;
    const builder = MockBuilder(ChildField).beforeCompileComponents(
      bed => {
        calls += 1;
        bed.overrideDirective(BaseField, {
          set: { inputs: ['value: renamed'] },
        });
        bed.overrideDirective(ChildField, {
          set: ivy
            ? { providers: [] }
            : { inputs: ['value: renamed'] },
        });
      },
    );
    const first = await builder;
    TestBed.resetTestingModule();
    expect((await builder) === first).toBe(true);
    expect(calls).toBe(1);
    const fixture = MockRender(
      '<div childField renamed="bound"></div>',
    );
    expect(ngMocks.findInstance(fixture, ChildField).value).toBe(
      'bound',
    );
  });
});
