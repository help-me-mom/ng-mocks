import { Component } from '@angular/core';

import { MockComponent } from '../mock-component/mock-component';
import { MockInstance } from '../mock-instance/mock-instance';

import { snapshotSeed } from './helper.replay-instance';

@Component({ template: '', standalone: false })
class Child {
  public payload = new Uint8Array();
}

/**
 * Capturing a mock could store a separate descriptor for every byte in a typed array.
 * Check that replay retains the original payload without copying its indexed members.
 */
describe('helper.replay-instance:payload', () => {
  MockInstance.scope();

  it('keeps a binary payload without storing a member for each byte', () => {
    const payload = new Uint8Array([1, 2, 3]);
    MockInstance(Child, () => ({ payload }));
    const child = new (MockComponent(Child))();
    expect(child.payload).toBe(payload);

    // The rendered value cannot show how many members the snapshot retained.
    const member = snapshotSeed(child)?.members.get('payload');
    expect(member?.value).toBe(payload);
    expect(member?.nested).toBeUndefined();
  });
});
