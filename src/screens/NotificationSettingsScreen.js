import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Platform,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NotificationSettingsScreen = () => {
  const [bookingsEnabled, setBookingsEnabled] = useState(true);
  const [rescheduleEnabled, setRescheduleEnabled] = useState(true);
  const [cancelEnabled, setCancelEnabled] = useState(true);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const prefs = await AsyncStorage.getItem('notification_preferences');
      if (prefs) {
        const parsed = JSON.parse(prefs);
        const approveValue =
          typeof parsed.approve_booking === 'boolean'
            ? parsed.approve_booking
            : typeof parsed.booking === 'boolean'
              ? parsed.booking
              : true;
        const unapproveValue =
          typeof parsed.unapprove_booking === 'boolean'
            ? parsed.unapprove_booking
            : typeof parsed.booking === 'boolean'
              ? parsed.booking
              : true;
        const bookingValue = approveValue && unapproveValue;
        setBookingsEnabled(bookingValue);
        setRescheduleEnabled(parsed.reschedule_booking !== false);
        setCancelEnabled(parsed.cancel_booking !== false);
      }
    } catch (_e) {}
  };

  const savePreferences = async (updates) => {
    try {
      const prefs = await AsyncStorage.getItem('notification_preferences');
      const current = prefs ? JSON.parse(prefs) : {};
      const next = { ...current, ...updates };
      await AsyncStorage.setItem('notification_preferences', JSON.stringify(next));
      DeviceEventEmitter.emit('notificationPrefsUpdated');
    } catch (_e) {}
  };

  const handleBookingsToggle = (value) => {
    setBookingsEnabled(value);
    savePreferences({
      booking: value,
      approve_booking: value,
      unapprove_booking: value,
    });
  };

  const handleRescheduleToggle = (value) => {
    setRescheduleEnabled(value);
    savePreferences({ reschedule_booking: value });
  };

  const handleCancelToggle = (value) => {
    setCancelEnabled(value);
    savePreferences({ cancel_booking: value });
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Remote Notifications Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>REMOTE NOTIFICATIONS</Text>

          {/* Bookings Toggle with Sub-options */}
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Bookings</Text>
              <Switch
                value={bookingsEnabled}
                onValueChange={handleBookingsToggle}
                trackColor={{ false: '#E0E0E0', true: '#4FC3F7' }}
                thumbColor={bookingsEnabled ? '#FFFFFF' : '#F5F5F5'}
                ios_backgroundColor="#E0E0E0"
              />
            </View>

            {/* Sub-options for Bookings */}
            {bookingsEnabled && (
              <View style={styles.subOptions}>
                <View style={styles.subOption}>
                  <View style={styles.checkmarkContainer}>
                    <Ionicons name="checkmark-circle" size={20} color="#4FC3F7" />
                  </View>
                  <Text style={styles.subOptionText}>Approved Booking</Text>
                </View>
                <View style={styles.subOption}>
                  <View style={styles.checkmarkContainer}>
                    <Ionicons name="checkmark-circle" size={20} color="#4FC3F7" />
                  </View>
                  <Text style={styles.subOptionText}>Unapproved Booking</Text>
                </View>
              </View>
            )}
          </View>

          {/* Reschedule Booking Toggle */}
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Reschedule Booking</Text>
              <Switch
                value={rescheduleEnabled}
                onValueChange={handleRescheduleToggle}
                trackColor={{ false: '#E0E0E0', true: '#4FC3F7' }}
                thumbColor={rescheduleEnabled ? '#FFFFFF' : '#F5F5F5'}
                ios_backgroundColor="#E0E0E0"
              />
            </View>
          </View>

          {/* Cancel Booking Toggle */}
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Cancel Booking</Text>
              <Switch
                value={cancelEnabled}
                onValueChange={handleCancelToggle}
                trackColor={{ false: '#E0E0E0', true: '#4FC3F7' }}
                thumbColor={cancelEnabled ? '#FFFFFF' : '#F5F5F5'}
                ios_backgroundColor="#E0E0E0"
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingTop: 100, // Space for transparent header
  },
  sectionContainer: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginLeft: 16,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  settingCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  settingLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '400',
  },
  subOptions: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    marginTop: 8,
    paddingTop: 12,
  },
  subOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  checkmarkContainer: {
    marginRight: 12,
  },
  subOptionText: {
    fontSize: 15,
    color: '#555',
  },
});

export default NotificationSettingsScreen;
