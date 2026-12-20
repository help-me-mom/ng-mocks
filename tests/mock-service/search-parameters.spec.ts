import { MockService } from 'ng-mocks';

function searchWithoutParameters(term: string) {
  return term;
}

function searchWithParameters(term: string) {
  return term;
}

describe('MockService:search parameters', () => {
  it('keeps a search function callable when no parameters are selected', () => {
    const source = {
      search: Object.assign(searchWithoutParameters, {
        parameters: null as string[] | null,
        clear: () => 'real',
      }),
    };

    const mock = MockService<typeof source>(source);

    expect(typeof mock.search).toBe('function');
    expect(mock.search('q')).toBeUndefined();
    expect(mock.search.clear()).toBeUndefined();
    expect(source.search('q')).toBe('q');
    expect(source.search.clear()).toBe('real');
  });

  it('keeps a search function callable when query parameters are selected', () => {
    const source = {
      search: Object.assign(searchWithParameters, {
        parameters: { page: 1 },
        clear: () => 'real',
      }),
    };

    const mock = MockService<typeof source>(source);

    expect(typeof mock.search).toBe('function');
    expect(mock.search('q')).toBeUndefined();
    expect(mock.search.clear()).toBeUndefined();
    expect(source.search('q')).toBe('q');
    expect(source.search.parameters.page).toBe(1);
    expect(source.search.clear()).toBe('real');
  });
});
