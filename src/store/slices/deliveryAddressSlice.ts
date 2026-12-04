import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { logout, setCredentials } from './authSlice';

type State = { ownerId: string | null; selectedId: string | null; hydrated: boolean };
const initialState: State = { ownerId: null, selectedId: null, hydrated: false };
const deliveryAddressSlice = createSlice({
  name: 'deliveryAddress', initialState,
  reducers: {
    beginAddressHydration: (state, action: PayloadAction<string>) => {
      state.ownerId = action.payload; state.selectedId = null; state.hydrated = false;
    },
    hydrateAddress: (state, action: PayloadAction<{ userId: string; addressId: string | null }>) => {
      if (state.ownerId !== action.payload.userId) return;
      state.selectedId = action.payload.addressId; state.hydrated = true;
    },
    selectDeliveryAddress: (state, action: PayloadAction<{ userId: string; addressId: string | null }>) => {
      if (state.ownerId !== action.payload.userId) return;
      state.selectedId = action.payload.addressId; state.hydrated = true;
    },
  },
  extraReducers: builder => builder
    .addCase(logout, () => initialState)
    .addCase(setCredentials, (state, action) => {
      if (state.ownerId !== action.payload.user.id) return initialState;
    }),
});
export const { beginAddressHydration, hydrateAddress, selectDeliveryAddress } = deliveryAddressSlice.actions;
export default deliveryAddressSlice.reducer;
