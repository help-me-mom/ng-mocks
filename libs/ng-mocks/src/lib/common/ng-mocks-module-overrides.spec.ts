import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from '../mock-helper/mock-helper';

import { resolveModuleOverrides } from './ng-mocks-module-overrides';

// Root TestBed exposes its resolver. View Engine queues the same changes until compilation.
// The public cases in tests/issue-15000 exercise both paths in Angular.
describe('ng-mocks-module-overrides', () => {
  it('keeps a token with a factory across repeated TestBed configurations', () => {
    // The token references itself through its injectable definition.
    // Earlier TestBed versions reject this cycle during the native removal.
    const token = new InjectionToken<string>('token', {
      factory: () => 'default',
    });
    const config = new InjectionToken<string>('config');
    const removed = { provide: 'name', useValue: 'removed' };
    @NgModule({
      providers: [
        removed,
        { provide: config, useValue: 'base' },
        { provide: token, useValue: 'real' },
      ],
    })
    class FactoryTokenModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(FactoryTokenModule, config),
    );
    TestBed.overrideModule(FactoryTokenModule, {
      remove: { providers: [removed] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(FactoryTokenModule, config),
    );

    expect(ngMocks.get(token)).toBe('real');
    expect(ngMocks.get(config)).toBe('');
    expect(() => ngMocks.get<string>('name')).toThrow();
  });

  it('distinguishes module references and matches a copied group in the queue', () => {
    class FirstModule {}
    class SecondModule {}
    const first = { ngModule: FirstModule };
    const second = { ngModule: SecondModule };
    const group = [{ provide: 'config', useValue: 'base' }];
    const { original, added } = resolveModuleOverrides(
      { imports: [first, second] },
      [
        ['overrideModule', { add: { providers: [group] } }],
        [
          'overrideModule',
          {
            remove: {
              imports: [{ ...first }],
              providers: [[...group]],
            },
            add: { imports: [first] },
          },
        ],
      ],
    );

    expect(original.imports).toEqual([second]);
    expect(original.providers).toEqual([]);
    expect(added.imports).toEqual([first]);
    expect(added.providers).toEqual([]);
  });

  it('leaves a replacement list for TestBed to replay', () => {
    const metadata = {
      providers: [{ provide: 'config', useValue: 'base' }],
    };
    const { original, added } = resolveModuleOverrides(metadata, [
      ['overrideModule', { remove: metadata }],
      ['overrideModule', { set: { providers: [] } }],
    ]);

    expect(original).toBe(metadata);
    expect(added).toEqual({});
  });

  it('uses the replacement lists for dependency discovery', () => {
    const metadata = {
      imports: [class ImportedModule {}],
      providers: [{ provide: 'config', useValue: 'base' }],
    };
    const { active } = resolveModuleOverrides(metadata, [
      ['overrideModule', { remove: metadata }],
      [
        'overrideModule',
        { set: { imports: undefined, providers: [] } },
      ],
    ]);

    // Discovery sees the new lists. TestBed still owns the replacement.
    expect(active.imports).toEqual([]);
    expect(active.providers).toEqual([]);
  });
});
