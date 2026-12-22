import { NgModule } from '@angular/core';

import { getModuleReplays } from './ng-mocks-module-overrides';

/**
 * A real import can receive TestBed overrides before any mock map
 * exists. Check the replay before TestBed merges it into the module.
 * The public override cases are in tests/issue-15000/builder-scope.
 */
describe('ng-mocks-module-overrides:real imports', () => {
  it('keeps a late import when no mock map is available', () => {
    @NgModule({})
    class ParentModule {}
    @NgModule({})
    class FeatureModule {}
    const addition = { add: { imports: [FeatureModule] } };
    const { replays } = getModuleReplays(
      ParentModule,
      { imports: [] },
      [['overrideModule', addition]],
      0,
    );

    expect(replays).toEqual([addition]);
  });
});
