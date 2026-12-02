import { quickCartApi } from '../quickCartApi';
import { store } from '../../store/store';

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(async () => ({ username: 'quickcart', password: 'test-token' })),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

describe('authenticated customer name update', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    store.dispatch(quickCartApi.util.resetApiState());
    jest.clearAllMocks();
  });

  it('sends PUT /auth/profile/name with only the combined name and bearer token', async () => {
    const fetchMock = jest.fn(async (_request: Request) => new Response(JSON.stringify({
      success: true,
      message: 'Name updated successfully',
      data: { id: 'user-1', name: 'Rahul Sharma', email: 'rahul@example.test', phone: '+919999999999', profileImage: 'https://example.test/avatar.jpg', role: 'user' },
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    globalThis.fetch = fetchMock as typeof fetch;
    const mutation = store.dispatch(quickCartApi.endpoints.updateCustomerName.initiate({ name: 'Rahul Sharma' }));
    expect((await mutation.unwrap()).data.name).toBe('Rahul Sharma');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.method).toBe('PUT');
    expect(request.url).toMatch(/\/api\/auth\/profile\/name$/);
    expect(request.headers.get('authorization')).toBe('Bearer test-token');
    expect(await request.json()).toEqual({ name: 'Rahul Sharma' });
    await new Promise<void>(resolve => setTimeout(resolve, 10));
  });
});
