import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'appointy_session';
const SESSION_EXPIRY_DAYS = 30;

class SecureStorageService {
  // Store session data when user checks "Remember me"
  async storeSession(token, username, role, rememberMe) {
    if (!rememberMe) {
      // If remember me is false, don't store anything
      return;
    }

    try {
      const sessionData = {
        token,
        username,
        role,
        timestamp: Date.now(),
        expiresAt: Date.now() + (SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000) // 30 days
      };

      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(sessionData));
      console.log('Session stored securely');
    } catch (error) {
      console.error('Failed to store session:', error);
    }
  }

  // Retrieve stored session for auto-login
  async getStoredSession() {
    try {
      const sessionJson = await SecureStore.getItemAsync(SESSION_KEY);

      if (!sessionJson) {
        return null;
      }

      const sessionData = JSON.parse(sessionJson);
      
      // Check if session has expired
      if (Date.now() > sessionData.expiresAt) {
        console.log('Session expired, clearing stored data');
        await this.clearSession();
        return null;
      }

      return {
        token: sessionData.token,
        username: sessionData.username,
        role: sessionData.role,
        timestamp: sessionData.timestamp,
        expiresAt: sessionData.expiresAt
      };
    } catch (error) {
      console.error('Failed to retrieve session:', error);
      return null;
    }
  }

  // Check if a session exists
  async hasStoredSession() {
    try {
      const sessionJson = await SecureStore.getItemAsync(SESSION_KEY);
      return sessionJson !== null;
    } catch (error) {
      console.error('Failed to check session existence:', error);
      return false;
    }
  }

  // Clear stored session (logout)
  async clearSession() {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      console.log('Session cleared');
    } catch (error) {
      console.error('Failed to clear session:', error);
    }
  }

  // Update session activity (extend expiration)
  async updateSessionActivity(currentSession) {
    try {
      const updatedSession = {
        ...currentSession,
        timestamp: Date.now(),
        expiresAt: Date.now() + (SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000)
      };

      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(updatedSession));
      return updatedSession;
    } catch (error) {
      console.error('Failed to update session activity:', error);
      return currentSession;
    }
  }

  // Check if session is about to expire (within 7 days)
  isSessionNearExpiry(session) {
    const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
    return (session.expiresAt - Date.now()) < sevenDaysInMs;
  }

  // Get session time remaining in days
  getSessionTimeRemaining(session) {
    const timeLeft = session.expiresAt - Date.now();
    return Math.ceil(timeLeft / (24 * 60 * 60 * 1000));
  }
}

export default new SecureStorageService();