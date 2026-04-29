import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getBusinessSettings } from '../api/appointyClient';

const LEGACY_PRIMARY_TEAL = '#17A2C4';

// Async thunk to fetch business settings
export const fetchBusinessSettings = createAsyncThunk(
  'business/fetchSettings',
  async ({ token, tenantId }) => {
    const settings = await getBusinessSettings(token, tenantId);
    return { settings };
  }
);

const businessSlice = createSlice({
  name: 'business',
  initialState: {
    settings: null,
    currencySymbol: 'Rs.', // Default fallback
    currencyFormat: 'XX,XXX.XX',
    currencyId: null,
    currencyCulture: 'en-US',
    serviceColor: LEGACY_PRIMARY_TEAL,
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBusinessSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBusinessSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.settings = action.payload?.settings || null;

        if (action.payload?.settings?.localization) {
          state.currencySymbol = action.payload.settings.localization.currencySymbol || 'Rs.';
          state.currencyFormat = action.payload.settings.localization.currencyFormat || 'XX,XXX.XX';
          state.currencyId = action.payload.settings.localization.currencyId;
          state.currencyCulture = action.payload.settings.localization.currencyCulture || 'en-US';
        }
      })
      .addCase(fetchBusinessSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default businessSlice.reducer;
