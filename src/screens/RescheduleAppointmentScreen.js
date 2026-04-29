import React, { useEffect, useState, useLayoutEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  Switch,
  ScrollView,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useRoute, useNavigation } from '@react-navigation/native';
import { usePostHog } from 'posthog-react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  fetchStaffForReschedule,
  fetchAvailableTimesForReschedule,
  fetchAvailableEndTimesForReschedule,
  performReschedule,
  setSelectedStaff,
  setSelectedDate,
  setSelectedTime,
  setEndTime,
  setCustomEndTime,
  setEmailNotification,
  setSmsNotification,
  setQuantity,
  resetRescheduleState,
  clearError,
} from '../store/rescheduleSlice';
import { isStaffRole } from '../utils/roles';
import { resolveServiceColor } from '../utils/serviceColor';
import {
  formatDisplayDate,
  parseLocalDateString,
  toPickerDateString,
} from '../utils/dateOnly';

const SLOT_ROW_HEIGHT = 44;

const RescheduleAppointmentScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const businessDateFormat = useSelector(
    (state) => state.business?.settings?.localization?.dateFormat || ''
  );

  const { orderId, appointment, orderDetails } = route.params;
  
  const { user } = useSelector((state) => state.auth);
  const quantityLabel = useSelector((state) =>
    state.business?.settings?.quantityAlias?.singular ||
    state.business?.settings?.quantityAlias?.plural ||
    'Quantity'
  );
  const {
    staff,
    availableTimes,
    availableEndTimes,
    selectedStaff,
    selectedDate,
    selectedTime,
    endTime,
    customEndTime,
    emailNotification,
    quantity,
    isLoading,
    isLoadingEndTimes,
    error,
    rescheduleSuccess,
  } = useSelector((state) => state.reschedule);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const slotScrollRef = useRef(null);
  const endSlotScrollRef = useRef(null);

  // Extract service info
  const service = appointment?.service || {};
  const serviceColor = resolveServiceColor(service);
  const serviceName = appointment?.serviceName || service?.name || 'Service';
  const serviceDuration = service?.durationInMinutes || 30;
  const serviceCapacity = Number(service?.capacity ?? service?.Capacity ?? 1) || 1;

  const resolveEntityId = (entity) => entity?.id ?? entity?.Id ?? null;
  const isStaffUser = isStaffRole(user?.role);
  const isAdminUser = !isStaffUser;
  const isWalkInCustomer = orderDetails?.customer?.id === 1;

  const toBool = (value) =>
    value === true || value === 'true' || value === 1 || value === '1';

  const parseApiDateTime = (value) => {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const primary = new Date(value);
    if (!Number.isNaN(primary.getTime())) return primary;
    if (typeof value === 'string') {
      const normalized = new Date(value.replace(' ', 'T'));
      if (!Number.isNaN(normalized.getTime())) return normalized;
    }
    return null;
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: '',
      headerBackTitleVisible: false,
      headerStyle: { backgroundColor: serviceColor },
      headerTitleStyle: { color: '#fff' },
      headerTintColor: '#fff',
      headerShadowVisible: false,
    });
  }, [navigation, serviceColor]);

  useEffect(() => {
    // Initialize state with current appointment data
    if (appointment) {
      const appointmentStart = parseApiDateTime(
        appointment.appointmentStartTime ??
          appointment.startTime ??
          appointment.StartTime
      );
      const appointmentEnd = parseApiDateTime(
        appointment.appointmentEndTime ??
          appointment.endTime ??
          appointment.EndTime
      );

      const initialStaffId = isStaffUser
        ? (user?.staffId ??
            appointment.staffId ??
            appointment.staff?.id ??
            appointment.Staff?.id ??
            appointment.StaffId ??
            null)
        : (appointment.staffId ??
            appointment.staff?.id ??
            appointment.Staff?.id ??
            appointment.StaffId ??
            null);
      dispatch(setSelectedStaff(initialStaffId));
      if (appointmentStart) {
        const year = appointmentStart.getFullYear();
        const month = String(appointmentStart.getMonth() + 1).padStart(2, '0');
        const day = String(appointmentStart.getDate()).padStart(2, '0');
        dispatch(setSelectedDate(`${year}-${month}-${day}`));
        dispatch(setSelectedTime(formatTime12Hour(appointmentStart)));
      }
      if (appointmentStart) {
        const defaultEnd =
          appointmentEnd ||
          new Date(appointmentStart.getTime() + serviceDuration * 60000);
        dispatch(setEndTime(formatTime12Hour(defaultEnd)));
      }
      dispatch(setEmailNotification(!isWalkInCustomer));
      dispatch(setSmsNotification(false));
      const initialQuantity = Number(appointment.quantity);
      dispatch(setQuantity(Number.isFinite(initialQuantity) && initialQuantity > 0 ? initialQuantity : 1));
    }

    // Fetch staff so the selected staff label resolves for all roles.
    dispatch(fetchStaffForReschedule());

    return () => {
      dispatch(resetRescheduleState());
    };
  }, [dispatch, appointment, isStaffUser, isWalkInCustomer, serviceDuration, user?.staffId]);

  // Handle staff selection from SelectStaffScreen
  useEffect(() => {
    if (isStaffUser) return;
    if (route.params?.selectedStaff) {
      dispatch(setSelectedStaff(route.params.selectedStaff.id || route.params.selectedStaff.Id));
    }
  }, [isStaffUser, route.params?.selectedStaff, dispatch]);

  useEffect(() => {
    // Fetch available times when staff and date are selected
    if (selectedStaff && selectedDate && appointment?.serviceId) {
      dispatch(setCustomEndTime(null));
      setShowTimePicker(false);
      setShowEndTimePicker(false);
      dispatch(fetchAvailableTimesForReschedule({
        serviceId: appointment.serviceId,
        staffId: selectedStaff,
        date: selectedDate,
      }));
    }
  }, [dispatch, selectedStaff, selectedDate, appointment?.serviceId]);

  useEffect(() => {
    // Calculate end time when start time changes, and clear any custom duration
    if (selectedTime && selectedDate) {
      const time = parseTime12Hour(selectedTime);
      const startDate = parseLocalDateString(selectedDate) || new Date();
      startDate.setHours(time.getHours(), time.getMinutes(), 0, 0);
      const endDate = new Date(startDate.getTime() + serviceDuration * 60000);
      const calculatedEndTime = formatTime12Hour(endDate);
      dispatch(setEndTime(calculatedEndTime));
      dispatch(setCustomEndTime(null));
    }
  }, [dispatch, selectedTime, selectedDate, serviceDuration]);

  useEffect(() => {
    if (rescheduleSuccess) {
      posthog?.capture('appointment_rescheduled', { order_id: orderId });
      Alert.alert(
        'Success',
        'Appointment rescheduled successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              // Reset navigation stack and go to Home
              navigation.reset({
                index: 0,
                routes: [
                  {
                    name: 'Home',
                    params: {
                      screen: 'HomeMain',
                      params: { date: selectedDate },
                    },
                  },
                ],
              });
            },
          },
        ]
      );
    }
  }, [rescheduleSuccess, navigation, selectedDate]);

  useEffect(() => {
    // Handle errors
    if (error) {
      Alert.alert('Error', error);
      dispatch(clearError());
    }
  }, [error, dispatch]);

  const handleDateChange = (event, date) => {
    if (date) {
      setTempDate(date);
    }
  };

  const handleDateConfirm = () => {
    const dateString = toPickerDateString(tempDate);
    dispatch(setSelectedDate(dateString));
    setShowDatePicker(false);
  };

  const formatTime12Hour = (date) => {
    if (!date) return '';
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    const hoursStr = String(hours).padStart(2, '0');
    const minutesStr = String(minutes).padStart(2, '0');
    return `${hoursStr}:${minutesStr} ${ampm}`;
  };

  const parseTime12Hour = (str) => {
    if (!str) return new Date();
    const [time, period] = str.split(' ');
    const [h, m] = time.split(':').map(Number);
    let hrs = h % 12;
    if (period === 'PM') hrs += 12;
    return new Date(`1970-01-01T${String(hrs).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
  };

  const normalizedAvailableSlots = useMemo(() => {
    if (!Array.isArray(availableTimes)) return [];
    return availableTimes
      .map((slot, index) => {
        const startTime = parseApiDateTime(slot?.startTime ?? slot?.StartTime);
        const endTime = parseApiDateTime(slot?.endTime ?? slot?.EndTime);
        if (!startTime) return null;
        return {
          id: `${startTime.toISOString()}-${index}`,
          startTime,
          endTime,
          displayTime: formatTime12Hour(startTime),
          isBlocked: toBool(slot?.isBlocked ?? slot?.IsBlocked),
          isAvailableButBlock: toBool(slot?.isAvailableButBlock ?? slot?.IsAvailableButBlock),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.startTime - b.startTime);
  }, [availableTimes]);

  const normalizedAvailableEndSlots = useMemo(() => {
    if (!Array.isArray(availableEndTimes)) return [];
    return availableEndTimes
      .map((slot, index) => {
        const slotEndTime = parseApiDateTime(slot?.endTime ?? slot?.EndTime);
        if (!slotEndTime) return null;
        return {
          id: `end-${slotEndTime.toISOString()}-${index}`,
          endTime: slotEndTime,
          displayTime: formatTime12Hour(slotEndTime),
          isBlocked: toBool(slot?.isBlocked ?? slot?.IsBlocked),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.endTime - b.endTime);
  }, [availableEndTimes]);

  const getSlotState = (slot) => {
    const isPast = slot.startTime < new Date();
    const isBlocked = slot.isBlocked === true;
    const isBlockedButBookable = slot.isAvailableButBlock === true;
    const isBookable = isAdminUser || (!isPast && (!isBlocked || isBlockedButBookable));
    return { isPast, isBlocked, isBlockedButBookable, isBookable };
  };

  const openSlotPicker = () => {
    if (!selectedStaff || !selectedDate) {
      Alert.alert('Missing Fields', 'Please select Staff and Date first');
      return;
    }
    if (normalizedAvailableSlots.length === 0) {
      Alert.alert('No Slots', 'No available slots found for the selected date');
      return;
    }
    setShowTimePicker(true);
  };

  const closeSlotPicker = () => {
    setShowTimePicker(false);
  };

  const openEndTimePicker = () => {
    if (!selectedStaff || !selectedDate || !selectedTime) {
      Alert.alert('Missing Fields', 'Please select Staff, Date and Time first');
      return;
    }
    const pad = (n) => String(n).padStart(2, '0');
    const time = parseTime12Hour(selectedTime);
    const startDate = parseLocalDateString(selectedDate) || new Date();
    startDate.setHours(time.getHours(), time.getMinutes(), 0, 0);
    const startDateISO = `${selectedDate}T${pad(startDate.getHours())}:${pad(startDate.getMinutes())}:00`;
    dispatch(fetchAvailableEndTimesForReschedule({
      appointmentId: appointment.id,
      staffId: selectedStaff,
      serviceId: appointment.serviceId,
      date: startDateISO,
    }));
    setShowEndTimePicker(true);
  };

  const selectEndSlot = (slot) => {
    dispatch(setCustomEndTime(slot.displayTime));
    setShowEndTimePicker(false);
  };

  useEffect(() => {
    if (!showTimePicker || normalizedAvailableSlots.length === 0) return;
    const scroll = () => {
      if (!slotScrollRef.current) return;
      const now = new Date();
      const dateStr = selectedDate;
      const baseDate = dateStr ? (parseLocalDateString(dateStr) || now) : now;
      const targetTime = new Date(baseDate);
      targetTime.setHours(now.getHours(), now.getMinutes(), 0, 0);
      let bestIndex = 0;
      let bestDiff = Infinity;
      normalizedAvailableSlots.forEach((slot, i) => {
        const diff = Math.abs(slot.startTime.getTime() - targetTime.getTime());
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIndex = i;
        }
      });
      const y = Math.max(0, bestIndex * SLOT_ROW_HEIGHT);
      slotScrollRef.current.scrollTo({ y, animated: true });
    };
    const t = setTimeout(scroll, 100);
    return () => clearTimeout(t);
  }, [showTimePicker, normalizedAvailableSlots, selectedDate]);

  const selectSlot = (slot) => {
    dispatch(setSelectedTime(slot.displayTime));
    setShowTimePicker(false);
  };

  useEffect(() => {
    if (!showEndTimePicker || normalizedAvailableEndSlots.length === 0) return;
    const t = setTimeout(() => {
      if (!endSlotScrollRef.current) return;
      const target = customEndTime || endTime;
      const idx = target
        ? normalizedAvailableEndSlots.findIndex((s) => s.displayTime === target)
        : -1;
      const scrollIdx = idx >= 0 ? idx : 0;
      endSlotScrollRef.current.scrollTo({ y: scrollIdx * SLOT_ROW_HEIGHT, animated: true });
    }, 100);
    return () => clearTimeout(t);
  }, [showEndTimePicker, normalizedAvailableEndSlots, customEndTime, endTime]);

  const selectedSlot = normalizedAvailableSlots.find((slot) => slot.displayTime === selectedTime);
  const selectedSlotState = selectedSlot ? getSlotState(selectedSlot) : null;

  const handleSave = () => {
    // Validation
    if (!selectedStaff) {
      Alert.alert('Error', 'Please select a staff member');
      return;
    }
    if (!selectedDate) {
      Alert.alert('Error', 'Please select a date');
      return;
    }
    if (!selectedTime) {
      Alert.alert('Error', 'Please select a time slot');
      return;
    }
    if (!selectedSlotState?.isBookable) {
      Alert.alert('Error', 'Please select an open slot');
      return;
    }

    // Convert 12-hour time to 24-hour format for API
    const pad = (n) => String(n).padStart(2, '0');
    const time = parseTime12Hour(selectedTime);
    const startDate = parseLocalDateString(selectedDate) || new Date();
    startDate.setHours(time.getHours(), time.getMinutes(), 0, 0);
    const startTimeISO = `${selectedDate}T${pad(startDate.getHours())}:${pad(startDate.getMinutes())}:00`;

    const activeEndTimeStr = customEndTime || endTime;
    const endTime24 = parseTime12Hour(activeEndTimeStr);
    const endDate = parseLocalDateString(selectedDate) || new Date();
    endDate.setHours(endTime24.getHours(), endTime24.getMinutes(), 0, 0);
    const endTimeISO = `${selectedDate}T${pad(endDate.getHours())}:${pad(endDate.getMinutes())}:00`;

    const rescheduleData = {
      staffId: selectedStaff,
      appointmentStartTime: startTimeISO,
      appointmentEndTime: endTimeISO,
      isGroup: !!customEndTime,
      quantity: quantity,
      mail: emailNotification,
      sms: false,
    };

    dispatch(performReschedule({
      appointmentId: appointment.id,
      rescheduleData,
    }));
  };

  const formatDisplayTime = (t) => (t ? t : '');

  // Row component like CreateAppointmentScreen
  const Row = ({ label, value, onPress, icon, disabled = false }) => (
    <TouchableOpacity style={[styles.row, disabled && styles.rowDisabled]} onPress={onPress} disabled={disabled} testID="rescheduleappointmentscreen-touchableopacity-1-btn">
      <View style={styles.rowLeft}>
        {icon}
        <Text style={[styles.rowLabel, !value && styles.placeholder]}>{value || label}</Text>
      </View>
    </TouchableOpacity>
  );

  const selectedStaffObj =
    staff.find((s) => String(resolveEntityId(s)) === String(selectedStaff)) ||
    route.params?.selectedStaff ||
    appointment?.staff ||
    appointment?.Staff;
  const isFormValid = selectedStaff && selectedDate && selectedTime && !!selectedSlotState?.isBookable;

  return (
    <View style={[styles.container, { backgroundColor: serviceColor }]}>
      <View style={styles.form}>
        <Row
          label="Service"
          value={serviceName}
          onPress={() => {}}
          icon={<View style={styles.circle} />}
        />
        {serviceCapacity > 1 && (
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="people" size={16} color="#fff" style={{ opacity: 0.9 }} />
              <Text style={styles.rowLabel}>{quantityLabel}</Text>
            </View>
            <View style={styles.quantityRow}>
              <TouchableOpacity
                onPress={() => dispatch(setQuantity(Math.max(1, Number(quantity || 1) - 1)))}
                style={styles.qtyButton}
               testID="rescheduleappointmentscreen-touchableopacity-2-btn">
                <Ionicons name="remove" size={20} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{Number(quantity || 1)}</Text>
              <TouchableOpacity
                onPress={() =>
                  dispatch(setQuantity(Math.min(serviceCapacity, Number(quantity || 1) + 1)))
                }
                style={styles.qtyButton}
               testID="rescheduleappointmentscreen-touchableopacity-3-btn">
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        )}
        <Row
          label="Select Staff"
          value={selectedStaffObj?.name || selectedStaffObj?.Name}
          onPress={() => {
            if (isStaffUser) return;
            navigation.navigate('SelectStaff', {
              fromScreen: 'RescheduleAppointment',
              currentAppointment: appointment,
              orderId: orderId,
            });
          }}
          disabled={isStaffUser}
          icon={<Ionicons name="person" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        <Row
          label="Date"
          value={formatDisplayDate(selectedDate, businessDateFormat)}
          onPress={() => {
            setTempDate(selectedDate ? (parseLocalDateString(selectedDate) || new Date()) : new Date());
            setShowDatePicker(true);
          }}
          icon={<Ionicons name="calendar" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        <Row
          label="Time"
          value={formatDisplayTime(selectedTime)}
          onPress={openSlotPicker}
          icon={<Ionicons name="alarm" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        {selectedTime ? (
          <View style={styles.row}>
            {customEndTime ? (
              <>
                <View style={styles.durationPill}>
                  <Ionicons name="time-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                  <Text style={styles.durationPillText}>{customEndTime}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => dispatch(setCustomEndTime(null))}
                  style={styles.durationPillClose}
                 testID="rescheduleappointmentscreen-touchableopacity-4-btn">
                  <Ionicons name="close-circle" size={20} color="#fff" />
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity style={styles.rowLeft} onPress={openEndTimePicker} testID="rescheduleappointmentscreen-touchableopacity-5-btn">
                <Text style={styles.rowLabel}>Edit booking duration</Text>
                <Ionicons name="pencil" size={14} color="#fff" style={{ opacity: 0.9, marginLeft: 6 }} />
              </TouchableOpacity>
            )}
          </View>
        ) : null}
        {!isWalkInCustomer && (
          <View style={styles.notificationSection}>
            <View style={styles.notificationRow}>
              <Text style={styles.notificationLabel}>Email Notification</Text>
              <Switch
                value={emailNotification}
                onValueChange={(value) => dispatch(setEmailNotification(value))}
                trackColor={{ false: 'rgba(255,255,255,0.3)', true: 'rgba(255,255,255,0.6)' }}
                thumbColor="#fff"
              />
            </View>
          </View>
        )}
      </View>

      <View style={[styles.footerBar, { backgroundColor: serviceColor }]}>
        <TouchableOpacity
          style={[styles.cancelButton]}
          onPress={() => navigation.goBack()}
          disabled={isLoading}
         testID="rescheduleappointmentscreen-touchableopacity-6-btn">
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.saveButton,
            (!isFormValid || isLoading) && { opacity: 0.6 },
          ]}
          onPress={handleSave}
          disabled={!isFormValid || isLoading}
         testID="rescheduleappointmentscreen-touchableopacity-7-btn">
          {isLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>SAVE</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Date Picker Modal */}
      <Modal transparent visible={showDatePicker} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDatePicker(false)} testID="rescheduleappointmentscreen-touchableopacity-8-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Date</Text>
              <TouchableOpacity onPress={handleDateConfirm} testID="rescheduleappointmentscreen-touchableopacity-9-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                themeVariant="light"
                onChange={handleDateChange}
                style={styles.picker}
                textColor="#000"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Time Picker Modal */}
      <Modal transparent visible={showTimePicker} animationType="slide" onRequestClose={closeSlotPicker}>
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={closeSlotPicker} testID="rescheduleappointmentscreen-touchableopacity-10-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Time</Text>
              <TouchableOpacity onPress={closeSlotPicker} testID="rescheduleappointmentscreen-touchableopacity-11-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.slotListContainer}>
              {normalizedAvailableSlots.length === 0 ? (
                <Text style={styles.slotEmptyText}>No slots available for this date</Text>
              ) : (
                <ScrollView ref={slotScrollRef} showsVerticalScrollIndicator={false}>
                  {normalizedAvailableSlots.map((slot) => {
                    const slotState = getSlotState(slot);
                    const isSelected = selectedTime === slot.displayTime;
                    return (
                      <TouchableOpacity
                        key={slot.id}
                        style={[
                          styles.slotRow,
                          isSelected && styles.slotRowSelected,
                        ]}
                        onPress={() => selectSlot(slot)}
                       testID={`rescheduleappointmentscreen-touchableopacity-12-btn-${String(slot?.id ?? slot?.Id ?? slot?.key ?? slot?.orderId ?? slot?.OrderId ?? slot?.name ?? slot?.label ?? slot?.value ?? 'item')}`}>
                        <Text
                          style={[
                            styles.slotTimeText,
                            (slotState.isPast || (slotState.isBlocked && !slotState.isBlockedButBookable)) &&
                              styles.slotTimeTextBlocked,
                          ]}
                        >
                          {slot.displayTime}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </View>
      </Modal>
      {/* End Time Picker Modal */}
      <Modal transparent visible={showEndTimePicker} animationType="slide" onRequestClose={() => setShowEndTimePicker(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowEndTimePicker(false)} testID="rescheduleappointmentscreen-touchableopacity-13-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select End Time</Text>
              <TouchableOpacity onPress={() => setShowEndTimePicker(false)} testID="rescheduleappointmentscreen-touchableopacity-14-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.slotListContainer}>
              {isLoadingEndTimes ? (
                <ActivityIndicator size="small" color="#03A9F4" style={{ paddingVertical: 24 }} />
              ) : normalizedAvailableEndSlots.length === 0 ? (
                <Text style={styles.slotEmptyText}>No end times available</Text>
              ) : (
                <ScrollView ref={endSlotScrollRef} showsVerticalScrollIndicator={false}>
                  {normalizedAvailableEndSlots.map((slot) => {
                    const isPast = slot.endTime < new Date();
                    const isUnavailable = slot.isBlocked || isPast;
                    const isSelected = (customEndTime || endTime) === slot.displayTime;
                    return (
                      <TouchableOpacity
                        key={slot.id}
                        style={[styles.slotRow, isSelected && styles.slotRowSelected]}
                        onPress={() => selectEndSlot(slot)}
                       testID={`rescheduleappointmentscreen-touchableopacity-15-btn-${String(slot?.id ?? slot?.Id ?? slot?.key ?? slot?.orderId ?? slot?.OrderId ?? slot?.name ?? slot?.label ?? slot?.value ?? 'item')}`}>
                        <Text style={[styles.slotTimeText, isUnavailable && styles.slotTimeTextBlocked]}>
                          {slot.displayTime}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08a7c7',
  },
  form: {
    padding: 16,
  },
  row: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 28,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowDisabled: {
    opacity: 0.6,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center' },
  rowLabel: { color: '#fff', fontSize: 16, marginLeft: 10 },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qtyButton: {
    width: 30,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  qtyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    minWidth: 20,
    textAlign: 'center',
  },
  placeholder: { opacity: 0.5 },
  circle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#fff' },
  notificationSection: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 28,
    padding: 16,
    marginBottom: 10,
  },
  notificationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notificationLabel: {
    fontSize: 16,
    color: '#fff',
  },
  footerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 40,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancelButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fff',
  },
  saveButton: {
    backgroundColor: '#F5A623',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#666' },
  modalButton: { color: '#fff', fontSize: 16 },
  modalTitle: { color: '#fff', fontSize: 16 },
  sheet: { backgroundColor: '#fff', width: '100%' },
  pickerContainer: { alignItems: 'center', backgroundColor: '#fff' },
  picker: { backgroundColor: '#fff' },
  slotListContainer: {
    maxHeight: 360,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  slotEmptyText: {
    color: '#666',
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
  },
  slotRow: {
    paddingVertical: 8,
    marginBottom: 6,
    alignItems: 'center',
  },
  slotRowSelected: {},
  slotTimeText: {
    color: '#111',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  slotTimeTextBlocked: {
    color: '#D32F2F',
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#36ABC8',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  durationPillText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  durationPillClose: {
    marginLeft: 6,
  },
});

export default RescheduleAppointmentScreen;
