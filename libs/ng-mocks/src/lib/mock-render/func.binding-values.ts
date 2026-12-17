import { getGlobalState } from '../common/ng-mocks-universe';

type Values<T> = WeakMap<object, Map<keyof any, T>>;

interface OutputValues {
  events: WeakMap<object, boolean>;
  writing: boolean;
}

export const outputValues = getGlobalState('render:outputs', (): Values<OutputValues> => new WeakMap());
export const replacements = getGlobalState('stub:replacements', (): Values<PropertyDescriptor> => new WeakMap());
// A local scheduler can still read a sealed field and its last output from the prototype.
export const inheritedData = getGlobalState(
  'render:inheritedData',
  () => new WeakMap<() => unknown, Record<keyof any, unknown>>(),
);

// Copies of a generated data binding share its reader. Callbacks still run on their own params.
export const getBindingOwner = (binding: { instance: object; read?: () => unknown }) =>
  binding.read ?? binding.instance;

// Scheduling a data property can follow an earlier output or an explicit stub.
export const moveBindingValues = (source: object, key: keyof any, read: () => unknown): void => {
  const move = <T>(store: Values<T>) => {
    const values = store.get(source);
    const state = values?.get(key);
    if (state) {
      store.set(read, new Map([[key, state]]));
      values!.delete(key);
    }
  };
  move(outputValues);
  move(replacements);
};
