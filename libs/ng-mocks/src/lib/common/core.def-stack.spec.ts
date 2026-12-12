import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';

import CoreDefStack from './core.def-stack';

describe('CoreDefStack', () => {
  it('resumes the caller capture after a nested failure', () => {
    const stack = new CoreDefStack<string, string>();
    const [, parent] = stack.capture(() => {
      stack.set('before', 'first');
      expect(() =>
        stack.capture(() => {
          stack.set('nested', 'partial');
          throw new Error('incomplete module');
        }),
      ).toThrow(new Error('incomplete module'));
      stack.set('after', 'last');
    });

    // The failed import stays out of the replay unless the parent reads it.
    expect(stack.get('nested')).toBe('partial');
    const replay = new CoreDefStack<string, string>();
    replay.merge(parent);
    expect(replay.get('before')).toBe('first');
    expect(replay.has('nested')).toBe(false);
    expect(replay.get('nested')).toBeUndefined();
    expect(replay.get('after')).toBe('last');
  });

  it('replays an inherited exclusion without unrelated resolutions', () => {
    const stack = new CoreDefStack<string, string | undefined>();
    stack.set('excluded', undefined);
    stack.set('unrelated', 'kept');

    const [, frame] = stack.capture(() => stack.get('excluded'));
    const replay = new CoreDefStack<string, string | undefined>();
    replay.merge(frame);

    expect(replay.has('excluded')).toBe(true);
    expect(replay.get('excluded')).toBeUndefined();
    expect(replay.has('unrelated')).toBe(false);
  });

  it('shares inherited module dependencies across sibling captures', () => {
    const stack = new CoreDefStack<object, string>();
    const leaf = {};
    const shared = {};
    const [, dependencies] = stack.capture(() =>
      stack.set(leaf, 'pipe'),
    );
    stack.set(shared, 'module', dependencies);

    const writes = spyOn(Map.prototype, 'set').and.callThrough();
    const [, first] = stack.capture(() => stack.get(shared));
    const [, second] = stack.capture(() => stack.get(shared));
    // Both siblings can reuse the same leaf without copying it into their own maps.
    expect(
      writes.calls.allArgs().filter(([key]) => key === leaf).length,
    ).toBe(0);

    for (const sibling of [first, second]) {
      const replay = new CoreDefStack<object, string>();
      replay.merge(sibling);
      expect(replay.get(shared)).toBe('module');
      expect(replay.get(leaf)).toBe('pipe');
    }
  });

  it('collects independent sibling imports without rescanning the first dependency', () => {
    const stack = new CoreDefStack<string, string>();
    const [, first] = stack.capture(() =>
      stack.set('first leaf', 'pipe'),
    );
    stack.set('first module', 'module', first);
    for (let index = 0; index < 16; index += 1) {
      const [, dependency] = stack.capture(() =>
        stack.set(`leaf ${index}`, 'pipe'),
      );
      stack.set(`module ${index}`, 'module', dependency);
    }

    const steps = first.steps;
    let inspections = 0;
    helperDefinePropertyDescriptor(first, 'steps', {
      get: () => {
        inspections += 1;
        return steps;
      },
    });
    const [, parent] = stack.capture(() => {
      stack.get('first module');
      for (let index = 0; index < 16; index += 1) {
        stack.get(`module ${index}`);
      }
    });
    // Another independent import can use its own graph without walking the earlier imports.
    expect(inspections).toBeLessThanOrEqual(1);

    const replay = new CoreDefStack<string, string>();
    replay.merge(parent);
    expect(replay.get('first leaf')).toBe('pipe');
    expect(replay.get('leaf 15')).toBe('pipe');
  });

  it('uses the last merge when cached decisions overlap', () => {
    const stack = new CoreDefStack<string, string>();
    const [, first] = stack.capture(() => stack.set('leaf', 'first'));
    const [, second] = stack.capture(() =>
      stack.set('leaf', 'second'),
    );
    const [, parent] = stack.capture(() => {
      stack.merge(first);
      stack.merge(second);
      stack.merge(first);
    });

    const replay = new CoreDefStack<string, string>();
    replay.merge(parent);
    expect(replay.get('leaf')).toBe('first');
  });

  it('preserves a later sibling decision when reading an earlier sibling again', () => {
    const stack = new CoreDefStack<string, string>();
    const [, first] = stack.capture(() => stack.set('leaf', 'first'));
    stack.set('a', 'module A', first);
    const [, second] = stack.capture(() =>
      stack.set('leaf', 'second'),
    );
    stack.set('b', 'module B', second);

    const [, parent] = stack.capture(() => {
      stack.get('a');
      stack.get('b');
      stack.get('a');
    });

    const replay = new CoreDefStack<string, string>();
    replay.merge(parent);
    expect(replay.get('leaf')).toBe('second');
  });

  it('uses the last direct read after a sibling contributes a different selection', () => {
    const stack = new CoreDefStack<string, string>();
    const [, earlier] = stack.capture(() => {
      const [, pipe] = stack.capture(() =>
        stack.set('pipe', 'old pipe'),
      );
      stack.set('leaf', 'old', pipe);
    });
    stack.set('sibling', 'module', earlier);
    const [, current] = stack.capture(() =>
      stack.set('pipe', 'current pipe'),
    );
    stack.set('leaf', 'current', current);

    const [, parent] = stack.capture(() => {
      stack.get('leaf');
      stack.get('sibling');
      stack.get('leaf');
    });

    const replay = new CoreDefStack<string, string>();
    replay.merge(parent);
    expect(replay.get('leaf')).toBe('current');
    expect(replay.get('pipe')).toBe('current pipe');
  });
});
