import { ngMocks } from '../mock-helper/mock-helper';

import replay, {
  rememberConstructed,
  snapshotMembers,
  snapshotPartial,
  snapshotSeed,
  visitProviderSpies,
} from './helper.replay-instance';

/**
 * MockInstance can build an API per child or share a provider's API.
 * Replay only edits to a child's own API and leave shared state alone.
 */
describe('helper.replay-instance:nested APIs', () => {
  it('only visits spies on the child API when a callback also copies the provider API', () => {
    const shared = {
      read: ngMocks.stub({ read: undefined }, 'read'),
    };
    const provider = { api: shared };
    const target: { api?: object; local?: object; original: object } =
      { original: shared };
    snapshotMembers(target, provider);
    snapshotPartial(target, provider);
    target.api = shared;
    const local = ngMocks.stub({ read: undefined }, 'read');
    target.local = { read: local };
    const visited: object[] = [];
    visitProviderSpies(target, spy => {
      visited.push(spy);
      return spy;
    });
    expect(visited.length).toBe(1);
    expect(visited[0] === local).toBe(true);
  });

  it('keeps the original API if both callbacks returned the same object', () => {
    const api = { name: 'initial' };
    const seed: { api?: typeof api } = {};
    snapshotMembers(seed, seed);
    seed.api = api;
    rememberConstructed(seed);
    api.name = 'updated';
    const target = { api };
    replay(seed, target, snapshotSeed(seed)!.members);
    expect(target.api).toBe(api);
    expect(target.api.name).toBe('updated');
  });

  it('redirects a method without installing an optional API missing on the child', () => {
    const seed: { read: unknown; api?: object } = {
      read: ngMocks.stub({ read: undefined }, 'read'),
    };
    snapshotMembers(seed, seed);
    seed.api = { read: seed.read };
    rememberConstructed(seed);
    const target = {
      read: ngMocks.stub({ read: undefined }, 'read'),
    };
    snapshotMembers(target, seed);
    rememberConstructed(target);
    replay(seed, target, snapshotSeed(seed)!.members);
    expect(target.read === seed.read).toBe(true);
    expect('api' in target).toBe(false);
  });

  it('does not replay the internal match position of an initialized pattern', () => {
    const seed: { pattern?: RegExp } = {};
    snapshotMembers(seed, seed);
    seed.pattern = /item/g;
    rememberConstructed(seed);
    seed.pattern.test('item');
    const target = { pattern: /item/g };
    replay(seed, target, snapshotSeed(seed)!.members);
    expect(target.pattern.lastIndex).toBe(0);
    expect(seed.pattern.lastIndex).toBe(4);
  });
});
