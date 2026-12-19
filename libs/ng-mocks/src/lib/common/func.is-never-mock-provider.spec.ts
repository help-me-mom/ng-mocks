import { registerEffectDependency } from './func.is-never-mock-provider';

// The root runner cannot remove Angular's effect export or make its initialization fail.
// Actual effect scheduling is covered by tests/issue-14613/root-providers.spec.ts.
describe('registerEffectDependency', () => {
  it('accepts a runtime without effects', () => {
    expect(() => registerEffectDependency()).not.toThrow();
  });

  it('propagates an error from Angular before the first injection', () => {
    const failure = new Error('effect initialization');
    expect(() =>
      registerEffectDependency(() => {
        throw failure;
      }),
    ).toThrow(failure);
  });
});
