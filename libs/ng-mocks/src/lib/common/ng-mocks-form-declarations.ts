import type { ControlValueAccessor } from '@angular/forms';

import helperCreateClone from '../mock-service/helper.create-clone';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import { observeAccessor, observeCreation, observeInitialization } from './ng-mocks-form-listeners';
import { getPendingFactories } from './ng-mocks-runtime-inject-declaration';

const originals = new Map<object, Map<string, PropertyDescriptor | undefined>>();

const replaceMethod = (target: object, key: string, method: unknown) => {
  const methods = originals.get(target) ?? new Map();
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (!methods.has(key) && (descriptor ? descriptor.configurable : Object.isExtensible(target))) {
    methods.set(key, descriptor);
    originals.set(target, methods);
    coreDefineProperty(target, key, method, descriptor?.enumerable);
  }
};

interface SignalField {
  controlValueAccessor?: ControlValueAccessor;
  ɵngControlCreate(host: { hasPassThrough: boolean }): void;
}

const isAccessor = (type: Type<unknown>) =>
  'registerOnChange' in type.prototype && 'writeValue' in type.prototype && !readMockOf(type);

const observeInit = (owner: object, key: string) => {
  const init = helperExtractPropertyDescriptor(owner, key)?.value;
  if (typeof init === 'function') {
    replaceMethod(
      owner,
      key,
      helperCreateClone(init, undefined, undefined, function (this: object) {
        return observeInitialization(this, () => init.call(this));
      }),
    );
  }
};

// Ivy instantiates the accessor before NgControl receives it. A listener can
// outlive several control registrations on the same directive.
export const observeFormDeclaration = (type: Type<unknown>) => {
  type Factory = (...args: unknown[]) => object;
  const prototype = type.prototype;
  if ('ɵngControlCreate' in prototype && 'controlValueAccessor' in prototype) {
    const create = prototype.ɵngControlCreate;
    replaceMethod(prototype, 'ɵngControlCreate', function (this: SignalField, host: { hasPassThrough: boolean }) {
      if (!host.hasPassThrough) {
        observeAccessor(this.controlValueAccessor);
      }
      return create.call(this, host);
    });
  }
  if (!isAccessor(type)) {
    return;
  }
  const declaration = type as Type<unknown> & {
    ɵfac: Factory;
    ɵdir?: { factory?: Factory };
    ɵcmp: { factory?: Factory };
  };
  const definition = declaration.ɵcmp ?? declaration.ɵdir!;
  const factory = definition.factory ?? declaration.ɵfac;
  replaceMethod(definition, 'factory', function (this: unknown, ...args: unknown[]) {
    const pending =
      args.length >= 2 ? getPendingFactories(...(args.slice(-2) as Parameters<typeof getPendingFactories>)) : undefined;
    return observeCreation(() => factory.apply(this, args), pending);
  });
  // Early Ivy snapshots the hook on the definition. Later compilers read it from the prototype.
  if ('onInit' in definition) {
    observeInit(definition, 'onInit');
  } else {
    observeInit(prototype, 'ngOnInit');
  }
};

interface ViewProvider {
  flags: number;
  parent: unknown;
  provider: { token: Type<object>; value: Type<object> };
}
interface ViewElement {
  _debugContext?: { elDef: { element: { publicProviders: Record<string, ViewProvider> } } };
}

// View Engine creates a DebugElement before it constructs the local directives.
// Restore the constructor before it runs so metadata readers see the declaration.
const observeViewAccessors = (node: ViewElement) => {
  const definition = node._debugContext?.elDef;
  if (!definition) {
    return;
  }
  const providers = definition.element.publicProviders;
  for (const key of Object.keys(providers)) {
    const { flags, parent, provider } = providers[key];
    const type = provider.token;
    if (parent !== definition || !(flags & 16_384) || provider.value !== type || !isAccessor(type)) {
      continue;
    }
    provider.value = class {
      public constructor(...args: unknown[]) {
        provider.value = type;
        return observeCreation(() => new type(...args));
      }
    };
    observeInit(type.prototype, 'ngOnInit');
  }
};

export const installViewEngineAccessors = (prototype: object) => {
  if ('addChild' in prototype && !('nativeElement' in prototype)) {
    helperDefinePropertyDescriptor(prototype, 'nativeElement', {
      set(this: ViewElement, value: unknown) {
        coreDefineProperty(this, 'nativeElement', value, true);
        observeViewAccessors(this);
      },
    });
  }
};

export const resetFormDeclarations = () => {
  for (const [target, methods] of originals) {
    for (const [key, descriptor] of methods) {
      if (descriptor) {
        Object.defineProperty(target, key, descriptor);
      } else {
        delete (target as Record<string, unknown>)[key];
      }
    }
  }
  originals.clear();
};
