import { quickCartApi } from '../quickCartApi';
import { store } from '../../store/store';

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(async () => false),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

describe('mobile search section feed', () => {
  const originalFetch = globalThis.fetch;
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    store.dispatch(quickCartApi.util.resetApiState());
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('uses the public mobile search sections endpoint', async () => {
    const sections = [{ _id: 'section-1', subCategoryId: 'sub-1', subCategoryName: 'Baby Care', categoryId: 'cat-1', categoryName: 'Personal Care', displayOrder: 0, products: [] }];
    const fetchMock = jest.fn(async (_request: Request) => new Response(JSON.stringify({ success: true, data: sections }), {
      status: 200, headers: { 'content-type': 'application/json' },
    }));
    globalThis.fetch = fetchMock as typeof fetch;
    const query = store.dispatch(quickCartApi.endpoints.getMobileSearchSections.initiate());
    try {
      expect((await query.unwrap()).data).toEqual(sections);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect((fetchMock.mock.calls[0][0] as Request).url).toMatch(/\/api\/mobile-search-sections$/);
    } finally { query.unsubscribe(); }
  });
});
