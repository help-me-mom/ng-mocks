import { Directive } from '@angular/core';

import { funcExtractDeps } from './func.extract-deps';

/**
 * An incomplete provider entry could stop cache dependency discovery.
 * Verify that the scan still includes the service that follows it.
 */
describe('funcExtractDeps:cache invalidation', () => {
  it('keeps scanning dependencies after an incomplete provider entry', () => {
    class LocalService {}

    // The form-field detection suite caches a mock with this incomplete metadata.
    // An override on another declaration must still find its real dependencies.
    @Directive({
      selector: '[editor]',
      providers: [null as never, LocalService],
    })
    class EditorDirective {}

    const graph = funcExtractDeps(EditorDirective, new Set(), true);

    expect(graph.size).toBe(1);
    expect(graph.has(LocalService)).toBe(true);
  });
});
