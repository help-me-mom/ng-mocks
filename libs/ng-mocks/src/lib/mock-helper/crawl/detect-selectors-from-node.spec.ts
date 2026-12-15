import {
  Component,
  DebugElement,
  DebugNode,
  Directive,
  Input,
} from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import detectSelectorsFromNode, {
  hasTemplateBinding,
} from './detect-selectors-from-node';

describe('detect-selectors-from-node', () => {
  describe('classic', () => {
    // The root suite cannot produce View Engine's attribute tuples or anchor records.
    it('matches the fixed class and attribute of a View Engine element', () => {
      @Directive({
        selector: '.action[save],.action[open],.other[save]',
      })
      class TargetDirective {}

      const node = new DebugElement(document.createElement('button'));
      const elDef = {
        element: {
          attrs: [
            [null, 'class', 'primary action'],
            [null, 'save', ''],
          ],
          publicProviders: {},
        },
      };
      elDef.element.publicProviders = {
        target: {
          parent: elDef,
          flags: 16_384,
          bindings: [],
          provider: {
            token: TargetDirective,
            value: TargetDirective,
          },
        },
      };
      coreDefineProperty(node, 'injector', { elDef });

      expect(detectSelectorsFromNode(node)).toEqual([
        ['.action[save]'],
        [],
      ]);
    });

    it('distinguishes a fixed View Engine attribute from a bound input', () => {
      @Directive({ selector: 'input' })
      class RadioDirective {
        @Input() public value = '';
        @Input() public name = '';
      }

      const node = new DebugElement(document.createElement('input'));
      const elDef = {
        element: {
          attrs: [[null, 'value', 'native']],
          publicProviders: {},
        },
      };
      elDef.element.publicProviders = {
        radio: {
          parent: elDef,
          flags: 16_384,
          bindings: [{ name: 'value' }, { name: 'name' }],
          provider: {
            token: RadioDirective,
            value: RadioDirective,
          },
        },
      };
      coreDefineProperty(node, 'injector', { elDef });

      expect(hasTemplateBinding(node, 'value', 'native')).toBe(false);
      expect(hasTemplateBinding(node, 'value', false)).toBe(true);
      expect(hasTemplateBinding(node, 'name')).toBe(true);
      expect(hasTemplateBinding(node, 'missing')).toBe(false);
    });

    it('retains the declared alternatives when a template has no attribute metadata', () => {
      @Directive({ selector: '[row],[cell]' })
      class TargetDirective {}

      const node = new DebugNode(document.createComment('template'));
      const elDef = { element: { attrs: null, publicProviders: {} } };
      elDef.element.publicProviders = {
        target: {
          parent: elDef,
          flags: 16_384,
          bindings: [],
          provider: {
            token: TargetDirective,
            value: TargetDirective,
          },
        },
      };
      coreDefineProperty(node, 'injector', { elDef });

      expect(detectSelectorsFromNode(node)).toEqual([
        ['[row],[cell]'],
        [],
      ]);
    });

    it('goes via public providers', () => {
      @Component({
        selector: 'target',
        standalone: false,
        template: 'target',
      })
      class TargetComponent {
        @Input() public attr = 'value';
      }

      const instance = new TargetComponent();
      const node: any = {
        injector: {
          elDef: {
            element: {
              publicProviders: {
                test: {
                  bindings: [{ name: 'attr' }],
                  nodeIndex: 0,
                  provider: {
                    value: TargetComponent,
                  },
                },
                testDuplicate: {
                  bindings: [{ name: 'attr' }],
                  nodeIndex: 0,
                  provider: {
                    value: TargetComponent,
                  },
                },
              },
            },
          },
          get: (def: any) =>
            def === TargetComponent ? instance : undefined,
          view: {
            nodes: [
              {
                instance,
              },
            ],
          },
        },
        providerTokens: [],
      };

      node.injector.elDef.element.publicProviders.test.parent =
        node.injector.elDef;
      node.injector.elDef.element.publicProviders.testDuplicate.parent =
        node.injector.elDef;

      expect(detectSelectorsFromNode(node)).toEqual([[], ['attr']]);
    });
  });

  describe('ivy', () => {
    it('keeps the matched tag and attribute when Ivy stores the tag in tagName', () => {
      // The root compiler uses value. Earlier Ivy records use tagName.
      @Directive({ selector: 'div,span,[data-span]' })
      class TargetDirective {}

      const node = new DebugElement(document.createElement('span'));
      coreDefineProperty(node, 'providerTokens', [TargetDirective]);
      coreDefineProperty(node, 'injector', {
        _tNode: {
          tagName: 'span',
          attrs: ['data-span', ''],
          directiveStart: 1,
          directiveEnd: 2,
        },
      });

      expect(detectSelectorsFromNode(node)).toEqual([
        ['span,[data-span]'],
        [],
      ]);
    });

    it('handles empty node', () => {
      const node: any = {
        injector: {},
        providerTokens: [],
      };
      expect(detectSelectorsFromNode(node)).toEqual([[], []]);
    });

    it('scans attributes', () => {
      const node: any = {
        injector: {
          _tNode: {
            attrs: ['1', '2', '3', '4', 3, '5', '6'],
          },
        },
        providerTokens: [],
      };
      expect(detectSelectorsFromNode(node)).toEqual([[], []]);
    });

    it('scans attributes and inputs', () => {
      const node: any = {
        injector: {
          _tNode: {
            attrs: ['1', '2', '3', '4', 3, '5', '6'],
            inputs: {
              1: true,
              3: true,
              5: true,
              6: true,
            },
          },
        },
        providerTokens: [],
      };
      expect(detectSelectorsFromNode(node)).toEqual([
        [],
        ['1', '3', '5', '6'],
      ]);
    });

    it('keeps binding names around namespace and projection metadata', () => {
      const node = new DebugElement(document.createElement('div'));
      coreDefineProperty(node, 'providerTokens', []);
      coreDefineProperty(node, 'injector', {
        _tNode: {
          // The compiler can omit these sections when it transforms a template.
          attrs: [
            0,
            'urn:test',
            'namespaced',
            'value',
            'ordinary',
            'value',
            3,
            'bound',
            4,
            'structural',
            5,
            ['', 'projected', ''],
            6,
            'translated',
          ],
          inputs: {
            namespaced: [5],
            value: [5],
            ordinary: [5],
            bound: [5],
            structural: [5],
            projected: [5],
            translated: [5],
          },
        },
      });

      expect(detectSelectorsFromNode(node)).toEqual([
        [],
        ['ordinary', 'bound', 'structural', 'translated'],
      ]);
    });

    it('ignores a styling range without its view data', () => {
      const node = new DebugElement(document.createElement('div'));
      coreDefineProperty(node, 'providerTokens', []);
      coreDefineProperty(node, 'injector', {
        _tNode: { classBindings: 1 << 17, inputs: { class: [5] } },
      });

      expect(detectSelectorsFromNode(node)).toEqual([[], []]);
    });

    it('finds exposed host inputs without an ordinary input map', () => {
      const node = new DebugElement(document.createElement('div'));
      coreDefineProperty(node, 'providerTokens', []);
      coreDefineProperty(node, 'injector', {
        _tNode: {
          attrs: [3, 'exposed'],
          hostDirectiveInputs: { exposed: [5, 'original'] },
          inputs: null,
        },
      });

      expect(detectSelectorsFromNode(node)).toEqual([
        [],
        ['exposed'],
      ]);
    });

    it('deduplicates ordinary and exposed host inputs in binding order', () => {
      const node = new DebugElement(document.createElement('div'));
      coreDefineProperty(node, 'providerTokens', []);
      coreDefineProperty(node, 'injector', {
        _tNode: {
          attrs: [
            'ordinary',
            'value',
            3,
            'shared',
            'exposed',
            'shared',
          ],
          hostDirectiveInputs: {
            exposed: [5, 'original'],
            shared: [5, 'shared'],
          },
          inputs: { ordinary: [6], shared: [6] },
        },
      });

      expect(detectSelectorsFromNode(node)).toEqual([
        [],
        ['ordinary', 'shared', 'exposed'],
      ]);
    });

    it('requires a host input binding on the current node', () => {
      const node = new DebugElement(document.createElement('div'));
      coreDefineProperty(node, 'providerTokens', []);
      coreDefineProperty(node, 'injector', {
        _tNode: {
          attrs: [3, 'ordinary'],
          hostDirectiveInputs: { exposed: [5, 'original'] },
          inputs: { ordinary: [6] },
        },
      });

      expect(detectSelectorsFromNode(node)).toEqual([
        [],
        ['ordinary'],
      ]);
    });
  });
});
