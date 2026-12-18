import { getGlobalState } from '../common/ng-mocks-universe';

// A replacement getter can supply the same value as an earlier implicit binding.
const resets = getGlobalState('render:initialBindings', () => new WeakMap<object, Map<string, () => void>>());

export const rememberInitialBinding = (wrapper: object, name: string, reset?: () => void) => {
  if (reset) {
    const fields = resets.get(wrapper) ?? new Map<string, () => void>();
    fields.set(name, reset);
    resets.set(wrapper, fields);
  }
};

export const resetInitialBinding = (wrapper: object, name: string | symbol) => {
  const fields = resets.get(wrapper);
  if (fields && typeof name === 'string') {
    fields.get(name)?.();
    fields.delete(name);
  }
};

// [class] and [style] reserve a second slot even when a directive input receives
// the value. Ivy marks the styling key as false and stores the range after it.
const bindingSize = (data: unknown[], slot: number): number => {
  const key = data[slot];
  const shadowed = (Array.isArray(key) ? key[1] : key) === false;
  return shadowed && typeof data[slot + 1] === 'number' ? 2 : 1;
};

// During a transform Angular has cached the current value. During a template
// read the current slot still matches the blueprint.
export default (view: unknown, initial: unknown, alias?: 'write' | 'skip'): (() => void) | undefined => {
  if (!Array.isArray(view)) {
    return undefined;
  }
  const template = view[1] as
    { bindingStartIndex: number; expandoStartIndex: number; blueprint: unknown[]; data: unknown[] } | undefined;
  if (!template || !Array.isArray(template.blueprint)) {
    return undefined;
  }

  let slot = template.expandoStartIndex - 1;
  while (slot >= template.bindingStartIndex && view[slot] === template.blueprint[slot]) {
    slot -= 1;
  }
  if (alias) {
    slot += slot < template.bindingStartIndex ? 1 : bindingSize(template.data, slot);
  }
  if (slot < template.bindingStartIndex || slot >= template.expandoStartIndex) {
    return undefined;
  }
  if (alias === 'skip') {
    // The other alias already supplies this field. Skip the implicit write.
    view[slot] = initial;
  }

  // An explicit write can equal the initializer even after another alias changed the field.
  return () => {
    if (Object.is(view[slot], initial)) {
      view[slot] = template.blueprint[slot];
    }
  };
};
