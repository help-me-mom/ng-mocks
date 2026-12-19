import { CommonModule } from '@angular/common';
import { Component, InjectionToken, NgModule } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@NgModule({
  imports: [CommonModule],
  providers: [{ provide: LABEL, useValue: 'real' }],
})
class FeatureModule {}

@Component({
  imports: [CommonModule, FeatureModule],
  standalone: true,
  template: '{{ "child" | uppercase }}',
})
class TargetComponent {}

describe('MockBuilder:shared CommonModule', () => {
  it('keeps the parent providers when CommonModule is explicitly mocked', async () => {
    await MockBuilder().keep(FeatureModule).mock(CommonModule);
    expect(ngMocks.get(LABEL)).toBe('real');
  });

  it('keeps the module provider before rendering with an inherited shallow setting', async () => {
    class Options {
      public get shallow() {
        return true;
      }
    }

    await MockBuilder()
      .keep(TargetComponent, new Options())
      .keep(FeatureModule);
    expect(ngMocks.get(LABEL)).toBe('real');
  });

  it('keeps providers of a module that shares an import with a shallow component', async () => {
    await MockBuilder(TargetComponent).keep(FeatureModule);

    const fixture = MockRender(TargetComponent);
    expect(ngMocks.get(LABEL)).toBe('real');
    expect(ngMocks.formatText(fixture)).toBe('CHILD');
  });
});
