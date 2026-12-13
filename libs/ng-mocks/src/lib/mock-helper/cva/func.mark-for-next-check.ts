import { ChangeDetectorRef, DebugElement } from '@angular/core';

// Direct callbacks bypass Angular's event listeners. Let OnPush views update on the next fixture check.
export default (el: DebugElement): void => {
  try {
    el.injector.get(ChangeDetectorRef).markForCheck();
  } catch {
    // Not all debug nodes expose ChangeDetectorRef.
  }
};
