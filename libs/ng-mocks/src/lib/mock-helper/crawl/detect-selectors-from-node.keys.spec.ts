import { DebugElement, Directive } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';
import { anchorInputs } from '../../mock-render/func.binding';

import detectSelectorsFromNode from './detect-selectors-from-node';

@Directive({ selector: '[title],[value]' })
class Label {}

/**
 * The wrapper stores parameter keys while CSS selectors use attribute names.
 * Keep a symbol key distinct from an attribute with the same description.
 */
describe('detect-selectors-from-node:parameter keys', () => {
  it('includes only string names when matching a generated host', () => {
    const node = new DebugElement(document.createElement('div'));
    coreDefineProperty(node, 'providerTokens', [Label]);
    coreDefineProperty(node, 'injector', { _tNode: { attrs: [] } });
    anchorInputs.set(node.nativeNode, ['title', Symbol('value')]);
    expect(detectSelectorsFromNode(node)).toEqual([['[title]'], []]);
  });
});
