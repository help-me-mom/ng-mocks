import { DebugNode } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';
import { ngMocks } from '../mock-helper';

/**
 * An isolated template can have no parent or captured sibling group.
 * Its comment must not become visible text or consume a neighboring label.
 */
describe('format-handler:detached anchor', () => {
  it('preserves selected siblings of a comment inserted outside the Angular view', () => {
    const host = document.createElement('div');
    const anchor = new DebugNode(document.createComment('body'));
    coreDefineProperty(anchor, 'injector', {});
    const label = document.createTextNode('label');
    host.append(anchor.nativeNode, label);
    expect(ngMocks.formatText([anchor, label])).toEqual([
      '',
      'label',
    ]);
  });

  it('keeps the selected label when the comment has no debug parent', () => {
    const anchor = new DebugNode(document.createComment('body'));
    coreDefineProperty(anchor, 'injector', {});
    const label = document.createTextNode('label');
    expect(ngMocks.formatText([anchor, label])).toEqual([
      '',
      'label',
    ]);
  });
});
