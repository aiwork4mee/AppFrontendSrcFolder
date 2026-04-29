import { createSlice, createAsyncThunk, createSelector } from '@reduxjs/toolkit';
import { getAppointmentFeed } from '../api/appointyClient';
import { resolveServiceColor } from '../utils/serviceColor';

export const fetchAppointments = createAsyncThunk(
  'appointments/fetchAppointments',
  async (date, { getState }) => {
    const { token, tenantId } = getState().auth;
    const response = await getAppointmentFeed(date, token, tenantId);
    return response;
  }
);

const appointmentSlice = createSlice({
  name: 'appointments',
  initialState: {
    appointments: [],
    isLoading: false,
    error: null,
    filters: {
      services: [],
      staff: [],
      appointmentStatus: [],
      arrivalStatus: [],
    },
    isFilterActive: false,
  },
  reducers: {
    setFilters: (state, action) => {
      state.filters = action.payload;
      // Check if any filter category has selections
      state.isFilterActive =
        action.payload.services.length > 0 ||
        action.payload.staff.length > 0 ||
        action.payload.appointmentStatus.length > 0 ||
        action.payload.arrivalStatus.length > 0;
    },
    clearFilters: (state) => {
      state.filters = {
        services: [],
        staff: [],
        appointmentStatus: [],
        arrivalStatus: [],
      };
      state.isFilterActive = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAppointments.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAppointments.fulfilled, (state, action) => {
        state.isLoading = false;
        state.appointments = action.payload;
      })
      .addCase(fetchAppointments.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      });
  },
});

export const { setFilters, clearFilters } = appointmentSlice.actions;

const getAppointmentStatusTags = (appointment) => {
  const tags = new Set();

  const isCancelled = !!appointment.isCancelled;
  const isPaid = !!appointment.isPaid;
  const isFailed = !!appointment.isFailed;
  const isApproved =
    appointment.isApproved !== undefined ? appointment.isApproved : true;

  if (isCancelled) {
    tags.add('CANCELLED');
    return Array.from(tags);
  }

  if (isFailed && isApproved === false) {
    tags.add('FAILED');
  }

  if (isApproved === false) {
    tags.add('UNAPPROVED');
  }

  if (isPaid) {
    tags.add('PAID');
  } else {
    tags.add('UNPAID');
  }

  if (isApproved && !isPaid) {
    tags.add('CONFIRMED');
  }

  return Array.from(tags);
};

// Base selectors
const selectRawAppointments = (state) => state.appointments.appointments;
const selectFilters = (state) => state.appointments.filters;
const selectIsFilterActive = (state) => state.appointments.isFilterActive;

// Selector for filtered appointments
export const selectFilteredAppointments = createSelector(
  [selectRawAppointments, selectFilters, selectIsFilterActive],
  (appointments, filters, isFilterActive) => {
    // If no filters are active, return all appointments
    if (!isFilterActive) {
      return appointments;
    }

    return appointments.filter((apt) => {
      // Service filter
      if (filters.services.length > 0) {
        const serviceId = apt.Service?.id || apt.serviceId;
        if (!filters.services.includes(serviceId)) {
          return false;
        }
      }

      // Staff filter
      if (filters.staff.length > 0) {
        const staffId = apt.Staff?.id || apt.staffId;
        if (!filters.staff.includes(staffId)) {
          return false;
        }
      }

      // Appointment status filter
      if (filters.appointmentStatus.length > 0) {
        const tags = getAppointmentStatusTags(apt);
        const matches = filters.appointmentStatus.some((selected) =>
          tags.includes(selected)
        );
        if (!matches) {
          return false;
        }
      }

      // Arrival status filter
      if (filters.arrivalStatus.length > 0) {
        const arrivalStatusId = apt.arrivalStatus || apt.ArrivalStatus;
        if (!filters.arrivalStatus.includes(arrivalStatusId)) {
          return false;
        }
      }

      return true;
    });
  }
);

// Selector for grouped appointments (handles "X People Coming")
export const selectGroupedAppointments = createSelector(
  [selectFilteredAppointments],
  (filtered) => {
    const grouped = {};
    
    filtered.forEach(apt => {
      // Key: StartTime_ServiceId_StaffId
      // Ensure we have these fields. Fallback to ID if not.
      const key = `${apt.appointmentStartTime}_${apt.serviceId}_${apt.staffId}`;
      
      if (!grouped[key]) {
        grouped[key] = {
          groupKey: key,
          isGroup: false,
          appointments: [],
          // Common properties for display
          appointmentStartTime: apt.appointmentStartTime,
          serviceId: apt.serviceId,
          staffId: apt.staffId,
          serviceName: apt.serviceName || apt.Service?.title,
          staffName: apt.staffName || apt.Staff?.name,
          serviceColor: resolveServiceColor(apt),
          totalQuantity: 0
        };
      }
      grouped[key].appointments.push(apt);
      grouped[key].totalQuantity += (apt.quantity || 1);
    });

    return Object.values(grouped).map(group => {
      // Old app parity: treat as group only when we have multiple records.
      if (group.appointments.length > 1) {
        group.isGroup = true;
        return group;
      }
      // Single record always behaves like a normal appointment card.
      return group.appointments[0];
    });
  }
);

export default appointmentSlice.reducer;
