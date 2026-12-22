import helperCreateClone from '../mock-service/helper.create-clone';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import collectDeclarations, { resolveDirectiveMetadata } from '../resolve/collect-declarations';

import coreForm from './core.form';
import { isReference, readField } from './core.helpers';
import { Type } from './core.types';
import funcDirectiveIoParse from './func.directive-io-parse';
import { observeEventProperties, refreshAsyncSetup } from './ng-mocks-form-events';
import { accessorEffects, observeInitialization, observeSetupListeners } from './ng-mocks-form-listeners';
import { observeFormOutput } from './ng-mocks-form-outputs';
import { originals, replaceMethod, replaceProperty } from './ng-mocks-form-overrides';
import { resolveQueuedValue } from './ng-mocks-override-queue';

export const isAccessor = (target: object) => 'registerOnChange' in target && 'writeValue' in target;
export const hasFormHooks = (target: object) => isAccessor(target) || 'valueAccessor' in target;

// A sibling directive can assign an event property in a lifecycle hook or a bound setter.
const observeDirectiveSetup = <T>(owner: object, run: () => T) => {
  if (isReference(owner) && hasFormHooks(owner)) {
    return observeInitialization(owner, run);
  }
  const host = accessorEffects.elements.get(owner);
  return host ? observeEventProperties(host, run, owner) : run();
};

export const observeInit = (owner: object, key: string, accessor?: object, events?: string[]) => {
  const init = helperExtractPropertyDescriptor(owner, key)?.value;
  if (typeof init === 'function' && !originals.get(owner)?.has(key)) {
    replaceMethod(
      owner,
      key,
      helperCreateClone(init, undefined, undefined, function (this: object, ...args: unknown[]) {
        const run = () => init.apply(this, args);
        // An effect can schedule a render callback that installs the listeners.
        if (accessor) {
          return observeSetupListeners(accessor, run, events, true);
        }
        const result = observeDirectiveSetup(this, run);
        if (key === 'ngOnChanges') {
          refreshAsyncSetup(this);
        }
        return result;
      }),
    );
  }
};

// A bound input or a host event can install listeners through a setter.
const observeSetter = (prototype: object, name: string) => {
  const descriptor = helperExtractPropertyDescriptor(prototype, name);
  const setter = descriptor?.set;
  if (setter) {
    replaceProperty(prototype, name, {
      ...descriptor,
      set(this: object, value: unknown) {
        observeDirectiveSetup(this, () => setter.call(this, value));
        refreshAsyncSetup(this);
      },
    });
  }
};

// Skip quoted text and calls or assignments on other receivers.
const observeHost = (type: Type<unknown>, observe: (method: string, assignment?: boolean) => void) => {
  const declaration = collectDeclarations(type);
  const host = resolveQueuedValue(type, 'host', (declaration.Component ?? declaration.Directive)?.host) ?? {};
  for (const key of Object.keys(host)) {
    if (key[0] !== '(') {
      continue;
    }
    const expression = host[key].replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    const calls =
      /(?:^|[^\w$.\s])\s*(?:this\s*\.\s*)?([\w$]+)\s*(?=(?:\?\.|!)?\s*\(|((?:\*\*|&&|\|\||\?\?|[+*/%-])?=)(?!=))/g;
    let match = calls.exec(expression);
    while (match) {
      observe(match[1], !!match[2]);
      match = calls.exec(expression);
    }
  }
};

// Form registration can install a new host handler. Leave Angular's callback
// untouched if the accessor forwards it directly from the host.
const observeHostFields = (instance: object, methods: Set<string>) => {
  accessorEffects.hosts.set(instance, (run, callback) => {
    const previous = new Map<string, unknown>();
    for (const method of methods) {
      previous.set(method, readField(instance, method));
    }
    const result = run();
    for (const [method, value] of previous) {
      const current = readField(instance, method);
      if (typeof current === 'function' && current !== value && current !== callback) {
        originals.get(instance)?.delete(method);
        observeInit(instance, method);
      }
    }
    return result;
  });
};

// Only the accessor instance has its arrow fields. A method can be inherited.
export const observeBindings = (type: Type<unknown>, instance: object) => {
  const declaration = collectDeclarations(type);
  const metadata = resolveDirectiveMetadata(declaration, type);
  for (const input of metadata?.inputs ?? []) {
    observeSetter(type.prototype, funcDirectiveIoParse(input).name);
  }
  if (!isAccessor(instance)) {
    return;
  }
  const methods = new Set<string>();
  const observe = (method: string, assignment = false) => {
    const owner = Object.getOwnPropertyDescriptor(instance, method) ? instance : type.prototype;
    if (assignment) {
      observeSetter(owner, method);
      return;
    }
    methods.add(method);
    observeInit(owner, method);
  };
  for (const [method] of declaration.hostListeners) {
    observe(method);
  }
  // Ivy registers host bindings from each base directive on the same instance.
  const ivy = 'ɵdir' in type || 'ɵcmp' in type;
  for (
    let current = type;
    typeof current === 'function' && current !== Function.prototype;
    current = ivy && Object.getPrototypeOf(current)
  ) {
    observeHost(current, observe);
  }
  if (methods.size > 0) {
    observeHostFields(instance, methods);
  }
  for (const output of metadata?.outputs ?? []) {
    observeFormOutput(instance, funcDirectiveIoParse(output).name);
  }
};

export const observePrototype = (prototype: object, captured = false) => {
  if (
    prototype !== coreForm.FormControlDirective.prototype &&
    prototype !== coreForm.FormControlName.prototype &&
    prototype !== coreForm.NgModel.prototype
  ) {
    observeInit(prototype, 'ngOnChanges');
  }
  if (captured) {
    return;
  }
  observeInit(prototype, 'ngOnInit');
  observeInit(prototype, 'ngDoCheck');
  observeInit(prototype, 'ngAfterContentInit');
  observeInit(prototype, 'ngAfterContentChecked');
  observeInit(prototype, 'ngAfterViewInit');
  observeInit(prototype, 'ngAfterViewChecked');
};
