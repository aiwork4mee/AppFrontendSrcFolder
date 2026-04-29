import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { usePostHog } from 'posthog-react-native';
import { autoLogin } from '../store/authSlice';

const AuthWrapper = ({ children }) => {
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const { isAutoLoading, isLoggedIn, token, user, tenantId } = useSelector(
    (state) => state.auth,
  );
  const previousIsLoggedInRef = useRef(isLoggedIn);
  const lastIdentifyKeyRef = useRef(null);

  useEffect(() => {
    // Attempt auto-login when app starts
    const checkStoredSession = async () => {
      try {
        await dispatch(autoLogin()).unwrap();
      } catch (_error) {
        // Auto-login failed, user will need to login manually
        console.log('Auto-login not available, showing login screen');
      }
    };

    // Only attempt auto-login if not already logged in
    if (!token && !isLoggedIn) {
      checkStoredSession();
    }
  }, [dispatch, token, isLoggedIn]);

  useEffect(() => {
    const staffId = user?.staffId ?? null;
    const distinctId = user?.username ? String(user.username) : null;
    const identifyKey = [distinctId, tenantId ?? null, staffId ?? null].join('|');

    if (!isLoggedIn || !distinctId) {
      return;
    }

    if (lastIdentifyKeyRef.current === identifyKey) {
      return;
    }

    lastIdentifyKeyRef.current = identifyKey;

    posthog?.identify?.(distinctId, {
      role: user?.role ?? null,
      name: user?.name ?? null,
      staff_id: staffId !== null && staffId !== undefined ? String(staffId) : null,
      tenant_id: tenantId !== null && tenantId !== undefined ? String(tenantId) : null,
      org_id: tenantId !== null && tenantId !== undefined ? String(tenantId) : null,
    });
  }, [isLoggedIn, posthog, tenantId, user]);

  useEffect(() => {
    const wasLoggedIn = previousIsLoggedInRef.current;
    previousIsLoggedInRef.current = isLoggedIn;

    if (wasLoggedIn && !isLoggedIn) {
      lastIdentifyKeyRef.current = null;
      posthog?.reset?.();
    }
  }, [isLoggedIn, posthog]);

  // Show loading spinner while checking for auto-login
  if (isAutoLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffffff" style={styles.loadingSpinner} />
      </View>
    );
  }

  return children;
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6d359f',
  },
  loadingSpinner: {
    transform: [{ scale: 1.6 }],
  },
});

export default AuthWrapper;
