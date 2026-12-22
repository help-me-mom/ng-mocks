import { TestBed } from '@angular/core/testing';
import {
  MatExpansionModule,
  MatExpansionPanel,
} from '@angular/material/expansion';
import { MockRender, ngMocks } from 'ng-mocks';

/**
 * The Material header reads keyCode, which keyboard shortcuts omitted.
 * Check that Enter and Space toggle the panel and modified Enter leaves it closed.
 */
describe('mat-expansion:keyboard', () => {
  it('toggles a panel from its header', () => {
    TestBed.configureTestingModule({ imports: [MatExpansionModule] });
    MockRender(`
      <mat-expansion-panel>
        <mat-expansion-panel-header>Details</mat-expansion-panel-header>
      </mat-expansion-panel>
    `);
    const panel = ngMocks.findInstance(MatExpansionPanel);
    const header = 'mat-expansion-panel-header';

    ngMocks.trigger(header, 'keydown.control.enter');
    expect(panel.expanded).toBe(false);

    ngMocks.trigger(header, 'keydown.enter');
    expect(panel.expanded).toBe(true);

    const space = ngMocks.event('keydown.space');
    ngMocks.trigger(header, space);
    expect(panel.expanded).toBe(false);
    expect(space.defaultPrevented).toBe(true);
  });
});
