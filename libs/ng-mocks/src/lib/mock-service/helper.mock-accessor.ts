import { getGlobalState } from '../common/ng-mocks-universe';

interface AccessorState {
  value?: unknown;
  target?: AccessorState;
}

// A copy or cache check can read generated values without invoking a getter.
const accessors = getGlobalState('stub:generated', () => new WeakMap<object, AccessorState>());

export const getGeneratedAccessor = (member?: object) => member && accessors.get(member);

export const createMockAccessor = () => {
  const state: AccessorState = {};
  const accessor = (value: unknown) => {
    if (state.target) {
      state.target.value = value;
    }

    return state.value;
  };
  accessors.set(accessor, state);

  return accessor;
};
