import { AnyType, DirectiveIo } from '../common/core.types';
import funcDirectiveIoBuild from '../common/func.directive-io-build';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

type CompiledBindings = { inputs: Record<string, unknown>; outputs: Record<string, unknown> };

export const reserveProperty = (reserved: Set<string | symbol>, name: string): string => {
  let property = name;
  while (reserved.has(property)) {
    property = `__ngMocksOutput_${property}`;
  }
  reserved.add(property);
  return property;
};

export default (
  source: AnyType<unknown> & { ɵcmp?: CompiledBindings; ɵdir?: CompiledBindings },
  mock: AnyType<unknown>,
  bindings: DirectiveIo[],
  key: keyof CompiledBindings,
  reserved: Set<string | symbol>,
): DirectiveIo[] => {
  const fields = new Set<string>();
  const compiled = source.ɵcmp ?? source.ɵdir;
  return resolvePublicBindings(source, bindings, key).map(binding => {
    const parsed = funcDirectiveIoParse(binding);
    const { name, alias } = parsed;
    const publicName = alias || name;
    if (!fields.has(name) || !compiled || !compiled[key][publicName]) {
      fields.add(name);
      return binding;
    }

    // Angular merges inherited bindings by public name, but JIT accepts only
    // one decorator per field. Forward the extra names to the same instance field.
    const property = reserveProperty(reserved, `__ngMocksAlias_${publicName}`);
    helperDefinePropertyDescriptor(mock.prototype, property, {
      get(this: Record<string, unknown>) {
        return this[name];
      },
      set(this: Record<string, unknown>, value: unknown) {
        this[name] = value;
      },
    });

    return funcDirectiveIoBuild({ ...parsed, name: property, alias: publicName });
  });
};
