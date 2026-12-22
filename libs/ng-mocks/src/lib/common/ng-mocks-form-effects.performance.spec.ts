import { ɵAfterRenderManager } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ngMocks } from '../mock-helper/mock-helper';
import { MockRender } from '../mock-render/mock-render';

/**
 * Each native select queues a write after Angular renders its options.
 * Count visits to the application queue as more selects are added.
 */
describe('ng-mocks-form-effects:performance', () => {
  it('keeps visits to pending writes proportional to the number of selects', async () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
    });
    const controls = [new FormControl('b')];
    const fixture = MockRender(
      `@for (control of controls; track control) {
        <select [formControl]="control">
          <option value="a">A</option>
          <option value="b">B</option>
        </select>
      }`,
      { controls },
    );
    await fixture.whenStable();

    // The first select initializes the render manager before we count.
    const manager = TestBed.inject(ɵAfterRenderManager);
    const sequences: Set<unknown> = manager.impl!['sequences'];
    let visits = 0;
    const iterate = sequences[Symbol.iterator].bind(sequences);
    spyOn(sequences, Symbol.iterator).and.callFake(function* () {
      for (const sequence of iterate()) {
        visits += 1;
        yield sequence;
      }
      return undefined;
    });

    controls.push(new FormControl('b'));
    fixture.detectChanges();
    await fixture.whenStable();
    const single = visits;
    expect(single).toBeGreaterThan(0);

    visits = 0;
    for (let index = 0; index < 4; index += 1) {
      controls.push(new FormControl('b'));
    }
    fixture.detectChanges();
    await fixture.whenStable();
    expect(visits).toBeLessThanOrEqual(4 * single);

    const selects = ngMocks.findAll('select');
    expect(selects.length).toBe(6);
    expect(selects[5].nativeElement.selectedIndex).toBe(1);
    ngMocks.change(selects[5], 'a');
    expect(controls[5].value).toBe('a');
    expect(selects[5].nativeElement.selectedIndex).toBe(0);
    expect(controls[4].value).toBe('b');
    expect(controls[4].pristine).toBe(true);
  });
});
