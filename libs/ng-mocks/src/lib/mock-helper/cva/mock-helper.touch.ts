import { DebugElement } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import coreDefineProperty from '../../common/core.define-property';
import coreForm from '../../common/core.form';
import { DebugNodeSelector, Type } from '../../common/core.types';
import { getInstanceConstructor } from '../../mock-service/helper.extract-property-descriptor';
import { hasTemplateBinding } from '../crawl/detect-selectors-from-node';
import mockHelperTrigger from '../events/mock-helper.trigger';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl from './func.get-model-control';
import funcGetVca, { getMockAccessor, getNgControl, getVcaMethod } from './func.get-vca';
import { getBoundFormField, isNativeFormElement } from './func.has-native-form-field';
import isNativeControl, { exposesCallback, hasFormListener, isDisabledControl } from './func.is-native-control';
import markForNextCheck from './func.mark-for-next-check';

const getKnownTouch = (valueAccessor: any): (() => void) | undefined => {
  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    return () => valueAccessor.markAsTouched();
  }

  const mock = getMockAccessor(valueAccessor);
  return mock ? () => mock.__simulateTouch() : undefined;
};

interface TemplateNode {
  name?: string;
  attrs?: Array<{ name: string }>;
  children?: TemplateNode[];
}

const bindsBlur = (nodes: TemplateNode[], tags: Set<string>): boolean => {
  for (const node of nodes) {
    if (node.name && tags.has(node.name) && node.attrs) {
      for (const attr of node.attrs) {
        if (attr.name === '(blur)' || attr.name === 'on-blur') {
          return true;
        }
      }
    }
    if (node.children && bindsBlur(node.children, tags)) {
      return true;
    }
  }
  return false;
};

// View Engine merges the default accessor's blur with template events.
// The compiled template retains the original bindings, including TestBed overrides.
const classicEditorBlur = (el: DebugElement, tags: Set<string>) => {
  type Template = { compMeta: { template: { htmlAst: { rootNodes: TemplateNode[] } } } };
  type Compiler = { _compiledTemplateCache: Map<unknown, Template> };
  const bed = getTestBed() as { _compiler?: { _compiler?: { _delegate?: Compiler } } };
  const compiler = bed._compiler?._compiler?._delegate;
  const template = compiler?._compiledTemplateCache?.get(getInstanceConstructor(el.componentInstance));
  const nodes = template?.compMeta.template.htmlAst?.rootNodes;
  return !!nodes && bindsBlur(nodes, tags);
};

// A component can style the host on focusout while its own editor handles blur.
// Hidden submission fields cannot receive focus. Leave projected editors alone.
const getTouchEditor = (el: DebugElement) => {
  const editors = el.queryAll(
    child => isNativeFormElement(child) && child.nativeElement.type !== 'hidden' && !child.nativeElement.hidden,
  );
  const editor = editors[0];
  if (
    editors.length === 1 &&
    editor.componentInstance === el.componentInstance &&
    editor.providerTokens.indexOf(coreForm.NgControl) === -1 &&
    hasFormListener(editor, ['blur'])
  ) {
    return { target: editor, fallback: false };
  }
  // The host can wait for focus to settle before reporting a touch. Only
  // fall back to a callback when the component binds blur on its own editor.
  let classic: Set<string> | undefined;
  for (const child of editors) {
    if (child.componentInstance !== el.componentInstance) {
      continue;
    }
    if (hasTemplateBinding(child, 'blur')) {
      return { target: el, fallback: true };
    }
    if ('elDef' in child.injector && hasFormListener(child, ['blur'])) {
      (classic ??= new Set()).add(child.nativeElement.localName);
    }
  }
  return { target: el, fallback: !!classic && classicEditorBlur(el, classic) };
};

// FormField calls markAsTouched on every blur, including when touched() is already true.
// Observe the current field only while the host handles the event.
const reportsFieldTouch = (
  state: { markAsTouched(...args: unknown[]): void; disabled(): boolean },
  dispatch: () => void,
) => {
  const key = 'markAsTouched';
  const original = Object.getOwnPropertyDescriptor(state, key);
  const mark = state[key];
  let reported = false;
  coreDefineProperty(state, key, (...args: unknown[]) => {
    reported = true;
    return mark.apply(state, args);
  });
  try {
    dispatch();
  } finally {
    if (original) {
      Object.defineProperty(state, key, original);
    } else {
      Reflect.deleteProperty(state, key);
    }
  }
  return reported || state.disabled();
};

// Several editors or an independent NgControl cannot identify the intended field.
// Let the host handle focusout before using a registered callback.
// Angular writes _pendingTouched on every callback, even after markAsTouched or
// before submit. Observe just this event without clearing an earlier queued touch.
const reportsTouch = (el: DebugElement, dispatch: () => void) => {
  // A selected component accessor always comes from a local NgControl.
  const control = getNgControl(el).control;
  const key = '_pendingTouched';
  let field = control && Object.getOwnPropertyDescriptor(control, key);
  if (!(control instanceof coreForm.FormControl) || (field && (!field.configurable || !field.writable))) {
    const binding = getBoundFormField(el);
    if (binding && 'field' in binding && typeof binding.field === 'function') {
      return reportsFieldTouch(binding.field()(), dispatch);
    }
    dispatch();
    return true;
  }
  let reported = false;
  Object.defineProperty(control, key, {
    configurable: true,
    enumerable: field?.enumerable,
    get: () => field?.value,
    set: (value: boolean) => {
      // Older controls create the field on the first blur. A parent can
      // reset it again before the same focusout finishes bubbling.
      field ??= { configurable: true, enumerable: true, writable: true };
      field.value = value;
      reported ||= value;
    },
  });
  try {
    dispatch();
  } finally {
    if (field) {
      Object.defineProperty(control, key, field);
    } else {
      Reflect.deleteProperty(control, key);
    }
  }
  return reported || control.disabled;
};

// Some test DOMs move focus without focusin and cannot return focus to the
// window via blur(). Transfer it outside the fixture without focusing another
// control in the document. Browsers ignore focus on a detached element.
const releaseDetachedFocus = (document: Document) => {
  const fragment = document.createDocumentFragment();
  // eslint-disable-next-line unicorn/prefer-dom-node-append -- Legacy DOMs lack DocumentFragment.append.
  const target = fragment.appendChild(document.createElement('button'));
  try {
    target.focus();
  } finally {
    // eslint-disable-next-line unicorn/prefer-dom-node-remove -- Keep the matching legacy DOM operation.
    fragment.removeChild(target);
  }
};

// A composite control can forward focus without listening for focusout.
// Send the bubbling event only if the control needs it and the editor did not send it.
const triggerFocus = (
  el: DebugElement,
  event: 'focus' | 'blur',
  mode: 'forward' | 'bubble' | undefined,
  focus?: { editor: HTMLElement; bubbled: boolean },
) => {
  if (!mode) {
    mockHelperTrigger(el, event);
    return undefined;
  }
  const host: HTMLElement = el.nativeElement;
  // A parent shadow root reports the focused control. The document only sees its host.
  const root = host.getRootNode?.();
  const scope = root && 'activeElement' in root ? root : host.ownerDocument;
  const editor = focus?.editor;
  const name = event === 'focus' ? 'focusin' : 'focusout';
  let received = false;
  const record = () => {
    received = true;
  };
  const capture = true;
  Element.prototype.addEventListener.call(host, name, record, capture);
  try {
    if (editor && !focus.bubbled && editor === scope.activeElement && host.contains(editor)) {
      releaseDetachedFocus(host.ownerDocument);
    }
    if (editor === host) {
      // The browser delivers blur to the host even when focus is inside its shadow root.
      if (host === scope.activeElement) {
        const inner = host.shadowRoot?.activeElement;
        (inner instanceof HTMLElement ? inner : host).blur();
      }
    } else {
      mockHelperTrigger(el, event);
      // A regular descendant's blur stays local. Release it before the next editor receives focus.
      if (!received && editor && editor === scope.activeElement && host.contains(editor)) {
        editor.blur();
      }
    }
  } finally {
    Element.prototype.removeEventListener.call(host, name, record, capture);
  }
  if (!received && mode === 'bubble') {
    mockHelperTrigger(el, name);
  }
  const active = scope.activeElement;
  return active instanceof HTMLElement && host.contains(active) ? { editor: active, bubbled: received } : undefined;
};

const keys = [
  'onTouched',
  'onTouchedCallback',
  'onTouchedCb',
  'onTouchedClb',
  'onTouchedFn',

  '_onTouched',
  '_onTouchedCallback',
  '_onTouchedCb',
  '_onTouchedClb',
  '_onTouchedFn',

  'markAsTouched',
  '_markAsTouched',

  'onModelTouched',

  'cvaOnTouch',
  'cvaOnTouchCallback',
  'cvaOnTouchCb',
  'cvaOnTouchClb',
  'cvaOnTouchFn',

  '_cvaOnTouch',
  '_cvaOnTouchCallback',
  '_cvaOnTouchCb',
  '_cvaOnTouchClb',
  '_cvaOnTouchFn',
];

export default (sel: Type<any> | DebugElement | DebugNodeSelector, methodName?: string): void => {
  const el = mockHelperFind(funcGetLastFixture(), sel, undefined);
  if (!el) {
    throw new Error(`Cannot find an element via ngMocks.touch(${funcParseFindArgsName(sel)})`);
  }

  let valueAccessor = funcGetVca(el, true, '__simulateTouch');
  if (isDisabledControl(el, valueAccessor)) {
    return;
  }

  const mockField = funcGetMockFormField(el, valueAccessor, methodName);
  if (mockField) {
    mockField.touch();

    return;
  }
  let fallback: (() => void) | undefined;
  if (!valueAccessor) {
    const modelControl = funcGetModelControl(el);
    if (modelControl?.touch) {
      modelControl.touch();

      return;
    }
    fallback = modelControl?.fallback;
  }
  const focusout = !!valueAccessor && hasFormListener(el, ['focusout'], valueAccessor, methodName, keys);
  const useListener =
    !fallback && !!el.nativeElement && hasFormListener(el, ['focus', 'blur'], valueAccessor, methodName, keys);
  const nativeControl = !valueAccessor && !useListener && isNativeControl(el);
  if (!valueAccessor && !fallback) {
    valueAccessor = funcGetVca(el, useListener || nativeControl, '__simulateTouch') || {};
  }
  const touch = fallback ?? getKnownTouch(valueAccessor);
  if (touch && !el.nativeElement) {
    touch();
    markForNextCheck(el);
    return;
  }
  if (touch || focusout || useListener || nativeControl) {
    const composite = focusout && !useListener && !touch && el.componentInstance === valueAccessor;
    const { target, fallback: editorBlur } = composite ? getTouchEditor(el) : { target: el, fallback: false };
    const forward =
      !focusout &&
      useListener &&
      !touch &&
      el.componentInstance === valueAccessor &&
      hasFormListener(el, ['focus'], valueAccessor, methodName, keys);
    const mode = focusout && !touch ? 'bubble' : forward ? 'forward' : undefined;
    const focus = triggerFocus(target, 'focus', mode);
    if (!isDisabledControl(el, valueAccessor)) {
      if (touch) {
        touch();
      }
      const blur = () => triggerFocus(target, 'blur', mode, focus);
      if (!editorBlur || !(methodName || exposesCallback(valueAccessor!, keys))) {
        blur();
      } else if (!reportsTouch(el, blur)) {
        getVcaMethod(valueAccessor!, keys, methodName)();
      }
      // A renderer listener can update an OnPush view outside Angular's host listeners.
      markForNextCheck(el);
    }

    return;
  }

  const method = getVcaMethod(valueAccessor!, keys, methodName);
  method();
  markForNextCheck(el);
};
