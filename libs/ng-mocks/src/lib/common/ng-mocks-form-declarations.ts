import type { ControlValueAccessor } from '@angular/forms';

import helperCreateClone from '../mock-service/helper.create-clone';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { isReference } from './core.helpers';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import {
  observeAccessor,
  observeCreation,
  observeInitialization,
  observeViewFactory,
  rememberAccessors,
  resetFormWrites,
  withViewAccessors,
} from './ng-mocks-form-listeners';
import { getPendingFactories, getProviderStart } from './ng-mocks-runtime-inject-declaration';
import { getGlobalState } from './ng-mocks-universe';

const originals = getGlobalState(
  'forms:originals',
  () => new Map<object, Map<string, PropertyDescriptor | undefined>>(),
);

const replaceMethod = (target: object, key: string, method: unknown) => {
  const methods = originals.get(target) ?? new Map();
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (!methods.has(key) && (descriptor ? descriptor.configurable : Object.isExtensible(target))) {
    methods.set(key, descriptor);
    originals.set(target, methods);
    coreDefineProperty(target, key, method, descriptor?.enumerable);
  }
};

interface SignalHost {
  hasPassThrough: boolean;
  customControl?: object;
  listenToCustomControlOutput(name: string, callback: () => void): void;
}

interface SignalField {
  controlValueAccessor?: ControlValueAccessor;
  ɵngControlCreate(host: SignalHost): void;
}

export const fieldTouchOutputs = getGlobalState(
  'forms:touchOutputs',
  () => new WeakMap<object, { name: string; callback: () => void }>(),
);

type Factory = (...args: unknown[]) => object;
interface Definition {
  factory?: Factory;
}

const isAccessor = (target: object) => 'registerOnChange' in target && 'writeValue' in target;
const hasFormHooks = (target: object) => isAccessor(target) || 'valueAccessor' in target;
const isControlField = (target: object): target is SignalField =>
  'ɵngControlCreate' in target && ('controlValueAccessor' in target || target instanceof coreForm.NgControl);

// TestBed can lose an ahead-of-time control definition when recompiling
// directive metadata. Keep the original hooks on the replacement definition.
export const preserveFormControl = (type: Type<unknown>, original?: Map<string, PropertyDescriptor>) => {
  if (original && isControlField(type.prototype)) {
    const descriptor = original.get('ɵdir');
    const definition = (type as Type<unknown> & { ɵdir: { controlDef?: unknown } }).ɵdir;
    if (!definition.controlDef && descriptor) {
      const previous = descriptor.value ?? descriptor.get?.call(type);
      if (previous?.controlDef) {
        definition.controlDef = previous.controlDef;
      }
    }
  }
};

// A directive can register itself through inject(NgControl) without declaring a provider.
export const mayHaveFormControl = (scope: Array<{ type: Type<unknown>; providersResolver?: unknown }>) => {
  for (const { type, providersResolver } of scope) {
    // A sibling directive can supply both NgControl and the value accessor.
    if (providersResolver || isControlField(type.prototype)) {
      return true;
    }
  }
  return false;
};

// An accessor supplied by useClass or useFactory has no directive factory.
// Keep Ivy's own multi resolver and observe each returned instance separately.
const observeProvider = (entry: { factory: Factory; multi?: Array<() => object> }, token: unknown) => {
  if (originals.has(entry)) {
    return;
  }
  const { factory, multi } = entry;
  replaceMethod(entry, 'factory', function (this: unknown, ...args: unknown[]) {
    const location = args.slice(-2) as Parameters<typeof getPendingFactories>;
    if (!multi) {
      // A local service can be selected by an alias or assigned directly to NgControl.
      const value = observeCreation(() => factory.apply(this, args), location);
      if (isReference(value) && isAccessor(value)) {
        rememberAccessors(value);
      }
      return value;
    }
    const factories = [];
    for (const create of multi) {
      factories.push(() => observeCreation(create, location));
    }
    const result = factory.apply({ ...entry, multi: factories }, args);
    if (token === coreForm.NG_VALUE_ACCESSOR) {
      rememberAccessors(result);
    }
    return result;
  });
};

const observeControlProviders = (...[view, node]: Parameters<typeof getPendingFactories>) => {
  const start = getProviderStart(node);
  let control = false;
  let accessor = false;
  for (let index = start; index < node.directiveStart; index += 1) {
    const token = view[1].data[index];
    control ||= token === coreForm.NgControl;
    accessor ||= token === coreForm.NG_VALUE_ACCESSOR;
  }
  if (control || accessor) {
    for (let index = start; index < node.directiveStart; index += 1) {
      observeProvider(view[1].blueprint[index], view[1].data[index]);
    }
  }
  return control;
};

const observeInit = (owner: object, key: string) => {
  const init = helperExtractPropertyDescriptor(owner, key)?.value;
  if (typeof init === 'function' && !originals.get(owner)?.has(key)) {
    replaceMethod(
      owner,
      key,
      helperCreateClone(init, undefined, undefined, function (this: object, ...args: unknown[]) {
        return isReference(this) && hasFormHooks(this)
          ? observeInitialization(this, () => init.apply(this, args))
          : init.apply(this, args);
      }),
    );
  }
};

const observePrototype = (prototype: object) => {
  if (
    prototype !== coreForm.FormControlDirective.prototype &&
    prototype !== coreForm.FormControlName.prototype &&
    prototype !== coreForm.NgModel.prototype
  ) {
    observeInit(prototype, 'ngOnChanges');
  }
  observeInit(prototype, 'ngOnInit');
  observeInit(prototype, 'ngAfterContentInit');
  observeInit(prototype, 'ngAfterViewInit');
};

// Ivy instantiates the accessor before NgControl receives it. A listener can
// outlive several control registrations on the same directive.
export const observeFormDeclaration = (type: Type<unknown>, resolved?: Definition, forms = false) => {
  if (resolved && originals.has(resolved)) {
    return;
  }
  const prototype = type.prototype;
  if (isControlField(prototype)) {
    const create = prototype.ɵngControlCreate;
    replaceMethod(prototype, 'ɵngControlCreate', function (this: SignalField, host: SignalHost) {
      if (host.hasPassThrough) {
        return create.call(this, host);
      }
      const accessor = this.controlValueAccessor;
      if (!accessor && host.customControl) {
        // Observe the field's own subscription. A template can independently
        // listen to both touch and touchedChange on the same control.
        const observed: SignalHost = Object.create(host);
        observed.listenToCustomControlOutput = (name, callback) => {
          fieldTouchOutputs.set(this, { name, callback });
          host.listenToCustomControlOutput(name, callback);
        };
        return create.call(this, observed);
      }
      return observeAccessor(accessor, () => create.call(this, host));
    });
  }
  const known = isAccessor(prototype);
  if ((!known && !forms) || readMockOf(type)) {
    return;
  }
  const declaration = type as Type<unknown> & {
    ɵfac: Factory;
    ɵdir?: Definition;
    ɵcmp: Definition;
  };
  const definition = resolved ?? declaration.ɵcmp ?? declaration.ɵdir!;
  let factory = definition.factory;
  replaceMethod(definition, 'factory', function (this: unknown, ...args: unknown[]) {
    // Ivy compiles the factory only when a view first matches this declaration.
    const create = (factory ??= declaration.ɵfac);
    const location = args.length >= 2 ? (args.slice(-2) as Parameters<typeof getPendingFactories>) : undefined;
    if (!(location && observeControlProviders(...location)) && !known) {
      return create.apply(this, args);
    }
    const instance = observeCreation(() => create.apply(this, args), location);
    if (known || isAccessor(instance)) {
      rememberAccessors(instance);
    }
    // Field-based accessors become identifiable only after construction.
    if (!known && hasFormHooks(instance)) {
      observePrototype(prototype);
    }
    return instance;
  });
  // Early Ivy snapshots the hook on the definition. Later compilers read it from the prototype.
  if ('onInit' in definition) {
    observeInit(definition, 'onInit');
    observeInit(definition, 'afterContentInit');
    observeInit(definition, 'afterViewInit');
  } else if (known) {
    observePrototype(prototype);
  }
};

interface ViewProvider {
  flags: number;
  parent: unknown;
  provider: { token: unknown; value: Type<object> | Factory };
}
type ViewProviders = Record<string, ViewProvider>;
interface ViewDefinition {
  element: { publicProviders: ViewProviders; allProviders?: ViewProviders };
}
interface ViewElement {
  _debugContext?: { elDef: ViewDefinition };
}

// Private services shadow public keys in a separate map. Both factories can run.
const getViewProviders = (definition: ViewDefinition) => {
  const { publicProviders, allProviders = publicProviders } = definition.element;
  const maps = allProviders === publicProviders ? [publicProviders] : [publicProviders, allProviders];
  const entries = [];
  let control = false;
  for (const providers of maps) {
    for (const key of Object.keys(providers)) {
      const entry = providers[key];
      if (entry.parent === definition) {
        entries.push(entry);
        control ||= entry.provider.token === coreForm.NgControl;
      }
    }
  }
  return { entries, control };
};

// View Engine creates a DebugElement before it constructs the local directives.
// Restore eager declarations before construction. Repeated views can still
// request a shared lazy provider after the first view initializes.
const restoreEagerProvider = (entry: ViewProvider, create: ViewProvider['provider']['value']) => {
  if (!(entry.flags & 4096)) {
    entry.provider.value = create;
    originals.delete(entry.provider);
  }
};

const observeViewAccessors = (node: ViewElement) => {
  const definition = node._debugContext?.elDef;
  if (!definition) {
    return;
  }
  const { entries, control } = getViewProviders(definition);
  // An accessor can resolve a local service lazily through Injector. Keep its
  // listeners separate even if no constructor lists the service as a dependency.
  for (const entry of entries) {
    const { flags, provider } = entry;
    // Repeated embedded views can share a provider that is still lazy.
    if (originals.has(provider)) {
      continue;
    }
    if ((control || provider.token === coreForm.NG_VALUE_ACCESSOR) && flags & 1024) {
      const create = provider.value as Factory;
      replaceMethod(provider, 'value', (...args: unknown[]) => {
        restoreEagerProvider(entry, create);
        const result = withViewAccessors(args, () => observeViewFactory(create, args));
        if (provider.token === coreForm.NG_VALUE_ACCESSOR) {
          rememberAccessors(result);
        }
        return result;
      });
      continue;
    }
    const type = provider.value as Type<object>;
    const directive = flags & 16_384 && provider.token === type && (control || isAccessor(type.prototype));
    if (!(directive || (control && flags & 512)) || readMockOf(type)) {
      continue;
    }
    replaceMethod(
      provider,
      'value',
      class {
        public constructor(...args: unknown[]) {
          restoreEagerProvider(entry, type);
          const instance = withViewAccessors(args, () => observeCreation(() => new type(...args)));
          if (isAccessor(instance)) {
            rememberAccessors(instance);
          }
          if (hasFormHooks(instance)) {
            observePrototype(type.prototype);
          }
          return instance;
        }
      },
    );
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
  resetFormWrites();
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
