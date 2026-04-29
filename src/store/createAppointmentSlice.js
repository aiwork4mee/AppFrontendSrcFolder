import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getServices, getStaff, getAvailableTimes, createAppointment, getCustomers } from '../api/appointyClient';

export const fetchServices = createAsyncThunk('createAppointment/fetchServices', async (_, { getState }) => {
  const { token, tenantId } = getState().auth;
  const response = await getServices(token, tenantId);
  return response;
});

export const fetchStaff = createAsyncThunk('createAppointment/fetchStaff', async (_, { getState }) => {
  const { token, tenantId } = getState().auth;
  const response = await getStaff(token, tenantId);
  return response;
});

export const fetchAvailableTimes = createAsyncThunk(
  'createAppointment/fetchAvailableTimes',
  async ({ serviceId, staffId, date }, { getState }) => {
    const { token, tenantId } = getState().auth;
    const response = await getAvailableTimes(serviceId, staffId, date, token, tenantId);
    return response;
  }
);

export const fetchCustomers = createAsyncThunk(
  'createAppointment/fetchCustomers',
  async ({ offset = 0, limit = 100, fetchAll = false, progressive = false } = {}, { getState, dispatch }) => {
    const { token, tenantId } = getState().auth;
    const role = getState().auth?.user?.role;
    
    // Progressive loading: show first page immediately, then load more in background
    if (fetchAll && progressive) {
      // Fetch first page
      console.log('[customers] fetchCustomers', { role, tenantId, offset, limit, fetchAll, progressive });
      const firstResponse = await getCustomers(token, tenantId, { 
        offset, 
        limit, 
        sort: 'CREATEDON' 
      });
      
      const firstPageCustomers = firstResponse?.results || [];
      const nextUrl = firstResponse?.next_URL || null;
      
      // Update state with first page immediately
      dispatch(setHasMoreCustomers({ hasMore: !!nextUrl, nextUrl }));
      
      // If there are more pages, fetch them in background
      if (nextUrl) {
        // Continue fetching in background without blocking
        (async () => {
          let currentNextUrl = nextUrl;
          let pageCount = 1;
          const maxPages = 100; // Safety limit
          
          while (currentNextUrl && pageCount < maxPages) {
            try {
              const response = await getCustomers(token, tenantId, { 
                nextUrl: currentNextUrl 
              });
              
              const customers = response?.results || [];
              if (customers.length > 0) {
                // Append customers as they arrive
                dispatch(appendCustomers(customers));
                dispatch(setHasMoreCustomers({ 
                  hasMore: !!response?.next_URL, 
                  nextUrl: response?.next_URL || null 
                }));
              }
              
              currentNextUrl = response?.next_URL || null;
              pageCount++;
            } catch (error) {
              console.error('Error fetching additional customers:', error);
              break;
            }
          }
        })();
      }
      
      return {
        results: firstPageCustomers,
        totalRecord: firstResponse?.totalRecord || firstPageCustomers.length,
        next_URL: nextUrl,
      };
    }
    
    // If fetchAll is true but not progressive, fetch all pages before returning
    if (fetchAll) {
      const allCustomers = [];
      let nextUrl = null;
      let pageCount = 0;
      const maxPages = 100; // Safety limit to prevent infinite loops
      
      do {
        const response = await getCustomers(token, tenantId, { 
          offset: pageCount === 0 ? offset : 0, 
          limit, 
          nextUrl,
          sort: 'CREATEDON' 
        });
        
        const customers = response?.results || [];
        allCustomers.push(...customers);
        nextUrl = response?.next_URL || null;
        pageCount++;
        
        // Stop if no more pages or safety limit reached
        if (!nextUrl || pageCount >= maxPages) {
          break;
        }
      } while (nextUrl);
      
      return {
        results: allCustomers,
        totalRecord: allCustomers.length,
        next_URL: null, // No more pages
      };
    }
    
    // Otherwise, fetch single page as before
    const response = await getCustomers(token, tenantId, { offset, limit });
    return response;
  }
);

// Action to load more customers (for manual pagination if needed)
export const loadMoreCustomers = createAsyncThunk(
  'createAppointment/loadMoreCustomers',
  async (_, { getState, dispatch }) => {
    const { token, tenantId } = getState().auth;
    const { nextCustomerUrl } = getState().createAppointment;
    
    if (!nextCustomerUrl) {
      return { results: [], next_URL: null };
    }
    
    const response = await getCustomers(token, tenantId, { nextUrl: nextCustomerUrl });
    
    dispatch(setHasMoreCustomers({ 
      hasMore: !!response?.next_URL, 
      nextUrl: response?.next_URL || null 
    }));
    
    return response;
  }
);

export const bookAppointment = createAsyncThunk(
  'createAppointment/bookAppointment',
  async (appointmentData, { getState, rejectWithValue }) => {
    try {
      const { token, tenantId } = getState().auth;
      const response = await createAppointment(appointmentData, token, tenantId);
      return response;
    } catch (error) {
      const errorData = error.response?.data || {};
      const errorMessage = errorData.message || 
                          errorData.Message || 
                          errorData.error_description ||
                          errorData.errorDescription ||
                          (typeof errorData === 'string' ? errorData : null) ||
                          error.message || 
                          'Booking failed';
      return rejectWithValue(errorMessage);
    }
  }
);

const createAppointmentSlice = createSlice({
  name: 'createAppointment',
  initialState: {
    services: [],
    staff: [],
    availableTimes: [],
    customers: [],
    totalCustomers: 0,
    isLoading: false,
    isLoadingMore: false,
    hasMoreCustomers: false,
    nextCustomerUrl: null,
    error: null,
  },
  reducers: {
    appendCustomers: (state, action) => {
      // Append new customers to existing list (for progressive loading)
      state.customers = [...state.customers, ...(action.payload || [])];
    },
    setHasMoreCustomers: (state, action) => {
      state.hasMoreCustomers = action.payload.hasMore;
      state.nextCustomerUrl = action.payload.nextUrl || null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchServices.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchServices.fulfilled, (state, action) => {
        state.isLoading = false;
        state.services = action.payload.filter(service => !service.isHiddenFromAdmin);
      })
      .addCase(fetchServices.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(fetchStaff.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchStaff.fulfilled, (state, action) => {
        state.isLoading = false;
        state.staff = action.payload.filter(staff => !staff.isHiddenFromAdmin);
      })
      .addCase(fetchStaff.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(fetchAvailableTimes.pending, (state) => {
        state.isLoading = true;
        state.availableTimes = [];
      })
      .addCase(fetchAvailableTimes.fulfilled, (state, action) => {
        state.isLoading = false;
        state.availableTimes = action.payload;
      })
      .addCase(fetchAvailableTimes.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(fetchCustomers.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.isLoading = false;
        const newCustomers = action.payload?.results || [];
        
        if (action.meta.arg?.progressive) {
          // In progressive mode, replace with first page (subsequent pages use appendCustomers)
          state.customers = newCustomers;
          state.totalCustomers = action.payload?.totalRecord || newCustomers.length;
        } else {
          // Non-progressive: replace all customers
          state.customers = newCustomers;
          state.totalCustomers = action.payload?.totalRecord || newCustomers.length;
        }
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
      })
      .addCase(loadMoreCustomers.pending, (state) => {
        state.isLoadingMore = true;
      })
      .addCase(loadMoreCustomers.fulfilled, (state, action) => {
        state.isLoadingMore = false;
        const newCustomers = action.payload?.results || [];
        state.customers = [...state.customers, ...newCustomers];
      })
      .addCase(loadMoreCustomers.rejected, (state, action) => {
        state.isLoadingMore = false;
        state.error = action.error.message;
      })
      .addCase(bookAppointment.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(bookAppointment.fulfilled, (state, action) => {
        state.isLoading = false;
        // Handle successful booking, e.g., clear form, show success message
      })
      .addCase(bookAppointment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
      });
  },
});

export const { appendCustomers, setHasMoreCustomers } = createAppointmentSlice.actions;
export default createAppointmentSlice.reducer;
