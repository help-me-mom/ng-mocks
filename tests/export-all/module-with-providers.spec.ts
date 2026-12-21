import { Component, InjectionToken, NgModule } from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Component({
  selector: 'private-label',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real',
})
class PrivateLabelComponent {}

@NgModule({ declarations: [PrivateLabelComponent] })
class LabelModule {}

/**
 * The exportAll option could miss private declarations inside a ModuleWithProviders wrapper.
 * Render the private component as a mock and check that the wrapper still supplies the kept token.
 */
describe('export-all:module with providers', () => {
  it('exports the private mock and preserves the kept wrapper provider', async () => {
    const configured = {
      ngModule: LabelModule,
      providers: [{ provide: LABEL, useValue: 'configured' }],
    };
    await MockBuilder()
      .mock(configured, { exportAll: true })
      .keep(LABEL);

    const fixture = MockRender('<private-label></private-label>');
    const label = ngMocks.find(PrivateLabelComponent);
    expect(
      isMockOf(label.componentInstance, PrivateLabelComponent, 'c'),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ngMocks.get(LABEL)).toBe('configured');
  });
});
