import { ngMocks } from '../mock-helper';

/**
 * Reading innerHTML serializes every descendant of a native element.
 * Count getter calls to distinguish checking the target from formatting its contents.
 */
describe('ngMocks:native element detection', () => {
  it('dispatches events without serializing the target', () => {
    const target = document.createElement('div');
    target.innerHTML = '<div>row</div>';
    const html = spyOnProperty(
      target,
      'innerHTML',
      'get',
    ).and.callThrough();
    const events: string[] = [];
    target.addEventListener('scroll', () => events.push('scroll'));
    target.addEventListener('click', () => events.push('click'));

    ngMocks.trigger(target, 'scroll');
    ngMocks.click(target);

    expect(events).toEqual(['scroll', 'click']);
    expect(html).not.toHaveBeenCalled();
  });

  it('reads the markup only when formatting HTML', () => {
    const target = document.createElement('div');
    target.innerHTML = '<span>row</span>';
    const html = spyOnProperty(
      target,
      'innerHTML',
      'get',
    ).and.callThrough();

    expect(ngMocks.formatText(target)).toBe('row');
    expect(html).not.toHaveBeenCalled();
    expect(ngMocks.formatHtml(target)).toBe('<span>row</span>');
    expect(html).toHaveBeenCalledTimes(1);
  });
});
