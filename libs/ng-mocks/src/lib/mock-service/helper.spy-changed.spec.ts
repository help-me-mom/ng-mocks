import { ngMocks } from '../mock-helper/mock-helper';
import { getProviderSpyFactory } from '../mock-helper/mock-helper.auto-spy';

import { snapshotSpyDefault } from './helper.spy-changed';
import { MockService } from './mock-service';

// The shared suites cannot select a specific runner. Exercise the transfer
// independently of the MockInstance callback in each runner's issue-14924 suite.
describe('snapshotSpyDefault', () => {
  it('uses the supplied spy for private argument matches only after adding a local match', () => {
    class Service {
      public echo(value: string) {
        return value;
      }
    }
    const factory = getProviderSpyFactory(
      MockService<jasmine.SpyObj<Service>>(Service).echo,
    )!;
    const source = factory('echo') as jasmine.Spy;
    source.and.returnValue('provided');
    source.withArgs('saved').and.returnValue('special');
    const target = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    snapshotSpyDefault(source)(target);
    expect(target('other')).toBe('provided');
    target.withArgs('local').and.returnValue('child');
    expect(target('local')).toBe('child');
    expect(source).not.toHaveBeenCalled();
    expect(target('saved')).toBe('special');
    expect(source).toHaveBeenCalledWith('saved');
  });

  it('copies a configured fallback without replaying calls', () => {
    const source = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    const target = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    source.and.returnValue('provided');
    source('first');

    snapshotSpyDefault(source)(target);
    expect(target).not.toHaveBeenCalled();
    expect(target('second')).toBe('provided');
    expect(source).toHaveBeenCalledTimes(1);
  });

  it('keeps the local fallback when the provider has no default strategy', () => {
    const source = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    const target = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    target.and.returnValue('local');

    snapshotSpyDefault(source)(target);
    expect(target()).toBe('local');
    expect(source).not.toHaveBeenCalled();
  });

  it('copies argument strategies registered through a stub without calling the original', () => {
    const source = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    const target = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    source.withArgs('saved').and.returnValue('special');
    source.and.returnValue('provided');

    snapshotSpyDefault(source)(target);
    target.withArgs('new').and.returnValue('local');
    expect(target('saved')).toBe('special');
    expect(target('new')).toBe('local');
    expect(target('other')).toBe('provided');
    expect(source).not.toHaveBeenCalled();
  });

  it('keeps only the argument match when the provider has no default', () => {
    const source = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    const target = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    source.withArgs('saved').and.returnValue('special');
    source.withArgs('unused');
    target.and.returnValue('local');
    const apply = snapshotSpyDefault(source);
    apply(target);
    expect(target('saved')).toBe('special');
    expect(target('other')).toBe('local');
    const plain = () => 'unchanged';
    apply(plain);
    expect(plain()).toBe('unchanged');
    expect(source).not.toHaveBeenCalled();
  });

  it('preserves the local name when the supplied strategy has no identity', () => {
    const source = { and: { plan: () => 'provided' } };
    const target = {
      and: { identity: 'local', plan: () => 'original' },
    };
    snapshotSpyDefault(source)(target);
    expect(target.and.identity).toBe('local');
    expect(target.and.plan()).toBe('provided');
  });

  it('keeps scalar settings for a custom strategy without a Jasmine plan', () => {
    const source = { and: { label: 'supplied' } };
    const target = { and: { label: 'local' } };
    snapshotSpyDefault(source)(target);
    expect(target.and.label).toBe('supplied');
    expect(target.and).not.toBe(source.and);
  });

  it('does not add custom settings from a different provider factory', () => {
    const source = Object.assign(() => 'provided', {
      label: 'provider',
    });
    const target = () => 'local';
    snapshotSpyDefault(source)(target);
    expect('label' in target).toBe(false);
    expect(target()).toBe('local');
  });

  it('leaves a different local spy API intact', () => {
    const source = ngMocks.stub<jasmine.Spy>(
      { echo: () => '' },
      'echo',
    );
    source.and.returnValue('provided');
    const local = () => 'local';
    snapshotSpyDefault(source)(local);
    expect(local()).toBe('local');
    expect(source).not.toHaveBeenCalled();
  });

  it('captures the provider implementation before a queued return replaces it', () => {
    const source = {
      _isMockFunction: true,
      getMockImplementation: () => () => 'provided',
    };
    let fallback = () => 'local';
    const target = {
      mockImplementation: (value: () => string) => {
        fallback = value;
      },
    };

    const restore = snapshotSpyDefault(source);
    source.getMockImplementation = () => () => 'queued';
    restore(target);
    expect(fallback()).toBe('provided');
  });

  it('keeps the name from the same snapshot as the implementation', () => {
    const source = {
      _isMockFunction: true,
      getMockImplementation: () => undefined,
      getMockName: () => 'provided',
    };
    let name = 'local';
    const target = {
      mockReset: () => {
        name = '';
      },
      mockName: (value: string) => {
        name = value;
      },
    };

    const restore = snapshotSpyDefault(source);
    source.getMockName = () => 'later';
    restore(target);
    expect(name).toBe('provided');
  });

  it('does not call an unconfigured provider before adding a match', () => {
    const source = Object.assign(() => 'supplied', {
      _isMockFunction: true,
      getMockImplementation: () => undefined,
      whenCalledWith: () => undefined,
    });
    let read: () => string | undefined = () => 'local';
    const target = {
      mockImplementation: (value: () => string | undefined) => {
        read = value;
      },
    };
    snapshotSpyDefault(source)(target);
    expect(read()).toBeUndefined();
  });

  it('leaves the local implementation intact when only a queued return was configured', () => {
    const source = {
      _isMockFunction: true,
      getMockImplementation: () => undefined,
    };
    let calls = 0;
    const target = {
      mockImplementation: () => {
        calls += 1;
      },
    };

    snapshotSpyDefault(source)(target);
    expect(calls).toBe(0);
  });
});
