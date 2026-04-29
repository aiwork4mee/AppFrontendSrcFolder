import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getStaff, getAvailableTimes, getAvailableEndTimes, rescheduleAppointment } from '../api/appointyClient';

export const fetchStaffForReschedule = createAsyncThunk(
  'reschedule/fetchStaff',
  async (_, { getState }) => {
    const { token, tenantId } = getState().auth;
    const response = await getStaff(token, tenantId);
    return response;
  }
);

export const fetchAvailableTimesForReschedule = createAsyncThunk(
  'reschedule/fetchAvailableTimes',
  async ({ serviceId, staffId, date }, { getState }) => {
    const { token, tenantId } = getState().auth;
    const response = await getAvailableTimes(serviceId, staffId, date, token, tenantId);
    return response;
  }
);

export const fetchAvailableEndTimesForReschedule = createAsyncThunk(
  'reschedule/fetchAvailableEndTimes',
  async ({ appointmentId, staffId, serviceId, date }, { getState }) => {
    const { token, tenantId } = getState().auth;
    const response = await getAvailableEndTimes(appointmentId, staffId, serviceId, date, token, tenantId);
    return response;
  }
);

export const performReschedule = createAsyncThunk(
  'reschedule/performReschedule',
  async ({ appointmentId, rescheduleData }, { getState, rejectWithValue }) => {
    try {
      const { token, tenantId } = getState().auth;
      const response = await rescheduleAppointment(appointmentId, rescheduleData, token, tenantId);
      return response;
    } catch (error) {
      const errorData = error.response?.data || {};
      const errorMessage = errorData.message || 
                          errorData.Message || 
                          errorData.error_description ||
                          errorData.errorDescription ||
                          (typeof errorData === 'string' ? errorData : null) ||
                          error.message || 
                          'Reschedule failed';
      return rejectWithValue(errorMessage);
    }
  }
);

const rescheduleSlice = createSlice({
  name: 'reschedule',
  initialState: {
    staff: [],
    availableTimes: [],
    availableEndTimes: [],
    selectedStaff: null,
    selectedDate: null,
    selectedTime: null,
    endTime: null,
    customEndTime: null,
    emailNotification: true,
    smsNotification: false,
    quantity: 1,
    isLoading: false,
    isLoadingEndTimes: false,
    error: null,
    rescheduleSuccess: false,
  },
  reducers: {
    setSelectedStaff: (state, action) => {
      state.selectedStaff = action.payload;
    },
    setSelectedDate: (state, action) => {
      state.selectedDate = action.payload;
    },
    setSelectedTime: (state, action) => {
      state.selectedTime = action.payload;
    },
    setEndTime: (state, action) => {
      state.endTime = action.payload;
    },
    setEmailNotification: (state, action) => {
      state.emailNotification = action.payload;
    },
    setSmsNotification: (state, action) => {
      state.smsNotification = action.payload;
    },
    setQuantity: (state, action) => {
      state.quantity = action.payload;
    },
    setCustomEndTime: (state, action) => {
      state.customEndTime = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    resetRescheduleState: (state) => {
      state.selectedStaff = null;
      state.selectedDate = null;
      state.selectedTime = null;
      state.endTime = null;
      state.customEndTime = null;
      state.availableTimes = [];
      state.availableEndTimes = [];
      state.emailNotification = true;
      state.smsNotification = false;
      state.quantity = 1;
      state.error = null;
      state.rescheduleSuccess = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch staff
      .addCase(fetchStaffForReschedule.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchStaffForReschedule.fulfilled, (state, action) => {
        state.isLoading = false;
        state.staff = action.payload.filter(staff => !staff.isHiddenFromAdmin);
      })
      .addCase(fetchStaffForReschedule.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      // Fetch available times
      .addCase(fetchAvailableTimesForReschedule.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.availableTimes = [];
      })
      .addCase(fetchAvailableTimesForReschedule.fulfilled, (state, action) => {
        state.isLoading = false;
        state.availableTimes = action.payload;
      })
      .addCase(fetchAvailableTimesForReschedule.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      // Fetch available end times
      .addCase(fetchAvailableEndTimesForReschedule.pending, (state) => {
        state.isLoadingEndTimes = true;
        state.availableEndTimes = [];
      })
      .addCase(fetchAvailableEndTimesForReschedule.fulfilled, (state, action) => {
        state.isLoadingEndTimes = false;
        state.availableEndTimes = action.payload;
      })
      .addCase(fetchAvailableEndTimesForReschedule.rejected, (state, action) => {
        state.isLoadingEndTimes = false;
      })
      // Perform reschedule
      .addCase(performReschedule.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.rescheduleSuccess = false;
      })
      .addCase(performReschedule.fulfilled, (state, action) => {
        state.isLoading = false;
        state.rescheduleSuccess = true;
      })
      .addCase(performReschedule.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.rescheduleSuccess = false;
      });
  },
});

export const {
  setSelectedStaff,
  setSelectedDate,
  setSelectedTime,
  setEndTime,
  setCustomEndTime,
  setEmailNotification,
  setSmsNotification,
  setQuantity,
  clearError,
  resetRescheduleState,
} = rescheduleSlice.actions;

export default rescheduleSlice.reducer;
