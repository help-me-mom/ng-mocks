type Definitions = Map<object, PropertyDescriptor | undefined>;
const factories: Definitions = new Map();
const injectors: Definitions = new Map();

const remember = (definitions: Definitions, type: object, key: string): void => {
  if (!definitions.has(type)) {
    definitions.set(type, Object.getOwnPropertyDescriptor(type, key));
  }
};

export const rememberDeclarationFactory = (type: object): void => remember(factories, type, 'ɵfac');

// Some TestBed compilers restore the module definition but leave its recompiled injector in place.
export const rememberModuleInjector = (type: object): void => remember(injectors, type, 'ɵinj');

const restore = (definitions: Definitions, key: string): void => {
  for (const [type, descriptor] of definitions) {
    // Angular can create a definition where none existed. Only restore ones we replaced.
    if (descriptor) {
      Object.defineProperty(type, key, descriptor);
    }
  }
  definitions.clear();
};

export const resetDeclarationFactories = (): void => {
  restore(factories, 'ɵfac');
  restore(injectors, 'ɵinj');
};
