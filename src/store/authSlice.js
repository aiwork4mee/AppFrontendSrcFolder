import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as SecureStore from 'expo-secure-store';
import { loginAPI, getUserInfo, getBusinessProfile } from '../api/appointyClient';
import secureStorage from '../services/secureStorage';
import { isAdminRole, isManagerRole, isStaffRole, resolveUserRole } from '../utils/roles';

const normalizeId = (value) => {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized.length ? normalized : null;
};

const deriveTenantAndStaffIds = (userInfo, role) => {
  const subParts = typeof userInfo?.sub === 'string' ? userInfo.sub.split('-') : [];
  const subRole = String(subParts[1] || '').toLowerCase();
  const isScopedStaffRole =
    isStaffRole(role) ||
    isManagerRole(role) ||
    subRole === 'staff' ||
    subRole === 'manager';

  let tenantIdFromSub = null;
  let staffIdFromSub = null;

  if (subParts.length >= 3) {
    if (isScopedStaffRole) {
      // Observed staff shape: "<staffId>-staff-<tenantId>"
      staffIdFromSub = subParts[0];
      tenantIdFromSub = subParts[2];
    } else {
      // Observed admin shape: "<tenantId>-admin-<tenantId>"
      tenantIdFromSub = subParts[0];
      staffIdFromSub = subParts[2] || subParts[0];
    }
  }

  // Prefer explicit claims; sub parsing is inconsistent across legacy flows.
  const tenantId = normalizeId(
    userInfo?.tenant_id ??
      userInfo?.tenantId ??
      userInfo?.location ??
      tenantIdFromSub,
  );

  let staffId = normalizeId(
    userInfo?.staff_id ??
      userInfo?.staffId ??
      userInfo?.employee_id ??
      staffIdFromSub,
  );

  if (!staffId && isAdminRole(role) && tenantId) {
    // Admin/owner accounts are often targeted via business id as staff id.
    staffId = tenantId;
  }

  return { tenantId, staffId };
};

export const login = createAsyncThunk(
  'auth/login',
  async ({ username, password, role, rememberMe, tenantName }, { rejectWithValue }) => {
    try {
      const normalizedTenant = tenantName?.trim() || null;
      if (role === 'Staff' && !normalizedTenant) {
        return rejectWithValue({ error_description: 'Appointy username is required.' });
      }
      const data = await loginAPI(username, password, role, normalizedTenant);
      await SecureStore.setItemAsync('token', data.access_token);
      
      // Get user info to extract identifiers
      let tenantId = null;
      let staffId = null;
      let displayName = null;
      let businessProfile = null;
      let resolvedRole = role;
      
      try {
        const userInfo = await getUserInfo(data.access_token);
        resolvedRole = resolveUserRole(userInfo, role);
        const ids = deriveTenantAndStaffIds(userInfo, resolvedRole);
        tenantId = ids.tenantId;
        staffId = ids.staffId;
        displayName = userInfo?.name || userInfo?.givenname || null;
        if (tenantId) {
          businessProfile = await getBusinessProfile(data.access_token, tenantId);
        }
      } catch (profileError) {
        console.warn('Failed to fetch user info or business profile:', profileError);
      }
      
      // Store session securely if remember me is checked
      await secureStorage.storeSession(data.access_token, username, resolvedRole, rememberMe);
      
      const user = { username, role: resolvedRole, staffId, name: displayName };
      if ((isStaffRole(resolvedRole) || isManagerRole(resolvedRole)) && normalizedTenant) {
        user.tenantName = normalizedTenant;
      }
      return { user, token: data.access_token, tenantId, businessProfile, rememberMe };
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

// Auto-login from stored session
export const autoLogin = createAsyncThunk(
  'auth/autoLogin',
  async (_, { rejectWithValue }) => {
    try {
      const storedSession = await secureStorage.getStoredSession();
      
      if (!storedSession) {
        return rejectWithValue({ error: 'No stored session found' });
      }

      // Update session activity to extend expiration
      const updatedSession = await secureStorage.updateSessionActivity(storedSession);
      
      // Store the current token in SecureStore for API calls
      await SecureStore.setItemAsync('token', storedSession.token);
      
      const user = { username: storedSession.username, role: storedSession.role };

      let tenantId = null;
      let businessProfile = null;
      let staffId = null;
      let displayName = null;
      let resolvedRole = storedSession.role;
      try {
        const userInfo = await getUserInfo(storedSession.token);
        resolvedRole = resolveUserRole(userInfo, storedSession.role);
        const ids = deriveTenantAndStaffIds(userInfo, resolvedRole);
        tenantId = ids.tenantId;
        staffId = ids.staffId;
        displayName = userInfo?.name || userInfo?.givenname || null;
        if (tenantId) {
          businessProfile = await getBusinessProfile(storedSession.token, tenantId);
        }
      } catch (_e) {
        // swallow profile errors in auto-login
      }

      const enrichedUser = { ...user, role: resolvedRole, staffId, name: displayName };

      return { user: enrichedUser, token: storedSession.token, sessionInfo: updatedSession, tenantId, businessProfile };
    } catch (error) {
      console.error('Auto-login failed:', error);
      return rejectWithValue({ error: 'Auto-login failed' });
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: null,
    tenantId: null,
    businessProfile: null,
    isLoading: false,
    isAutoLoading: false,
    error: null,
    sessionInfo: null,
    isLoggedIn: false,
  },
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.tenantId = null;
      state.businessProfile = null;
      state.sessionInfo = null;
      state.isLoggedIn = false;
      SecureStore.deleteItemAsync('token');
      // Clear secure storage
      secureStorage.clearSession();
    },
    clearError: (state) => {
      state.error = null;
    },
    updateSessionActivity: (state, action) => {
      state.sessionInfo = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Regular login
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.tenantId = action.payload.tenantId;
        state.businessProfile = action.payload.businessProfile;
        state.isLoggedIn = true;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
        state.isLoggedIn = false;
      })
      // Auto-login
      .addCase(autoLogin.pending, (state) => {
        state.isAutoLoading = true;
        state.error = null;
      })
      .addCase(autoLogin.fulfilled, (state, action) => {
        state.isAutoLoading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.sessionInfo = action.payload.sessionInfo;
        if (action.payload.tenantId) state.tenantId = action.payload.tenantId;
        if (action.payload.businessProfile) state.businessProfile = action.payload.businessProfile;
        state.isLoggedIn = true;
        state.error = null;
      })
      .addCase(autoLogin.rejected, (state, action) => {
        state.isAutoLoading = false;
        state.error = null; // Don't show auto-login errors to user
        state.isLoggedIn = false;
      });
  },
});

export const { logout, clearError, updateSessionActivity } = authSlice.actions;

export default authSlice.reducer;
