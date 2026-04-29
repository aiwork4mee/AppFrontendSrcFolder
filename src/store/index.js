import { configureStore, combineReducers } from '@reduxjs/toolkit';
import authReducer, { logout } from './authSlice';
import appointmentReducer from './appointmentSlice';
import createAppointmentReducer from './createAppointmentSlice';
import backgroundReducer from './backgroundSlice';
import businessReducer from './businessSlice';
import rescheduleReducer from './rescheduleSlice';
import selectionReducer from './selectionSlice';

const appReducer = combineReducers({
  auth: authReducer,
  appointments: appointmentReducer,
  createAppointment: createAppointmentReducer,
  background: backgroundReducer,
  business: businessReducer,
  reschedule: rescheduleReducer,
  selection: selectionReducer,
});

const rootReducer = (state, action) => {
  if (action.type === logout.type) {
    // Reset state to undefined triggers the initial state in all reducers
    state = undefined;
  }
  return appReducer(state, action);
};

export const store = configureStore({
  reducer: rootReducer,
});
