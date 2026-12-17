import type { ControlValueAccessor } from '@angular/forms';

import helperCreateClone from '../mock-service/helper.create-clone';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { Type } from './core.types';
import { isForwardReference } from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import { observeAccessor, observeCreation, observeInitialization } from './ng-mocks-form-listeners';
import { getPendingFactories } from './ng-mocks-runtime-inject-declaration';

const originals = new Map<object, Map<string, PropertyDescriptor | undefined>>();
const accessorOverrides = new Set<Type<unknown>>();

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

type Factory = (...args: unknown[]) => object;
interface Definition {
  factory?: Factory;
  providersResolver?: unknown;
}

const readOwn = (target: object, key: string | number) => Object.getOwnPropertyDescriptor(target, key)?.value;

// Methods declared as class fields are absent from the prototype. Check the
// provider token without invoking a recipe getter or resolving a forward reference.
const hasAccessorProvider = (type: Type<unknown>, providers: unknown[]): boolean => {
  for (let index = 0; index < providers.length; index += 1) {
    const provider = readOwn(providers, index);
    if (Array.isArray(provider)) {
      if (hasAccessorProvider(type, provider)) {
        return true;
      }
    } else if (provider && helperExtractPropertyDescriptor(provider, 'provide')?.value === coreForm.NG_VALUE_ACCESSOR) {
      const target = helperExtractPropertyDescriptor(provider, 'useExisting')?.value;
      if (target === type || isForwardReference(target)) {
        return true;
      }
    }
  }
  return false;
};

export const rememberAccessorOverride = (type: Type<unknown>, providers: unknown[]) => {
  if (hasAccessorProvider(type, providers)) {
    accessorOverrides.add(type);
  }
};

const isAccessor = (type: Type<unknown>, definition?: Definition) => {
  if (accessorOverrides.has(type) || ('registerOnChange' in type.prototype && 'writeValue' in type.prototype)) {
    return !readMockOf(type);
  }
  if (definition && !readOwn(definition, 'providersResolver')) {
    return false;
  }
  const annotations = readOwn(type, '__annotations__');
  if (Array.isArray(annotations)) {
    for (let index = 0; index < annotations.length; index += 1) {
      const annotation = readOwn(annotations, index);
      const providers = annotation && readOwn(annotation, 'providers');
      if (Array.isArray(providers) && hasAccessorProvider(type, providers)) {
        return !readMockOf(type);
      }
    }
  }
  return false;
};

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
export const observeFormDeclaration = (type: Type<unknown>, resolved?: Definition) => {
  if (resolved && originals.has(resolved)) {
    return;
  }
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
  if (!isAccessor(type, resolved)) {
    return;
  }
  const declaration = type as Type<unknown> & {
    ɵfac: Factory;
    ɵdir?: Definition;
    ɵcmp: Definition;
  };
  const definition = resolved ?? declaration.ɵcmp ?? declaration.ɵdir!;
  const factory = definition.factory ?? declaration.ɵfac;
  replaceMethod(definition, 'factory', function (this: unknown, ...args: unknown[]) {
    const pending =
      args.length >= 2 ? getPendingFactories(...(args.slice(-2) as Parameters<typeof getPendingFactories>)) : undefined;
    return observeCreation(() => factory.apply(this, args), pending);
  });
  // Early Ivy snapshots the hook on the definition. Later compilers read it from the prototype.
  if ('onInit' in definition) {
    observeInit(definition, 'onInit');
    observeInit(definition, 'afterViewInit');
  } else {
    observeInit(prototype, 'ngOnInit');
    observeInit(prototype, 'ngAfterViewInit');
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
    observeInit(type.prototype, 'ngAfterViewInit');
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
  accessorOverrides.clear();
};
