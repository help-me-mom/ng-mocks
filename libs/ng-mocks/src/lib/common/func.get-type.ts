import { resolveForwardRef } from './func.extract-forward-ref';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';

export default (input: any, references?: Map<unknown, unknown>): any => {
  const provider = resolveForwardRef(input, references);
  const type =
    provider && typeof provider === 'object' && 'provide' in provider
      ? provider.provide
      : isNgModuleDefWithProviders(provider)
        ? provider.ngModule
        : provider && typeof provider === 'object' && provider.directive
          ? provider.directive
          : provider;
  return resolveForwardRef(type, references);
};
