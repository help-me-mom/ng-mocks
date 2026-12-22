import { COMMA } from '@angular/cdk/keycodes';
import { TestBed } from '@angular/core/testing';
import { MatChipsModule } from '@angular/material/chips';
import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Material identifies token separators by keyCode.
 * Typing a comma must submit one chip, just like pressing the physical comma key.
 */
describe('mat-chips:keyboard', () => {
  it('accepts a comma separator without modifiers', () => {
    TestBed.configureTestingModule({ imports: [MatChipsModule] });
    const chips: string[] = [];
    MockRender(
      `
      <mat-chip-grid #grid aria-label="Names"></mat-chip-grid>
      <input [matChipInputFor]="grid" [matChipInputSeparatorKeyCodes]="separators"
        (matChipInputTokenEnd)="record($event.value)" />
    `,
      {
        separators: [COMMA],
        record: (value: string) => chips.push(value),
      },
    );
    // eslint-disable-next-line es-x/no-array-prototype-find -- ngMocks.find is not Array.find.
    const input = ngMocks.find('input');
    input.nativeElement.value = 'Ada';

    ngMocks.trigger(input, 'keydown.control.,');
    expect(chips).toEqual([]);

    ngMocks.trigger(input, 'keydown.,');
    expect(chips).toEqual(['Ada']);
  });
});
