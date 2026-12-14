import { DirectiveIo } from '../common/core.types';
import funcDirectiveIoParse from '../common/func.directive-io-parse';

// View Engine selects the last entry per public name. Ivy first merges a
// pending override by field, retaining each field's original position.
const selectFields = (listed: DirectiveIo[], properties: DirectiveIo[], compiled?: Record<string, unknown>) => {
  const entries = [...listed, ...properties.slice().reverse()].map(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);

    return [name, alias || name] as const;
  });
  const selected = new Map<string, string>();
  for (const [field, key] of compiled ? new Map(entries) : entries) {
    selected.set(key, field);
  }
  return selected;
};

export const getCompiledField = (compiled: Record<string, unknown> | undefined, key: string) => {
  const field = compiled?.[key];
  return Array.isArray(field) ? field[0] : field;
};

// Keep shadowed fields on the instance. Put the field receiving the binding
// first so lookups and generated template bindings select the same field.
export const orderBindings = (
  bindings: DirectiveIo[],
  compiled?: Record<string, unknown>,
  listed?: DirectiveIo[],
  properties: DirectiveIo[] = [],
): DirectiveIo[] => {
  if (bindings.length < 2) {
    return bindings;
  }
  const overrides = listed && selectFields(listed, properties, compiled);
  const positions = new Map<string, number>();
  const result = bindings.slice();
  for (let index = 0; index < bindings.length; index += 1) {
    const { name, alias } = funcDirectiveIoParse(bindings[index]);
    const key = alias || name;
    const first = positions.get(key);
    if (first === undefined) {
      positions.set(key, index);
    } else if ((overrides?.get(key) ?? getCompiledField(compiled, key)) === name) {
      result[index] = result[first];
      result[first] = bindings[index];
    }
  }
  return positions.size === bindings.length ? bindings : result;
};

// Only the first field for each public name receives the binding.
export default (bindings: DirectiveIo[]): DirectiveIo[] => {
  const seen = new Set<string>();
  return bindings.filter(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);
    const publicName = alias || name;
    if (seen.has(publicName)) {
      return false;
    }
    seen.add(publicName);
    return true;
  });
};
