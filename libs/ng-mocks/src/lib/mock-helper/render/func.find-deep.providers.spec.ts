import {
  Component,
  ContentChild,
  ContentChildren,
  ElementRef,
  getDebugNode,
  QueryList,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import findDeep from './func.find-deep';

@Component({ template: '' })
class Slots {
  @ContentChild('action') public action!: () => void;
  @ContentChildren('slot') public slots!: QueryList<
    TemplateRef<object>
  >;
  @ContentChildren(TemplateRef) public templates!: QueryList<
    TemplateRef<object>
  >;
}

/**
 * The root compiler uses Ivy. Supply View Engine's provider records and
 * the single-container form used by early content queries. The public
 * ng-mocks-render suites cover the same selections with compiled providers.
 */
describe('func.find-deep:provider queries', () => {
  it('aligns a template after an empty View Engine multi provider', () => {
    const first = document.createComment('empty');
    const second = document.createComment('slot');
    const node = getDebugNode(first)!;
    const providers: Record<string, unknown> = {};
    const elDef = { element: { publicProviders: providers } };
    providers.slot = {
      parent: elDef,
      nodeIndex: 0,
      provider: { token: 'slot' },
    };
    coreDefineProperty(node, 'injector', {
      elDef,
      view: { nodes: [{ instance: [] }] },
    });
    coreDefineProperty(node, 'providerTokens', ['slot']);
    coreDefineProperty(getDebugNode(second)!, 'providerTokens', []);
    coreDefineProperty(getDebugNode(second)!, 'injector', {});
    const template = Object.create(TemplateRef.prototype);
    const group = new QueryList<Pick<ViewContainerRef, 'element'>>();
    const target = { element: new ElementRef(second) };
    group.reset([{ element: new ElementRef(first) }, target]);
    const entry = {
      __ngMocks: true,
      __ngMocksConfig: { queryScanKeys: ['slots'] },
      __ngMocksCtor: { mockOf: Slots },
      slots: template,
      __ngMocksVcr_slots: group,
    };
    expect(
      findDeep(
        entry,
        ref => ref === template,
        container => container === target,
      ),
    ).toBe(true);
  });

  it('does not execute a callback registered under a string token on a single anchor', () => {
    const anchor = document.createComment('action');
    const node = getDebugNode(anchor)!;
    coreDefineProperty(node, 'providerTokens', ['action']);
    coreDefineProperty(node, 'injector', {});
    let calls = 0;
    const entry = {
      __ngMocks: true,
      __ngMocksConfig: { queryScanKeys: ['action'] },
      __ngMocksCtor: { mockOf: Slots },
      action: () => {
        calls += 1;
      },
      __ngMocksVcr_action: { element: new ElementRef(anchor) },
    };
    expect(
      findDeep(
        entry,
        () => true,
        () => true,
      ),
    ).toBe(false);
    expect(calls).toBe(0);
  });

  it('reads the template from a single query without a browser debug node', () => {
    const template = Object.create(TemplateRef.prototype);
    const target = { element: new ElementRef({}) };
    const entry = {
      __ngMocks: true,
      __ngMocksConfig: { queryScanKeys: ['action'] },
      __ngMocksCtor: { mockOf: Slots },
      action: () => template,
      __ngMocksVcr_action: target,
    };
    expect(
      findDeep(
        entry,
        ref => ref === template,
        container => container === target,
      ),
    ).toBe(true);
  });

  it('keeps an ordinary TemplateRef query in container order', () => {
    const template = Object.create(TemplateRef.prototype);
    const target = {
      element: new ElementRef(document.createComment('template')),
    };
    const group = new QueryList<Pick<ViewContainerRef, 'element'>>();
    group.reset([target]);
    const entry = {
      __ngMocks: true,
      __ngMocksConfig: { queryScanKeys: ['templates'] },
      __ngMocksCtor: { mockOf: Slots },
      templates: template,
      __ngMocksVcr_templates: group,
    };
    expect(
      findDeep(
        entry,
        ref => ref === template,
        container => container === target,
      ),
    ).toBe(true);
  });
});
