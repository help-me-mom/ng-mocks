import { TestBed, TestModuleMetadata } from '@angular/core/testing';

import { getTestBedInjector } from '../common/core.helpers';
import { getTestModuleOptions } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse from '../common/ng-mocks-universe';
import equalVariables from '../mock-builder/performance/equal-variables';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

const testBed: typeof TestBed & { ngMocksFasterLock?: boolean } = TestBed;

// Reapplying equivalent options would flush the current injector. Compare teardown
// fields without calling application getters during cache lookup.
const sameModuleOptions = (previous: TestModuleMetadata) => {
  const current = getTestModuleOptions();
  if (previous.teardown === current.teardown) {
    return equalVariables(previous, current);
  }
  for (const key of ['destroyAfterEach', 'rethrowErrors']) {
    const left = helperExtractPropertyDescriptor(previous.teardown, key);
    const right = helperExtractPropertyDescriptor(current.teardown, key);
    if (left?.get || right?.get || left?.value !== right?.value) {
      return false;
    }
  }
  return equalVariables(previous, { ...current, teardown: previous.teardown });
};

export const restoreModuleOptions = (options?: TestModuleMetadata) => {
  if (options && !sameModuleOptions(options)) {
    TestBed.configureTestingModule(options);
  }
};

// A cache hit consumes this setup in place. A cache miss needs it on the new TestBed.
export const getDeferredReset = ():
  { local: boolean; setup?: TestModuleMetadata; tearingDown?: boolean } | undefined => {
  const reset = ngMocksUniverse.global.get('bullet:reset');
  return reset === 'applied' ? undefined : reset;
};

// Fixture callbacks and Angular's renderer lookup still use the outgoing injector.
export const duringTestBedTeardown = (destroy: () => void) => {
  const reset = getDeferredReset();
  if (!reset?.local || reset.tearingDown) {
    return destroy();
  }
  reset.tearingDown = true;
  try {
    destroy();
  } finally {
    reset.tearingDown = false;
  }
};

// A real reset discards the compiler, including the active suites' beforeAll setup.
// Replay those registrations before the next test's options and builder.
const resetTestingModule = () => {
  const { global } = ngMocksUniverse;
  const owner = global.get('bullet:customized');
  const setup = owner?.setup;
  TestBed.resetTestingModule();

  const stack = global.get('bullet:stack');
  const start = owner?.shared ? stack.indexOf(owner) : -1;
  if (start < 0) {
    return;
  }
  const current = global.get('bullet:stack:id');
  owner.setup = setup;
  try {
    for (const scope of stack.slice(start)) {
      if (scope.shared) {
        global.set('bullet:stack:id', scope);
        for (const apply of scope.setup.splice(0)) {
          apply();
        }
      }
    }
  } finally {
    global.set('bullet:stack:id', current);
  }
};

export const resetFasterTestBed = () => {
  const { global } = ngMocksUniverse;
  const setup = getDeferredReset()?.setup;
  global.delete('bullet');
  try {
    resetTestingModule();
    if (setup) {
      TestBed.configureTestingModule(setup);
    }
  } finally {
    global.set('bullet', true);
  }
};

// A matching builder consumes the reset on a cache hit. If a read comes first,
// restore the shared registrations before creating the next injector.
export const prepareTestBedRead = () => {
  const reset = getDeferredReset();
  if (reset?.local && !reset.tearingDown && !testBed.ngMocksFasterLock) {
    resetFasterTestBed();
  }
};

// Keep the successful TestBed calls from beforeAll, including builder callbacks.
// Replaying these calls leaves the user's setup and its side effects in beforeAll.
export const rememberSharedSetup = (apply: () => void) => {
  const { global } = ngMocksUniverse;
  const scope = global.get('bullet:stack:id');
  if (scope?.shared) {
    // A root provider override can be the entire beforeAll setup.
    if (!global.has('bullet:customized')) {
      global.set('bullet:customized', scope);
    }
    scope.setup.push(apply);
    scope.options = getTestModuleOptions();
  }
};

// Angular has no API to undo an individual override. Rebuild only after a test
// extended the shared module. Unchanged tests keep the original compiler.
export const restoreSharedSetup = () => {
  const { global } = ngMocksUniverse;
  const owner = global.get('bullet:customized');
  const stack = global.get('bullet:stack');
  const start = stack.indexOf(owner);
  if (!owner?.shared || start === -1) {
    return undefined;
  }

  if (owner.changed) {
    resetFasterTestBed();
    return TestBed.compileComponents();
  }

  let options;
  for (const scope of stack.slice(start)) {
    options = scope.options ?? options;
  }
  restoreModuleOptions(options);
  return undefined;
};

// A native change after reset belongs to the next setup. Complete the deferred reset
// before Angular receives the change. Only a subsequent builder can report lost reuse.
export const startNativeChange = () => {
  const { global } = ngMocksUniverse;
  if (testBed.ngMocksFasterLock || !global.has('bullet') || global.get('builder:config')?.applyingCallbacks) {
    return false;
  }
  const reset = getDeferredReset();
  if (reset) {
    const owner = global.get('bullet:customized');
    // A native change can extend the shared setup in place only before injection.
    if (!reset.local && owner?.shared && global.get('bullet:stack').indexOf(owner) !== -1 && !getTestBedInjector()) {
      global.delete('bullet:reset');
    } else {
      resetFasterTestBed();
      global.set('bullet:reset', 'applied');
    }
  }
  return true;
};

// Native changes can precede the first builder or extend a compiled module.
export const recordNativeChange = () => {
  const { global } = ngMocksUniverse;
  const owner = global.get('bullet:customized');
  // A beforeAll registration is part of every subsequent build in this suite.
  if (!global.get('bullet:stack:id')?.shared) {
    if (owner?.shared) {
      owner.changed = true;
    }
    global.set('bullet:native', true);
  }
  if (global.get('builder:config')?.promise) {
    global.delete('builder:config');
  }
};

export const recordNativeOverride = (native: boolean, apply: () => void) => {
  if (!testBed.ngMocksFasterLock) {
    rememberSharedSetup(apply);
  }
  if (native) {
    recordNativeChange();
  }
};
