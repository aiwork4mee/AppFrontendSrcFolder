import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { File, Paths } from 'expo-file-system';

export const loadBackgroundImage = createAsyncThunk(
  'background/loadBackgroundImage',
  async () => {
    try {
      const customBgFile = new File(Paths.document, 'Photo.jpg');
      if (customBgFile.exists) {
        return customBgFile.uri;
      }
      return null;
    } catch (error) {
      throw error;
    }
  }
);

export const saveBackgroundImage = createAsyncThunk(
  'background/saveBackgroundImage',
  async (imageUri) => {
    try {
      const customBgFile = new File(Paths.document, 'Photo.jpg');
      const sourceFile = new File(imageUri);
      
      if (customBgFile.exists) {
        customBgFile.delete();
      }
      
      sourceFile.copy(customBgFile);
      // Append timestamp query param so Image component notices change even when path is same
      return `${customBgFile.uri}?t=${Date.now()}`;
    } catch (error) {
      throw error;
    }
  }
);

export const resetToDefaultBackground = createAsyncThunk(
  'background/resetToDefaultBackground',
  async () => {
    try {
      const customBgFile = new File(Paths.document, 'Photo.jpg');
      if (customBgFile.exists) {
        customBgFile.delete();
      }
      return null;
    } catch (error) {
      throw error;
    }
  }
);

const backgroundSlice = createSlice({
  name: 'background',
  initialState: {
    customBackgroundUri: null,
    isLoading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadBackgroundImage.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loadBackgroundImage.fulfilled, (state, action) => {
        state.isLoading = false;
        state.customBackgroundUri = action.payload;
      })
      .addCase(loadBackgroundImage.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(saveBackgroundImage.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(saveBackgroundImage.fulfilled, (state, action) => {
        state.isLoading = false;
        state.customBackgroundUri = action.payload;
      })
      .addCase(saveBackgroundImage.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(resetToDefaultBackground.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(resetToDefaultBackground.fulfilled, (state) => {
        state.isLoading = false;
        state.customBackgroundUri = null;
      })
      .addCase(resetToDefaultBackground.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      });
  },
});

export default backgroundSlice.reducer;
