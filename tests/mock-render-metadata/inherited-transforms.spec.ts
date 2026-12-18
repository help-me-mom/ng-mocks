import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isNgDef,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const calls: string[] = [];

@Directive({
  standalone: true,
  inputs: [
    {
      name: 'value',
      alias: 'amount',
      transform: (value: string) => {
        calls.push('base');
        return Number(value);
      },
    },
  ],
})
class BaseDirective {
  public value: number | string = '';
}

@Directive({
  selector: '[inheritedTransform]',
  standalone: true,
  inputs: [
    {
      name: 'value',
      alias: 'amount',
      transform: (value: string) => {
        calls.push('child');
        return value;
      },
    },
  ],
})
class ChildDirective extends BaseDirective {}

describe('mock-render-metadata:inherited-transforms', () => {
  beforeEach(() => {
    calls.length = 0;
    // The two records have the same names. Only the transform changes.
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [] },
    });
  });

  it('uses the base transform when Angular removes the child input', () => {
    TestBed.configureTestingModule({ imports: [ChildDirective] });
    const fixture = MockRender(
      '<div inheritedTransform amount="4"></div>',
    );
    expect(ngMocks.findInstance(fixture, ChildDirective).value).toBe(
      4,
    );
    expect(calls).toEqual(['base']);
  });

  it('uses the base transform on a mock created while the override is pending', () => {
    TestBed.configureTestingModule({
      imports: [MockDirective(ChildDirective)],
    });
    const fixture = MockRender(
      '<div inheritedTransform amount="4"></div>',
    );
    expect(ngMocks.findInstance(fixture, ChildDirective).value).toBe(
      4,
    );
    expect(calls).toEqual(['base']);
  });

  it('restores the original base transform when only the base outputs change', () => {
    TestBed.overrideDirective(BaseDirective, {
      set: { outputs: [] },
    });
    TestBed.configureTestingModule({
      imports: [MockDirective(ChildDirective)],
    });
    const fixture = MockRender(
      '<div inheritedTransform amount="4"></div>',
    );
    expect(ngMocks.findInstance(fixture, ChildDirective).value).toBe(
      4,
    );
    expect(calls).toEqual(['base']);
  });

  it('uses the recompiled base when the child removes an identical override', async () => {
    const inputs = [
      {
        name: 'value',
        alias: 'amount',
        transform: (value: string) => Number(value) * 10,
      },
    ];
    TestBed.overrideDirective(BaseDirective, { set: { inputs } });
    TestBed.overrideDirective(ChildDirective, { set: { inputs } });
    await TestBed.compileComponents();
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [] },
    });
    TestBed.configureTestingModule({
      imports: [MockDirective(ChildDirective)],
    });
    const fixture = MockRender(
      '<div inheritedTransform amount="4"></div>',
    );
    expect(ngMocks.findInstance(fixture, ChildDirective).value).toBe(
      40,
    );
    expect(calls).toEqual([]);
  });

  describe('after recompiling both directives', () => {
    beforeEach(async () => {
      // The child now inherits a different transform under the same alias.
      TestBed.overrideDirective(BaseDirective, {
        set: {
          inputs: [
            {
              name: 'value',
              alias: 'amount',
              transform: (value: string) => {
                calls.push('override');
                return Number(value) * 10;
              },
            },
          ],
        },
      });
      await TestBed.compileComponents();
    });

    it('uses the new base transform on the real child', () => {
      TestBed.configureTestingModule({ imports: [ChildDirective] });
      const fixture = MockRender(
        '<div inheritedTransform amount="4"></div>',
      );
      expect(
        ngMocks.findInstance(fixture, ChildDirective).value,
      ).toBe(40);
      expect(calls).toEqual(['override']);
    });

    it('uses the new base transform on a mock of the child', () => {
      TestBed.configureTestingModule({
        imports: [MockDirective(ChildDirective)],
      });
      const fixture = MockRender(
        '<div inheritedTransform amount="4"></div>',
      );
      expect(
        ngMocks.findInstance(fixture, ChildDirective).value,
      ).toBe(40);
      expect(calls).toEqual(['override']);
    });

    it('keeps the new base transform while another child override is pending', () => {
      // Read the compiled child before TestBed queues the next override.
      expect(isNgDef(ChildDirective, 'd')).toBe(true);
      TestBed.overrideDirective(ChildDirective, {
        set: { inputs: [] },
      });
      TestBed.configureTestingModule({
        imports: [MockDirective(ChildDirective)],
      });
      const fixture = MockRender(
        '<div inheritedTransform amount="4"></div>',
      );
      expect(
        ngMocks.findInstance(fixture, ChildDirective).value,
      ).toBe(40);
      expect(calls).toEqual(['override']);
    });
  });
});
