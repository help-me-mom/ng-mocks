import { MockRender } from '../../mock-render/mock-render';
import { ngMocks } from '../mock-helper';

/**
 * Updating a native multiple select searched the entire requested list for every option.
 * Observe the array passed to change and check the resulting selection, including repeated values.
 */
describe('ngMocks.change:native multiple select', () => {
  it('applies the requested values without repeated searches', () => {
    MockRender(`
      <select multiple>
        <option value="first">First</option>
        <option value="second" selected>Second</option>
        <option value="third">Third</option>
        <option value="third">Another third</option>
      </select>
    `);
    const selected = ['third', 'first'];
    const scans = spyOn(selected, 'indexOf').and.callThrough();

    ngMocks.change('select', selected);
    const select: HTMLSelectElement =
      ngMocks.find('select').nativeElement;
    expect(select.options[0].selected).toBe(true);
    expect(select.options[1].selected).toBe(false);
    expect(select.options[2].selected).toBe(true);
    expect(select.options[3].selected).toBe(true);
    expect(scans).not.toHaveBeenCalled();
  });
});
