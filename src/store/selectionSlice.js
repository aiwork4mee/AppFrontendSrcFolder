import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  pendingSelection: null, // simplified to just a string identifier
  selectedCountry: null,
  selectedState: null,
  selectedCity: null,
  selectedProfession: null,
};

const selectionSlice = createSlice({
  name: 'selection',
  initialState,
  reducers: {
    setPendingSelection: (state, action) => {
      state.pendingSelection = action.payload;
    },
    clearPendingSelection: (state) => {
      state.pendingSelection = null;
    },
    setSelectedCountry: (state, action) => {
      state.selectedCountry = action.payload;
      state.selectedState = null;
      state.selectedCity = null;
    },
    setSelectedState: (state, action) => {
      state.selectedState = action.payload;
      state.selectedCity = null;
    },
    setSelectedCity: (state, action) => {
      state.selectedCity = action.payload;
    },
    setSelectedProfession: (state, action) => {
      state.selectedProfession = action.payload;
    },
    clearSelection: (state) => {
      state.selectedCountry = null;
      state.selectedState = null;
      state.selectedCity = null;
      state.selectedProfession = null;
      state.pendingSelection = null;
    },
  },
});

export const {
  setPendingSelection,
  clearPendingSelection,
  setSelectedCountry,
  setSelectedState,
  setSelectedCity,
  setSelectedProfession,
  clearSelection,
} = selectionSlice.actions;

export default selectionSlice.reducer;