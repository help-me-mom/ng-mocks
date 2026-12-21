import {
  Component,
  DebugElement,
  DebugNode,
  Directive,
  HostBinding,
  HostListener,
} from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import detectSelectorsFromNode from './detect-selectors-from-node';

// The root compiler uses Ivy. The spread test in ng-mocks-reveal/output-selector
// exercises these element definitions on View Engine.
/**
 * View Engine can record native properties and host bindings alongside
 * template bindings. Check which selector actually matched the anchor,
 * including mapped property names, outputs and embedded views.
 */
describe('View Engine selector bindings', () => {
  it('removes a component host property even when Angular maps the native name', () => {
    @Component({
      selector: 'input[readOnly],input[locked]',
      host: { class: 'editor', '[readonly]': 'true' },
      template: '',
    })
    class EditorComponent {}

    const node = new DebugElement(document.createElement('input'));
    const elDef = {
      element: {
        name: 'input',
        publicProviders: {},
        attrs: [[null, 'locked', '']],
      },
      bindings: [{ name: 'readOnly', flags: 8 }],
    };
    elDef.element.publicProviders = {
      editor: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        provider: { token: EditorComponent, value: EditorComponent },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([
      ['input[locked]'],
      [],
    ]);
  });

  it('uses the known tag to rule out impossible alternatives on a static anchor', () => {
    @Directive({
      selector:
        'ng-template[header],ng-container[body],[editor]:not(ng-container),[toolbar]:not(ng-template)',
    })
    class SlotDirective {}

    const node = new DebugNode(document.createComment('template'));
    const elDef = {
      element: {
        publicProviders: {},
        template: {} as object | undefined,
      },
    };
    elDef.element.publicProviders = {
      slot: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        provider: { token: SlotDirective, value: SlotDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([
      ['ng-template[header],[editor]'],
      [],
    ]);
    elDef.element.template = undefined;
    expect(detectSelectorsFromNode(node)).toEqual([
      ['ng-container[body],[toolbar]'],
      [],
    ]);
  });

  it('distinguishes an embedded view from a container without a native tag', () => {
    @Directive({
      selector: 'ng-template[opened],ng-container[opened],[closed]',
    })
    class PanelDirective {}

    const node = new DebugNode(document.createComment('template'));
    const elDef = {
      element: {
        publicProviders: {},
        template: {} as object | undefined,
      },
      outputs: [],
    };
    elDef.element.publicProviders = {
      panel: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        outputs: [{ eventName: 'opened' }],
        provider: { token: PanelDirective, value: PanelDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([
      ['ng-template[opened]'],
      [],
    ]);
    elDef.element.template = undefined;
    expect(detectSelectorsFromNode(node)).toEqual([
      ['ng-container[opened]'],
      [],
    ]);
  });

  it('uses the output registered on a template directive when the anchor has no events', () => {
    @Directive({ selector: '[opened],[closed]' })
    class PanelDirective {}

    const node = new DebugNode(document.createComment('template'));
    const elDef = { element: { publicProviders: {} }, outputs: [] };
    elDef.element.publicProviders = {
      panel: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        outputs: [{ eventName: 'opened' }],
        provider: { token: PanelDirective, value: PanelDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([['[opened]'], []]);
  });

  it('recognizes the template spelling when the view only has the native property name', () => {
    @Directive({ selector: 'input[readonly],[cancel]' })
    class InputDirective {}

    const node = new DebugElement(document.createElement('input'));
    const elDef = {
      element: { name: 'input', publicProviders: {} },
      bindings: [{ name: 'readOnly', flags: 8 }],
    };
    elDef.element.publicProviders = {
      editor: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        provider: { token: InputDirective, value: InputDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([
      ['input[readonly]'],
      [],
    ]);
  });

  it('uses element properties and events for matching without reporting directive inputs', () => {
    @Directive({
      selector:
        'button[saved],button[disabled],[cancel],[title],[resize]',
    })
    class ActionDirective {}

    const node = new DebugElement(document.createElement('button'));
    const elDef = {
      element: { name: 'button', publicProviders: {} },
      bindings: [
        { name: 'disabled', flags: 8 },
        { name: 'title', flags: 1 },
      ],
      outputs: [
        { eventName: 'saved' },
        { eventName: 'resize', target: 'window' },
      ],
    };
    elDef.element.publicProviders = {
      action: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        provider: { token: ActionDirective, value: ActionDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([
      ['button[saved],button[disabled]'],
      [],
    ]);
  });

  it('excludes host events and properties declared by decorators and metadata', () => {
    @Directive({
      selector: '[saved],[disabled],[cancel],[title],[click]',
      host: {
        '[title]': 'label',
        '(click)': 'save()',
        '[attr.aria-label]': 'label',
      },
    })
    class ActionDirective {
      public label = 'Save';
      @HostBinding('disabled') public disabled = true;
      @HostListener('saved') public save(): void {}
    }

    const node = new DebugElement(document.createElement('button'));
    const elDef = {
      element: {
        name: 'button',
        publicProviders: {},
        attrs: [[null, 'cancel', '']],
      },
      bindings: [
        { name: 'disabled', flags: 8 },
        { name: 'title', flags: 8 },
      ],
      outputs: [{ eventName: 'saved' }, { eventName: 'click' }],
    };
    elDef.element.publicProviders = {
      action: {
        parent: elDef,
        flags: 16_384,
        bindings: [],
        provider: { token: ActionDirective, value: ActionDirective },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });

    expect(detectSelectorsFromNode(node)).toEqual([['[cancel]'], []]);

    // View Engine appends the host binding after any matching template binding.
    elDef.bindings.unshift({ name: 'disabled', flags: 8 });
    expect(detectSelectorsFromNode(node)).toEqual([
      ['[disabled],[cancel]'],
      [],
    ]);
  });
});
