import funcGetName from '../common/func.get-name';
import ngMocksUniverse from '../common/ng-mocks-universe';

export interface PendingOverride {
  declaration: unknown;
  index: number;
  overload: unknown[];
}

export default (pending: PendingOverride[]) => {
  const showError: string[] = [];
  const reported = new Set<unknown>();

  // istanbul ignore next: because of the installed global scope switcher we cannot test this part
  while (pending.length > 0) {
    const { declaration, index, overload } = pending.pop()!;
    // Restoring an inner scope replaces the configuration object. The outer
    // override still occupies its original position until it is reset.
    if (
      !reported.has(declaration) &&
      ngMocksUniverse.configInstance.get(declaration)?.overloads?.[index] === overload
    ) {
      reported.add(declaration);
      showError.push(typeof declaration === 'function' ? funcGetName(declaration) : String(declaration));
    }
  }

  // istanbul ignore if: because of the installed global scope switcher we cannot test this part
  if (showError.length > 0) {
    const globalFlags = ngMocksUniverse.global.get('flags');
    const errorMessage = [
      `MockInstance: side effects have been detected (${showError.join(', ')}).`,
      'Forgot to add MockInstance.scope() or to call MockInstance.restore()?',
    ].join(' ');
    if (globalFlags.onMockInstanceRestoreNeed === 'warn') {
      console.warn(errorMessage);
    } else if (globalFlags.onMockInstanceRestoreNeed === 'throw') {
      throw new Error(errorMessage);
    }
  }
};
