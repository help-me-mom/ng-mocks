import { Directive } from '@angular/core';

import funcParseInputsAndRequiresAttributes from './func.parse-inputs-and-requires-attributes';

@Directive({
  inputs: ['value'],
  selector: 'target',
  standalone: false,
})
class TargetDirective {}

describe('func.parse-inputs-and-requires-attributes', () => {
  it('handles binding.name when no nonMinifiedName', () => {
    const value = {};
    const node: any = {
      injector: {
        elDef: {
          element: {
            publicProviders: {
              test: {
                bindings: [
                  {
                    name: 'name',
                  },
                ],
                nodeIndex: 5,
                provider: {
                  value,
                },
              },
            },
          },
        },
        get: () => new TargetDirective(),
      },
    };

    expect(
      funcParseInputsAndRequiresAttributes(node, 'test'),
    ).toEqual([[], ['name'], 5]);
  });

  it('handles empty token', () => {
    const value = undefined;
    const node: any = {
      injector: {
        elDef: {
          element: {
            publicProviders: {
              test: {
                bindings: [
                  {
                    name: 'name',
                  },
                ],
                nodeIndex: 5,
                provider: {
                  value,
                },
              },
            },
          },
        },
        get: () => new TargetDirective(),
      },
    };

    expect(
      funcParseInputsAndRequiresAttributes(node, 'test'),
    ).toEqual([[], [], 0]);
  });

  it('reads binding metadata without resolving the provider', () => {
    let calls = 0;
    const value = {};
    const node: any = {
      injector: {
        elDef: {
          element: {
            publicProviders: {
              test: {
                bindings: [
                  {
                    name: 'name',
                  },
                ],
                nodeIndex: 5,
                provider: {
                  value,
                },
              },
            },
          },
        },
        get: () => {
          calls += 1;

          return undefined;
        },
      },
    };

    expect(
      funcParseInputsAndRequiresAttributes(node, 'test'),
    ).toEqual([[], ['name'], 5]);
    node.injector.elDef.element.publicProviders.test.provider.value =
      TargetDirective;
    expect(
      funcParseInputsAndRequiresAttributes(node, 'test'),
    ).toEqual([['value'], ['name'], 5]);
    expect(calls).toBe(0);
  });
});
