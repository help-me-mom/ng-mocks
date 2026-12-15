import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find', () => {
  it('uses the form matcher when it is a function', () => {
    const fixture = MockRender('<form></form>');
    const form: HTMLFormElement = ngMocks.find(
      fixture,
      'form',
    ).nativeElement;
    const matches = (selector: string) => selector === '.custom';
    Object.defineProperty(matches, 'call', { value: 'metadata' });
    Object.defineProperty(form, 'matches', { value: matches });

    expect(ngMocks.find(fixture, '.custom').nativeElement).toBe(form);
  });

  it('finds a form and its siblings when a field is named matches', () => {
    const fixture = MockRender(
      '<form><input name="matches"></form><span data-result="done"></span>',
    );

    expect(ngMocks.find(fixture, 'form').nativeElement.tagName).toBe(
      'FORM',
    );
    expect(
      ngMocks.findAll(fixture, ['data-result', 'done']).length,
    ).toBe(1);
  });

  it('reads literal form attributes when fields shadow attribute methods', () => {
    const fixture = MockRender(
      '<form><input name="hasAttribute"><input name="getAttribute"></form>',
    );
    const form = ngMocks.find(fixture, 'form').nativeElement;
    form.dataset['user.id'] = 'first';

    expect(ngMocks.find(['data-user.id']).nativeElement).toBe(form);
    expect(
      ngMocks.find(['data-user.id', 'first']).nativeElement,
    ).toBe(form);
    expect(
      ngMocks.find(['data-user.id', 'other'], undefined),
    ).toBeUndefined();
  });

  it('uses the literal attribute name for presence and value lookups', () => {
    const fixture = MockRender('<div></div><span></span>');
    const span = ngMocks.find(fixture, 'span').nativeElement;
    span.dataset['user.id'] = 'first';

    expect(ngMocks.find(['data-user.id']).nativeElement).toBe(span);
    expect(
      ngMocks.find(['data-user.id', 'first']).nativeElement,
    ).toBe(span);
  });

  it('matches double quotes in an attribute value literally', () => {
    const fixture = MockRender(
      '<div data-key="other"></div><span data-key="say &quot;hello&quot;"></span>',
    );

    const element = ngMocks.find(fixture, [
      'data-key',
      'say "hello"',
    ]);
    expect(element.nativeElement).toBe(
      ngMocks.find(fixture, 'span').nativeElement,
    );
    expect(
      ngMocks.find(['data-key', '"missing"'], undefined),
    ).toBeUndefined();
  });

  it('find attributes', () => {
    const fixture = MockRender(
      '<div data-1="1" data-2="test" data-3></div>',
    );

    const el1 = ngMocks.find(['data-1', 1]);
    const el2 = ngMocks.find(fixture, ['data-2', 'test']);
    const el3 = ngMocks.find(fixture.debugElement, ['data-3']);

    expect(el1).toBeDefined();
    expect(el1).toEqual(el2);
    expect(el1).toEqual(el3);
  });

  it('returns debugElement', () => {
    const fixture = MockRender(
      '<div data-1="1" data-2="test" data-3></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.find(el as any)).toEqual(el);
  });

  it('throws on unknown selectors', () => {
    const fixture = MockRender(
      '<div data-1="1" data-2="test" data-3></div>',
    );

    try {
      ngMocks.find(fixture, {} as any);
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        'Cannot find an element via ngMocks.find(<UNKNOWN>)',
      );
    }
  });
});
