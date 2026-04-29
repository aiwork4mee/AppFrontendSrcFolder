import React, { useRef, useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, 
  Modal, ActivityIndicator, Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';
import { getCustomerCustomData, getIntakeFormForService, getRecurringAvailableTimes } from '../api/appointyClient';
import { fetchAppointments } from '../store/appointmentSlice';

// We need to dispatch bookAppointment from createAppointmentSlice actually
import { bookAppointment as bookAction } from '../store/createAppointmentSlice';

const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLYBYDATE'];
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const SHORT_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const RecurringBookingScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector(state => state.auth);
  const { settings } = useSelector(state => state.business);

  // Seed data from previous screen.
  // Important: FillIntakeForms returns via `popTo('RecurringBooking', { customFields })`,
  // which can overwrite route params and make `customer/service/...` disappear.
  // Keep initial params stable and only update custom fields separately.
  const seedParamsRef = useRef(route.params || {});
  const seedParams = seedParamsRef.current || {};
  const {
    service,
    staff,
    customer,
    date,
    time,
    quantity,
    addOns,
    discountCode,
    customFields,
  } = seedParams;

  const [freq, setFreq] = useState('WEEKLY');
  const [interval, setInterval] = useState(1);
  const [selectedDays, setSelectedDays] = useState([]);
  const [untilDate, setUntilDate] = useState(new Date(new Date(date).setDate(new Date(date).getDate() + 21))); // Default 3 weeks
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [availabilityMap, setAvailabilityMap] = useState(null);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [intakeForms, setIntakeForms] = useState([]);
  const [intakeFormsStatus, setIntakeFormsStatus] = useState('idle'); // idle | loading | ready | error
  const [appointmentCustomFields, setAppointmentCustomFields] = useState(customFields || []);

  useEffect(() => {
    // Auto-select the day of the seed date
    if (date) {
      const d = new Date(date);
      const dayIndex = d.getDay(); // 0-6
      setSelectedDays([DAYS[dayIndex]]);
    }
  }, [date]);

  useEffect(() => {
    if (route.params?.customFields) {
      setAppointmentCustomFields(route.params.customFields);
    }
  }, [route.params?.customFields]);

  useEffect(() => {
    const fetchIntakeForms = async () => {
      const serviceId = service?.id || service?.Id;
      if (!serviceId || !token || !tenantId) {
        setIntakeForms([]);
        setIntakeFormsStatus('ready');
        return;
      }

      // If explicitly disabled, skip fetch/gating.
      if (settings?.bookingOption?.isIntakeFormEnable === false) {
        setIntakeForms([]);
        setIntakeFormsStatus('ready');
        return;
      }

      try {
        setIntakeFormsStatus('loading');
        const response = await getIntakeFormForService(serviceId, token, tenantId);
        setIntakeForms(response?.items || []);
        setIntakeFormsStatus('ready');
      } catch (error) {
        console.error('Error fetching intake forms:', error);
        setIntakeForms([]);
        setIntakeFormsStatus('error');
      }
    };

    fetchIntakeForms();
  }, [service?.id, service?.Id, token, tenantId, settings?.bookingOption?.isIntakeFormEnable]);

  const pad = (n) => String(n).padStart(2, '0');
  const normalizeAttachOn = (addon) =>
    String(addon?.attachOn || addon?.AttachOn || 'Appointment').toLowerCase();

  const formatAddOn = (addon) => {
    const items = addon.items || addon.Items || [];
    const firstItem = items[0] || {};
    const cost =
      addon.cost ??
      addon.Cost ??
      firstItem.cost ??
      firstItem.Cost ??
      0;
    const value =
      addon.value ??
      addon.Value ??
      firstItem.title ??
      firstItem.Title ??
      addon.title ??
      addon.Title ??
      '';
    const normalizedCost = Number(cost || 0);
    return {
      title: addon.title || addon.Title || value,
      option: value,
      value,
      cost: normalizedCost,
      attachOn: addon.attachOn || addon.AttachOn,
    };
  };

  const splitAddOns = (addOns) => {
    const appointmentAddOns = [];
    const orderAddOns = [];

    (addOns || []).forEach((addon) => {
      const entry = formatAddOn(addon);
      if (!entry.title) return;

      const attachOn = normalizeAttachOn(addon);
      if (attachOn === 'order') {
        orderAddOns.push(entry);
      } else {
        appointmentAddOns.push(entry);
      }
    });

    return { appointmentAddOns, orderAddOns };
  };

  const buildStartAndUntil = (dateStr, timeStr, untilDateObj) => {
    if (!dateStr || !timeStr || !untilDateObj) return null;

    const [t, p] = timeStr.split(' ');
    let [h, m] = (t || '').split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    if (p === 'PM' && h !== 12) h += 12;
    if (p === 'AM' && h === 12) h = 0;

    const [y, mo, d] = dateStr.split('-').map(Number);
    if (!y || !mo || !d) return null;

    const startTime = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(m)}:00`;

    const uy = untilDateObj.getFullYear();
    const um = untilDateObj.getMonth() + 1;
    const ud = untilDateObj.getDate();
    const until = `${uy}-${pad(um)}-${pad(ud)}T23:59:00`;

    return { startTime, until };
  };

  const buildInitialCustomValues = (previousValues) => {
    if (previousValues && Object.keys(previousValues).length > 0) {
      return previousValues;
    }

    return (appointmentCustomFields || []).reduce((acc, field) => {
      const key = field.option || field.Option;
      if (!key) return acc;
      const value = field.value ?? field.Value ?? '';
      acc[key] = value;
      return acc;
    }, {});
  };

  const getMissingRequiredIntakeForms = () => {
    const requiredForms = intakeForms.filter((form) => form.isRequired);
    if (requiredForms.length === 0) return [];

    const customFieldMap = new Map();
    (appointmentCustomFields || []).forEach((field) => {
      const key = field.option || field.Option;
      if (!key) return;
      const value = field.value ?? field.Value;
      customFieldMap.set(key, value);
    });

    return requiredForms.filter((form) => {
      const value = customFieldMap.get(form.name);
      if (value === undefined || value === null) return true;
      if (typeof value === 'string') return value.trim() === '';
      return false;
    });
  };

  const openAdditionalInfo = async () => {
    const serviceId = service?.id || service?.Id;
    if (!serviceId) return;

    let previousValues = {};
    let allCustomData = [];

    if (customer && token && tenantId) {
      try {
        const customerId = customer.id || customer.Id;
        const customerData = await getCustomerCustomData(customerId, token, tenantId);

        if (customerData && customerData.length > 0) {
          allCustomData = customerData;
          const primaryData = customerData.find((d) => d.customField?.some((f) => f.isPrimary));
          const dataToUse = primaryData || customerData[0];

          if (dataToUse?.customField) {
            dataToUse.customField.forEach((field) => {
              previousValues[field.option] = field.value;
            });
          }
        }
      } catch (error) {
        console.error('Error fetching customer data:', error);
      }
    }

    navigation.navigate('FillIntakeForms', {
      serviceId,
      initialValues: buildInitialCustomValues(previousValues),
      allCustomData,
      returnToScreen: 'RecurringBooking',
    });
  };

  const handleCheckAvailability = async () => {
    if (!service || !staff || !date || !time) {
      Alert.alert("Error", "Missing appointment details");
      return;
    }

    setLoading(true);
    setAvailabilityMap(null);
    setSelectedSlots([]);

    const times = buildStartAndUntil(date, time, untilDate);
    if (!times) {
      Alert.alert("Error", "Invalid date or time format");
      setLoading(false);
      return;
    }

    const model = {
      StaffId: [staff.id || staff.Id],
      Service: [service.id || service.Id],
      Startdate: [times.startTime],
      Type: "RecurringSlot",
      returnType: "Admin",
      RecurringRule: {
        Count: 1,
        Freq: freq,
        RepeatEvery: interval,
        Byday: freq === 'WEEKLY' ? selectedDays : [],
        Until: times.until
      }
    };

    try {
      const res = await getRecurringAvailableTimes(model, token, tenantId);
      setAvailabilityMap(res);
      
      // Auto-select available slots
      const newSelected = [];
      Object.entries(res).forEach(([dateKey, slots]) => {
          const avail = slots.find(s => s.isAvailable || s.isAvailableButBlock); 
          if (avail) {
              newSelected.push({ date: dateKey, ...avail });
          }
      });
      setSelectedSlots(newSelected);
      
      if (newSelected.length === 0) {
          Alert.alert("Notice", "No available slots found for these settings.");
      }

    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to check availability");
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async () => {
    if (selectedSlots.length === 0) {
        Alert.alert("No Slots", "Please select at least one slot to book.");
        return;
    }

    // Prevent bypassing required intake checks due to async fetch not completed yet.
    // If intake form is enabled (or not-yet-loaded), block confirm until we can evaluate required fields.
    if (settings?.bookingOption?.isIntakeFormEnable !== false) {
      if (intakeFormsStatus === 'idle' || intakeFormsStatus === 'loading') {
        Alert.alert('Please wait', 'Loading intake form details...');
        return;
      }
      if (intakeFormsStatus === 'error') {
        Alert.alert('Error', 'Unable to load intake form. Please try again.');
        return;
      }
    }

    const missingRequired = getMissingRequiredIntakeForms();
    if (missingRequired.length > 0) {
      await openAdditionalInfo();
      return;
    }

    const { appointmentAddOns, orderAddOns } = splitAddOns(addOns);
    
    const appointments = selectedSlots.map(slot => {
        const start = new Date(slot.startTime);
        const end = new Date(start);
        const duration = service.durationInMinutes || service.DurationInMinutes || service.duration || 30;
        end.setMinutes(end.getMinutes() + duration);
        
        // Format end time properly (avoid timezone conversion)
        const pad = (n) => String(n).padStart(2, '0');
        const endTimeFormatted = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T${pad(end.getHours())}:${pad(end.getMinutes())}:00`;
        
        return {
            serviceId: service.id || service.Id,
            staffId: staff.id || staff.Id,
            startTime: slot.startTime,
            endTime: endTimeFormatted,
            quantity: quantity || 1,
            addOn: appointmentAddOns
        };
    });

    const payload = {
        appointments,
        customerId: customer?.id || customer?.Id || 1,
        discountCode: discountCode || "",
        mail: true,
        sms: false
    };

    if (appointmentCustomFields && appointmentCustomFields.length > 0) {
        payload.customField = appointmentCustomFields;
    }
    if (orderAddOns.length > 0) {
        payload.addOn = orderAddOns;
    }

	    setLoading(true);
	    try {
	        await dispatch(bookAction(payload)).unwrap();
	
	        await dispatch(fetchAppointments(date));

        navigation.navigate('Home', { screen: 'HomeMain', params: { date } });
        Alert.alert("Success", `${selectedSlots.length} recurring appointments booked!`);
    } catch (e) {
        const errorMsg = typeof e === 'string' ? e : (e?.message || e?.payload || 'Booking failed');
        Alert.alert("Booking Failed", errorMsg);
    } finally {
        setLoading(false);
    }
  };

  const toggleSlot = (slot) => {
    const exists = selectedSlots.find(s => s.startTime === slot.startTime);
    if (exists) {
        setSelectedSlots(selectedSlots.filter(s => s.startTime !== slot.startTime));
    } else {
        setSelectedSlots([...selectedSlots, slot]);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.header}>Recurring Settings</Text>
        
        {/* Frequency */}
        <View style={styles.row}>
            <Text style={styles.label}>Frequency</Text>
            <View style={styles.pillContainer}>
                {FREQUENCIES.map(f => (
                    <TouchableOpacity 
                        key={f} 
                        style={[styles.pill, freq === f && styles.pillActive]}
                        onPress={() => setFreq(f)}
                     testID={`recurringbookingscreen-touchableopacity-1-btn-${String(f?.id ?? f?.Id ?? f?.key ?? f?.orderId ?? f?.OrderId ?? f?.name ?? f?.label ?? f?.value ?? 'item')}`}>
                        <Text style={[styles.pillText, freq === f && styles.pillTextActive]}>{f === 'MONTHLYBYDATE' ? 'MONTHLY' : f}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>

        {/* Interval */}
        <View style={styles.row}>
            <Text style={styles.label}>Repeat Every</Text>
            <View style={styles.counter}>
                <TouchableOpacity onPress={() => setInterval(Math.max(1, interval - 1))} testID="recurringbookingscreen-touchableopacity-2-btn"><Ionicons name="remove-circle" size={28} color="#666" /></TouchableOpacity>
                <Text style={styles.counterText}>{interval} {freq.toLowerCase()}(s)</Text>
                <TouchableOpacity onPress={() => setInterval(interval + 1)} testID="recurringbookingscreen-touchableopacity-3-btn"><Ionicons name="add-circle" size={28} color="#666" /></TouchableOpacity>
            </View>
        </View>

        {/* Days (Weekly) */}
        {freq === 'WEEKLY' && (
            <View style={styles.daysContainer}>
                {DAYS.map((d, i) => {
                    const isSelected = selectedDays.includes(d);
                    return (
                        <TouchableOpacity 
                            key={d} 
                            style={[styles.dayCircle, isSelected && styles.dayCircleActive]}
                            onPress={() => {
                                if (isSelected) setSelectedDays(selectedDays.filter(day => day !== d));
                                else setSelectedDays([...selectedDays, d]);
                            }}
                         testID={`recurringbookingscreen-touchableopacity-4-btn-${String(d?.id ?? d?.Id ?? d?.key ?? d?.orderId ?? d?.OrderId ?? d?.name ?? d?.label ?? d?.value ?? i ?? 'item')}`}>
                            <Text style={[styles.dayText, isSelected && styles.dayTextActive]}>{SHORT_DAYS[i]}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        )}

        {/* Until */}
        <TouchableOpacity style={styles.row} onPress={() => setShowDatePicker(true)} testID="recurringbookingscreen-touchableopacity-5-btn">
            <Text style={styles.label}>Ends On</Text>
            <Text style={styles.value}>{untilDate.toDateString()}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.checkButton} onPress={handleCheckAvailability} disabled={loading} testID="recurringbookingscreen-touchableopacity-6-btn">
             {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.checkButtonText}>Check Availability</Text>}
        </TouchableOpacity>

        {/* Results */}
        {availabilityMap && (
            <View style={styles.results}>
                <Text style={styles.subHeader}>Available Slots</Text>
                {Object.entries(availabilityMap).map(([dateKey, slots]) => {
                    const slot = slots.find(s => s.isAvailable || s.isAvailableButBlock) || slots[0];
                    if (!slot) return null;
                    
                    const isAvailable = slot.isAvailable;
                    const isBlockedButBookable = !isAvailable && slot.isAvailableButBlock;
                    const isBookable = isAvailable || isBlockedButBookable;
                    
                    const isSelected = selectedSlots.some(s => s.startTime === slot.startTime);
                    const d = new Date(slot.startTime);

                    return (
                        <TouchableOpacity 
                            key={slot.startTime} 
                            style={[
                                styles.slotRow, 
                                isBlockedButBookable && styles.slotWarning,
                                !isBookable && styles.slotBlocked
                            ]}
                            onPress={() => isBookable && toggleSlot(slot)}
                            disabled={!isBookable}
                            testID={`recurringbookingscreen-touchableopacity-7-btn-${String(slot?.startTime || slot?.id || slot?.key || d?.toISOString?.() || 'item')}`}>
                            <View>
                                <Text style={styles.slotDate}>{d.toDateString()}</Text>
                                <Text style={styles.slotTime}>{d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text>
                            </View>
                            {isBookable ? (
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    {isBlockedButBookable && <Text style={styles.warningText}>Blocked but bookable</Text>}
                                    <Ionicons name={isSelected ? "checkbox" : "square-outline"} size={24} color={isSelected ? "#0099BC" : "#ccc"} />
                                </View>
                            ) : (
                                <Text style={styles.blockedText}>Not Available</Text>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>
        )}

      </ScrollView>

      {selectedSlots.length > 0 && (
          <View style={styles.footer}>
              <Text style={styles.totalText}>{selectedSlots.length} Appointments</Text>
              <TouchableOpacity style={[styles.bookButton, loading && { opacity: 0.6 }]} onPress={handleBook} disabled={loading} testID="recurringbookingscreen-touchableopacity-8-btn">
                  {loading ? (
                      <ActivityIndicator color="#fff" />
                  ) : (
                      <Text style={styles.bookButtonText}>Confirm Booking</Text>
                  )}
              </TouchableOpacity>
          </View>
      )}

      <Modal visible={showDatePicker} transparent animationType="slide">
           <View style={styles.modalContainer}>
               <View style={styles.modalContent}>
                   <TouchableOpacity style={styles.modalDone} onPress={() => setShowDatePicker(false)} testID="recurringbookingscreen-touchableopacity-9-btn"><Text style={styles.doneText}>Done</Text></TouchableOpacity>
                   <DateTimePicker 
                       value={untilDate} 
                       mode="date" 
                       display="spinner" 
                       onChange={(e, d) => { if(d) setUntilDate(d); }} 
                   />
               </View>
           </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  scroll: { padding: 16, paddingBottom: 100 },
  header: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, color: '#333' },
  subHeader: { fontSize: 16, fontWeight: '600', marginTop: 20, marginBottom: 10, color: '#666' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 15, borderRadius: 10, marginBottom: 10 },
  label: { fontSize: 16, color: '#333' },
  value: { fontSize: 16, color: '#0099BC', fontWeight: 'bold' },
  pillContainer: { flexDirection: 'row', backgroundColor: '#eee', borderRadius: 8, padding: 2 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  pillActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 2 },
  pillText: { fontSize: 12, color: '#666' },
  pillTextActive: { color: '#0099BC', fontWeight: 'bold' },
  counter: { flexDirection: 'row', alignItems: 'center' },
  counterText: { marginHorizontal: 10, fontSize: 16, width: 100, textAlign: 'center' },
  daysContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  dayCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#ddd', alignItems: 'center', justifyContent: 'center' },
  dayCircleActive: { backgroundColor: '#0099BC' },
  dayText: { color: '#666', fontWeight: 'bold' },
  dayTextActive: { color: '#fff' },
  checkButton: { backgroundColor: '#0099BC', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  checkButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  results: { marginTop: 10 },
  slotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 15, borderRadius: 10, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#0099BC' },
  slotWarning: { borderLeftColor: '#F5A623' },
  slotBlocked: { backgroundColor: '#FFCCC6', opacity: 0.8, borderLeftColor: '#FFCCC6' },
  slotDate: { fontSize: 16, fontWeight: '600' },
  slotTime: { fontSize: 14, color: '#666' },
  blockedText: { color: 'red', fontSize: 12, fontWeight: 'bold' },
  warningText: { color: '#F5A623', fontSize: 12, fontWeight: 'bold', marginRight: 8 },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', padding: 20, borderTopWidth: 1, borderColor: '#eee', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalText: { fontSize: 16, fontWeight: 'bold' },
  bookButton: { backgroundColor: '#F5A623', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 },
  bookButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  modalContent: { backgroundColor: '#fff', padding: 20 },
  modalDone: { alignItems: 'flex-end', padding: 10 },
  doneText: { color: '#0099BC', fontSize: 18, fontWeight: 'bold' }
});

export default RecurringBookingScreen;
