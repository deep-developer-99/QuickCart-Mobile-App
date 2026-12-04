import reducer, { beginAddressHydration, hydrateAddress, selectDeliveryAddress } from '../deliveryAddressSlice';
import { logout, setCredentials } from '../authSlice';

describe('selected delivery address ownership', () => {
  it('keeps only the current account selection during hydration and switching', () => {
    let state = reducer(undefined, beginAddressHydration('customer-a'));
    state = reducer(state, hydrateAddress({ userId: 'customer-a', addressId: 'address-a' }));
    expect(state.selectedId).toBe('address-a');

    state = reducer(state, setCredentials({ user: { id: 'customer-b', name: 'B', email: 'b@example.test', role: 'user' }, token: 'synthetic-token' }));
    expect(state.selectedId).toBeNull();
    state = reducer(state, beginAddressHydration('customer-b'));
    state = reducer(state, hydrateAddress({ userId: 'customer-a', addressId: 'address-a' }));
    expect(state.selectedId).toBeNull();
    state = reducer(state, selectDeliveryAddress({ userId: 'customer-b', addressId: 'address-b' }));
    expect(state.selectedId).toBe('address-b');
    state = reducer(state, logout());
    expect(state).toEqual({ ownerId: null, selectedId: null, hydrated: false });
  });
});
