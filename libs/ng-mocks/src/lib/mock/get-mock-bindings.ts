import { AnyType, DirectiveIo } from '../common/core.types';
import funcDirectiveIoBuild from '../common/func.directive-io-build';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import collectDeclarations from '../resolve/collect-declarations';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

// Pending JIT components have only the aliases collected from their decorators.
const hasAlias = (source: AnyType<unknown>, key: 'inputs' | 'outputs', publicName: string): boolean => {
  const { compiledBindings } = collectDeclarations(source);
  return compiledBindings.pending || !!compiledBindings[key]?.[publicName];
};

export const reserveProperty = (reserved: Set<string | symbol>, name: string): string => {
  let property = name;
  while (reserved.has(property)) {
    property = `__ngMocksOutput_${property}`;
  }
  reserved.add(property);
  return property;
};

export default (
  source: AnyType<unknown>,
  mock: AnyType<unknown>,
  bindings: DirectiveIo[],
  key: 'inputs' | 'outputs',
  reserved: Set<string | symbol>,
): DirectiveIo[] => {
  const fields = new Set<string>();
  return resolvePublicBindings(bindings).map(binding => {
    const parsed = funcDirectiveIoParse(binding);
    const { name, alias } = parsed;
    const publicName = alias || name;
    if (!fields.has(name) || !hasAlias(source, key, publicName)) {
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
