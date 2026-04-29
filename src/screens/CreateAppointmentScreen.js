import React, { useEffect, useState, useLayoutEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Alert, ActivityIndicator, Platform, ScrollView } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { fetchServices, fetchStaff, fetchAvailableTimes, bookAppointment } from '../store/createAppointmentSlice';
import { fetchAppointments } from '../store/appointmentSlice';
import { useRoute, useNavigation } from '@react-navigation/native';
import { usePostHog } from 'posthog-react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { getCustomerCustomData, getIntakeFormForService } from '../api/appointyClient';
import { resolveServiceColor } from '../utils/serviceColor';
import {
  formatDisplayDate,
  parseLocalDateString,
  toLocalDateString,
  toPickerDateString,
} from '../utils/dateOnly';

const LEGACY_PRIMARY_TEAL = '#17A2C4';
const SLOT_ROW_HEIGHT = 44;

const CreateAppointmentScreen = () => {
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const { isLoading, availableTimes, staff } = useSelector((state) => state.createAppointment);
  const { currencySymbol, settings } = useSelector((state) => state.business);
  const { token, tenantId, user } = useSelector((state) => state.auth);
  const route = useRoute();
  const navigation = useNavigation();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [discountCode, setDiscountCode] = useState('');
  const [discountDeal, setDiscountDeal] = useState(null);
  const [customFields, setCustomFields] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [intakeForms, setIntakeForms] = useState([]);
  const [preselectedTime, setPreselectedTime] = useState(null);
  const slotScrollRef = useRef(null);
  const { handleSubmit, watch, setValue, register } = useForm({
    defaultValues: {
      service: '',
      serviceObj: null,
      staff: '',
      staffObj: null,
      date: route.params?.date || toLocalDateString(new Date()),
      time: '',
      customer: '',
      customerObj: null,
    },
  });

  const selectedService = watch('service');
  const selectedStaff = watch('staff');
  const selectedDate = watch('date');
  const timeValue = watch('time');
  const selectedServiceObj = watch('serviceObj');
  const selectedStaffObj = watch('staffObj');
  const selectedCustomerObj = watch('customerObj');
  const dateValue = selectedDate;
  const isAdminUser = String(user?.role || '').toLowerCase() !== 'staff';
  const quantityLabel =
    settings?.quantityAlias?.singular ||
    settings?.quantityAlias?.plural ||
    'Quantity';
  const hasQuickViewParams = Boolean(
    route.params?.preselectedTime &&
    route.params?.date &&
    route.params?.selectedService &&
    route.params?.selectedStaff
  );
  const [isQuickViewLockedFlow, setIsQuickViewLockedFlow] = useState(hasQuickViewParams);

  const resolveEntityId = (entity) => entity?.id ?? entity?.Id ?? null;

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

  function formatTime12Hour(date) {
    if (!date) return '';
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
  }

  function parseTime12Hour(str) {
    if (!str) return new Date();
    const [time, period] = str.split(' ');
    const [h, m] = time.split(':').map(Number);
    let hrs = h % 12;
    if (period === 'PM') hrs += 12;
    return new Date(`1970-01-01T${String(hrs).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
  }

  const normalizeTimeLabel = (value) => {
    if (!value) return '';
    const raw = String(value).trim().replace(/\s+/g, ' ');
    const match = raw.match(/^(\d{1,2}:\d{2})\s*([aApP][mM])$/);
    if (!match) return raw;
    return `${match[1]} ${match[2].toUpperCase()}`;
  };

  const toMinutesFromLabel = (value) => {
    const normalized = normalizeTimeLabel(value);
    const match = normalized.match(/^(\d{1,2}):(\d{2})\s([AP]M)$/);
    if (!match) return null;
    const hourPart = Number(match[1]);
    const minutePart = Number(match[2]);
    const period = match[3];
    if (!Number.isFinite(hourPart) || !Number.isFinite(minutePart)) return null;
    if (hourPart < 1 || hourPart > 12 || minutePart < 0 || minutePart > 59) return null;
    let hour24 = hourPart % 12;
    if (period === 'PM') hour24 += 12;
    return hour24 * 60 + minutePart;
  };

  const isSameClockTime = (a, b) => {
    const aMinutes = toMinutesFromLabel(a);
    const bMinutes = toMinutesFromLabel(b);
    if (aMinutes === null || bMinutes === null) {
      return normalizeTimeLabel(a) === normalizeTimeLabel(b);
    }
    return aMinutes === bMinutes;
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

  const getSlotState = (slot) => {
    const isPast = slot.startTime < new Date();
    const isBlocked = slot.isBlocked === true;
    const isBlockedButBookable = slot.isAvailableButBlock === true;
    const isBookable = isAdminUser || (!isPast && (!isBlocked || isBlockedButBookable));
    return { isPast, isBlocked, isBlockedButBookable, isBookable };
  };

  useEffect(() => {
    dispatch(fetchServices());
    dispatch(fetchStaff());
  }, [dispatch]);

  useEffect(() => {
    register('service');
    register('serviceObj');
    register('staff');
    register('staffObj');
    register('date');
    register('time');
    register('customer');
    register('customerObj');
  }, [register]);

  useEffect(() => {
    // Keep Quick View lock sticky for the lifetime of this screen instance.
    // Returning from child screens may replace route params and omit preselectedTime.
    if (hasQuickViewParams) {
      setIsQuickViewLockedFlow(true);
    }
  }, [hasQuickViewParams]);

  useEffect(() => {
    if (route.params?.selectedService) {
      setValue('service', route.params.selectedService.id || route.params.selectedService.Id);
      setValue('serviceObj', route.params.selectedService);
    }
    if (route.params?.selectedStaff) {
      setValue('staff', route.params.selectedStaff.id || route.params.selectedStaff.Id);
      setValue('staffObj', route.params.selectedStaff);
    }
    if (route.params?.selectedCustomer) {
      setValue('customer', route.params.selectedCustomer.id || route.params.selectedCustomer.Id);
      setValue('customerObj', route.params.selectedCustomer);
    }
    if (route.params?.date) {
      setValue('date', route.params.date);
    }
    // Store preselectedTime for later use after slots load
    if (route.params?.preselectedTime) {
      const normalizedPreselectedTime = normalizeTimeLabel(route.params.preselectedTime);
      setPreselectedTime(normalizedPreselectedTime);
      if (isQuickViewLockedFlow) {
        setValue('time', normalizedPreselectedTime);
      }
    }
    // Handle custom fields returned from FillIntakeForms screen
    if (route.params?.customFields) {
      setCustomFields(route.params.customFields);
    }
    if (route.params?.selectedAddOns) {
      setSelectedAddOns(route.params.selectedAddOns);
    }
    if (route.params?.discountCode !== undefined) {
      setDiscountCode(route.params.discountCode);
    }
    if (route.params?.discountDeal !== undefined) {
      setDiscountDeal(route.params.discountDeal);
    } else if (route.params?.discountCode !== undefined) {
      setDiscountDeal(null);
    }
  }, [isQuickViewLockedFlow, route.params, setValue]);

  useEffect(() => {
    if (!Array.isArray(staff) || staff.length === 0) return;

    const hasSelectedStaff =
      selectedStaff !== '' && selectedStaff !== null && selectedStaff !== undefined;

    if (hasSelectedStaff) {
      if (!selectedStaffObj) {
        const matchedSelectedStaff = staff.find(
          (member) => String(resolveEntityId(member)) === String(selectedStaff)
        );
        if (matchedSelectedStaff) {
          setValue('staffObj', matchedSelectedStaff);
        }
      }
      return;
    }

    const loggedInStaffId = user?.staffId;
    if (loggedInStaffId !== null && loggedInStaffId !== undefined && loggedInStaffId !== '') {
      const loggedInStaff = staff.find(
        (member) => String(resolveEntityId(member)) === String(loggedInStaffId)
      );
      if (loggedInStaff) {
        setValue('staff', resolveEntityId(loggedInStaff));
        setValue('staffObj', loggedInStaff);
        return;
      }
    }

    if (staff.length === 1) {
      const onlyStaff = staff[0];
      const onlyStaffId = resolveEntityId(onlyStaff);
      if (onlyStaffId !== null && onlyStaffId !== undefined) {
        setValue('staff', onlyStaffId);
        setValue('staffObj', onlyStaff);
      }
    }
  }, [selectedStaff, selectedStaffObj, setValue, staff, user?.staffId]);

  useEffect(() => {
    if (selectedService && selectedStaff && selectedDate) {
      if (!isQuickViewLockedFlow) {
        setValue('time', '');
      }
      setShowTimePicker(false);
      dispatch(fetchAvailableTimes({ serviceId: selectedService, staffId: selectedStaff, date: selectedDate }));
    }
  }, [dispatch, isQuickViewLockedFlow, selectedService, selectedStaff, selectedDate, setValue]);

  useEffect(() => {
    if (!selectedService || !selectedStaff || !selectedDate) return;

    if (normalizedAvailableSlots.length === 0) {
      if (timeValue && !isQuickViewLockedFlow) {
        setValue('time', '');
      }
      return;
    }

    const hasCurrentSelection = normalizedAvailableSlots.some((slot) =>
      isSameClockTime(slot.displayTime, timeValue)
    );
    if (!hasCurrentSelection && timeValue && !isQuickViewLockedFlow) {
      setValue('time', '');
    }
  }, [
    isQuickViewLockedFlow,
    normalizedAvailableSlots,
    selectedDate,
    selectedService,
    selectedStaff,
    setValue,
    timeValue,
  ]);

  // Separate effect for preselected time to avoid race conditions
  useEffect(() => {
    if (!preselectedTime || normalizedAvailableSlots.length === 0) return;

    // Auto-select preselected time from Quick View and scroll to it
    const matchingSlot = normalizedAvailableSlots.find((slot) =>
      isSameClockTime(slot.displayTime, preselectedTime)
    );
    if (matchingSlot) {
      setValue('time', matchingSlot.displayTime);
      // Scroll to the selected time
      const slotIndex = normalizedAvailableSlots.findIndex((slot) => slot.id === matchingSlot.id);
      if (slotIndex >= 0 && slotScrollRef.current) {
        const y = slotIndex * SLOT_ROW_HEIGHT;
        slotScrollRef.current.scrollTo({ y, animated: true });
      }
      // Clear preselected time after selection
      setPreselectedTime(null);
    }
  }, [normalizedAvailableSlots, preselectedTime, setValue]);

  useEffect(() => {
    if (!selectedService) return;

    setSelectedAddOns((prev) =>
      (prev || []).filter((addon) => {
        const ids = addon.serviceIds || addon.ServiceIds || [];
        return ids.includes(0) || ids.includes(Number(selectedService));
      })
    );
  }, [selectedService]);

  useEffect(() => {
    const fetchIntakeForms = async () => {
      if (!selectedService || !token || !tenantId) {
        setIntakeForms([]);
        return;
      }

      const isIntakeFormEnabled = settings?.bookingOption?.isIntakeFormEnable;
      if (!isIntakeFormEnabled) {
        setIntakeForms([]);
        return;
      }

      try {
        const response = await getIntakeFormForService(selectedService, token, tenantId);
        const forms = response?.items || [];
        setIntakeForms(forms);
      } catch (error) {
        console.error('Error fetching intake forms:', error);
        setIntakeForms([]);
      }
    };

    fetchIntakeForms();
  }, [selectedService, token, tenantId, settings?.bookingOption?.isIntakeFormEnable]);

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

  const buildInitialCustomValues = (previousValues) => {
    if (previousValues && Object.keys(previousValues).length > 0) {
      return previousValues;
    }
    return (customFields || []).reduce((acc, field) => {
      const key = field.option || field.Option;
      if (!key) return acc;
      const value = field.value ?? field.Value ?? '';
      acc[key] = value;
      return acc;
    }, {});
  };

  const openAdditionalInfo = async () => {
    if (!selectedService) return;

    let previousValues = {};
    let allCustomData = [];

    if (selectedCustomerObj && token && tenantId) {
      try {
        const customerId = selectedCustomerObj.id || selectedCustomerObj.Id;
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
      serviceId: selectedService,
      initialValues: buildInitialCustomValues(previousValues),
      allCustomData: allCustomData,
    });
  };

  const getMissingRequiredIntakeForms = () => {
    const requiredForms = intakeForms.filter((form) => form.isRequired);
    if (requiredForms.length === 0) return [];

    const customFieldMap = new Map();
    (customFields || []).forEach((field) => {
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

  const buildTimes = () => {
    if (!dateValue || !timeValue || !selectedServiceObj || !selectedService) return null;
    const [y, m, d] = dateValue.split('-').map(Number);
    const t = parseTime12Hour(timeValue);
    const h = t.getHours();
    const min = t.getMinutes();
    const startDate = new Date(y, m - 1, d, h, min, 0, 0);
    const duration = Number(
      selectedServiceObj?.durationInMinutes ||
      selectedServiceObj?.DurationInMinutes ||
      selectedServiceObj?.duration || 30
    );
    const endDate = new Date(startDate.getTime() + duration * 60000);
    const startTime = `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(min)}:00`;
    const endTime = `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}-${pad(endDate.getDate())}T${pad(endDate.getHours())}:${pad(endDate.getMinutes())}:00`;
    return { startTime, endTime };
  };

  const Row = ({ label, value, onPress, icon, disabled = false }) => (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowDisabled]}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      activeOpacity={disabled ? 1 : 0.2}
     testID="createappointmentscreen-touchableopacity-1-btn">
      <View style={styles.rowLeft}>
        {icon}
        <Text style={[styles.rowLabel, !value && styles.placeholder]}>{value || label}</Text>
      </View>
    </TouchableOpacity>
  );

  const selectedSlot = normalizedAvailableSlots.find((slot) =>
    isSameClockTime(slot.displayTime, timeValue)
  );
  const selectedSlotState = selectedSlot ? getSlotState(selectedSlot) : null;

  const accentColor = resolveServiceColor(selectedServiceObj, LEGACY_PRIMARY_TEAL);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: '',
      headerBackTitleVisible: false,
      headerStyle: { backgroundColor: accentColor },
      headerTitleStyle: { color: '#fff' },
      headerTintColor: '#fff',
      headerShadowVisible: false,
    });
  }, [navigation, accentColor]);

  const formatDisplayTime = (t) => (t ? t : '');

  const handleAndroidDateChange = (event, date) => {
    if (event?.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    if (date) {
      setTempDate(date);
      setValue('date', toPickerDateString(date));
    }
    setShowDatePicker(false);
  };

  const openSlotPicker = () => {
    if (!selectedService || !selectedStaff || !selectedDate) {
      Alert.alert('Missing Fields', 'Please select Service and Staff first');
      return;
    }
    setShowTimePicker(true);
  };

  const closeSlotPicker = () => {
    setShowTimePicker(false);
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
    setValue('time', slot.displayTime);
    setShowTimePicker(false);
  };

  const isBookDisabled =
    !selectedService ||
    !selectedStaff ||
    !dateValue ||
    !timeValue ||
    isLoading ||
    !selectedSlotState?.isBookable;

  const onSubmit = async () => {
    if (!selectedSlotState?.isBookable) {
      Alert.alert('Slot unavailable', 'Please select an open slot');
      return;
    }
    const times = buildTimes();
    if (!times) return;

    const missingRequired = getMissingRequiredIntakeForms();
    if (missingRequired.length > 0) {
      await openAdditionalInfo();
      return;
    }

    const { appointmentAddOns, orderAddOns } = splitAddOns(selectedAddOns);

    // Build the payload - use lowercase field names for compatibility
    const payload = {
      appointments: [
        {
          serviceId: selectedService,
          staffId: selectedStaff,
          startTime: times.startTime,
          endTime: times.endTime,
          quantity: quantity,
          addOn: appointmentAddOns,
        },
      ],
      customerId: (watch('customerObj')?.id || watch('customerObj')?.Id || 1),
      discountCode: discountCode,
      mail: true,
      sms: false,
    };

    if (orderAddOns.length > 0) {
      payload.addOn = orderAddOns;
    }

    // Only add customField if there are intake forms filled
    if (customFields && customFields.length > 0) {
      payload.customField = customFields;
    }

    try {
      await dispatch(bookAppointment(payload)).unwrap();
      posthog?.capture('appointment_booked', {
        service_id: selectedService,
        staff_id: selectedStaff,
        date: dateValue,
        quantity,
        has_add_ons: selectedAddOns.length > 0,
        has_discount: Boolean(discountCode),
      });
      await dispatch(fetchAppointments(dateValue));
      navigation.navigate('Home', { screen: 'HomeMain', params: { date: dateValue } });
    } catch (e) {
      posthog?.capture('appointment_booking_failed');
      const msg = typeof e === 'string' ? e : (e?.message || e?.payload || 'Booking failed');
      Alert.alert('Error', msg);
    }
  };

  const onTimeRowPress = () => {
    if (!selectedService || !selectedStaff || !selectedDate) {
      Alert.alert('Missing Fields', 'Please select Service and Staff first');
      return;
    }
    if (normalizedAvailableSlots.length === 0) {
      Alert.alert('No Slots', 'No available slots found for the selected date');
      setShowTimePicker(false);
      return;
    }
    openSlotPicker();
  };

  const computeDiscountAmount = (serviceAmount) => {
    const deal = discountDeal;
    if (!deal) return 0;
    const type = String(deal.type || deal.Type || '').toUpperCase();
    if (type !== 'DISCOUNT') return 0;

    const discountType = String(deal.discountType || deal.DiscountType || '').toUpperCase();
    const discountValueRaw = deal.discountValue ?? deal.DiscountValue ?? 0;
    const discountValue = Number(discountValueRaw || 0);
    if (!Number.isFinite(discountValue) || discountValue <= 0) return 0;

    if (discountType === 'FIXEDAMOUNT') {
      return Math.max(0, Math.min(Number(serviceAmount || 0), discountValue));
    }
    if (discountType === 'PERCENTAGE') {
      return Math.max(0, (Number(serviceAmount || 0) * discountValue) / 100);
    }
    return 0;
  };

  return (
    <View style={[styles.container, { backgroundColor: accentColor }]}>
      <View style={styles.form}>
        <Row
          label="Select Service"
          value={selectedServiceObj?.title || selectedServiceObj?.Name}
          onPress={() => navigation.navigate('SelectService')}
          icon={<View style={styles.circle} />}
        />
        {selectedServiceObj && (selectedServiceObj.capacity > 1 || selectedServiceObj.Capacity > 1) && (
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="people" size={16} color="#fff" style={{ opacity: 0.9 }} />
              <Text style={styles.rowLabel}>{quantityLabel}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity 
                onPress={() => setQuantity(Math.max(1, quantity - 1))}
                style={styles.qtyButton}
               testID="createappointmentscreen-touchableopacity-2-btn">
                <Ionicons name="remove" size={20} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity 
                onPress={() => setQuantity(Math.min((selectedServiceObj.capacity || selectedServiceObj.Capacity), quantity + 1))}
                style={styles.qtyButton}
               testID="createappointmentscreen-touchableopacity-3-btn">
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        )}
        <Row
          label="Select Staff"
          value={selectedStaffObj?.name || selectedStaffObj?.Name}
          onPress={() => navigation.navigate('SelectStaff')}
          icon={<Ionicons name="person" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        <Row
          label="Date"
          value={formatDisplayDate(dateValue, settings?.localization?.dateFormat)}
          disabled={isQuickViewLockedFlow}
          onPress={() => {
            setTempDate(dateValue ? (parseLocalDateString(dateValue) || new Date()) : new Date());
            setShowDatePicker(true);
          }}
          icon={<Ionicons name="calendar" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        <Row
          label="Time"
          value={formatDisplayTime(timeValue)}
          disabled={isQuickViewLockedFlow}
          onPress={onTimeRowPress}
          icon={<Ionicons name="alarm" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        {settings?.bookingOption?.isRecurringBookingForAdminEnable && (
          <TouchableOpacity
            style={styles.recurringRow}
            onPress={() => {
              if (!selectedService || !selectedStaff || !dateValue || !timeValue) {
                Alert.alert("Missing Fields", "Please select Service, Staff and Time first");
                return;
              }
              navigation.navigate('RecurringBooking', {
                service: selectedServiceObj,
                staff: selectedStaffObj,
                customer: selectedCustomerObj,
                date: dateValue,
                time: timeValue,
                quantity: quantity,
                addOns: selectedAddOns,
                discountCode: discountCode,
                customFields: customFields
              });
            }}
           testID="createappointmentscreen-touchableopacity-4-btn">
            <View style={styles.recurringGuide}>
              <View style={styles.recurringGuideVertical} />
              <View style={styles.recurringGuideHorizontal} />
            </View>
            <Text style={styles.recurringText}>Recurring</Text>
          </TouchableOpacity>
        )}
        <Row
          label="Select or Add Customer Later"
          value={(selectedCustomerObj?.firstName || '') + (selectedCustomerObj?.lastName ? ' ' + selectedCustomerObj.lastName : '') || selectedCustomerObj?.userName || ''}
          onPress={() => navigation.navigate('SelectCustomer', {
            // Preserve all current selections
            previousSelections: {
              selectedService: selectedServiceObj,
              serviceId: selectedService,
              selectedStaff: selectedStaffObj,
              staffId: selectedStaff,
              date: dateValue,
              time: timeValue
            }
          })}
          icon={<Ionicons name="person" size={16} color="#fff" style={{ opacity: 0.9 }} />}
        />
        {timeValue && intakeForms.length > 0 && (
          <Row
            label="Additional Info"
            value={customFields.length > 0 ? 'Completed' : ''}
            onPress={async () => {
              await openAdditionalInfo();
            }}
            icon={<Ionicons name="document-text" size={16} color="#fff" style={{ opacity: 0.9 }} />}
          />
        )}
      </View>
      <View style={[styles.footerBar, { backgroundColor: accentColor }]}>
        <TouchableOpacity 
          onPress={() => {
            if (!selectedService) {
              Alert.alert('Please select a service first');
              return;
            }
            navigation.navigate('SelectAddOns', {
              serviceId: selectedService,
              selectedAddOns: selectedAddOns,
              discountCode: discountCode,
              discountDeal: discountDeal,
              originKey: route.key,
            });
          }}
         testID="createappointmentscreen-touchableopacity-5-btn">
          <Text style={styles.totalText}>
            Order  Total:  {(() => {
              const servicePrice = selectedServiceObj?.price || selectedServiceObj?.Price || 0;
              const serviceAmount = (Number(servicePrice || 0) || 0) * (Number(quantity || 1) || 1);
              const addOnsTotal = selectedAddOns.reduce((sum, addon) => {
                let cost = addon.cost || addon.Cost;
                if (cost === undefined || cost === null) {
                  if (addon.items && addon.items.length > 0) {
                    cost = addon.items[0].cost || addon.items[0].Cost;
                  }
                }
                return sum + (cost || 0);
              }, 0);
              const discountAmt = computeDiscountAmount(serviceAmount);
              const total = Math.max(0, serviceAmount + addOnsTotal - discountAmt);
              return total > 0 ? `${currencySymbol}${total}` : `${currencySymbol}-`;
            })()}  ^
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.bookButton, isBookDisabled && { opacity: 0.6 }]} disabled={isBookDisabled} onPress={handleSubmit(onSubmit)} testID="createappointmentscreen-touchableopacity-6-btn">
          {isLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.bookButtonText}>BOOK</Text>
          )}
        </TouchableOpacity>
      </View>
      {Platform.OS === 'ios' && (
      <Modal transparent visible={showDatePicker} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDatePicker(false)} testID="createappointmentscreen-touchableopacity-7-btn"><Text style={styles.modalButton}>Cancel</Text></TouchableOpacity>
              <Text style={styles.modalTitle}>Select Date</Text>
              <TouchableOpacity onPress={() => { setValue('date', toPickerDateString(tempDate)); setShowDatePicker(false); }} testID="createappointmentscreen-touchableopacity-8-btn"><Text style={styles.modalButton}>Done</Text></TouchableOpacity>
            </View>
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                themeVariant="light"
                onChange={(e, d) => { if (d) setTempDate(d); }}
                style={styles.picker}
                textColor="#000"
              />
            </View>
          </View>
        </View>
      </Modal>
      )}
      <Modal transparent visible={showTimePicker} animationType="slide" onRequestClose={closeSlotPicker}>
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={closeSlotPicker} testID="createappointmentscreen-touchableopacity-9-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Time</Text>
              <TouchableOpacity onPress={closeSlotPicker} testID="createappointmentscreen-touchableopacity-10-btn">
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
                    const isSelected = isSameClockTime(timeValue, slot.displayTime);
                    return (
                      <TouchableOpacity
                        key={slot.id}
                        style={[
                          styles.slotRow,
                          isSelected && styles.slotRowSelected,
                        ]}
                        onPress={() => selectSlot(slot)}
                       testID={`createappointmentscreen-touchableopacity-11-btn-${String(slot?.id ?? slot?.Id ?? slot?.key ?? slot?.orderId ?? slot?.OrderId ?? slot?.name ?? slot?.label ?? slot?.value ?? 'item')}`}>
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
      {Platform.OS === 'android' && showDatePicker && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={handleAndroidDateChange}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LEGACY_PRIMARY_TEAL,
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
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  rowDisabled: {
    opacity: 0.7,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center' },
  rowLabel: { color: '#fff', fontSize: 16, marginLeft: 10 },
  placeholder: { opacity: 0.5 },
  rowValue: { color: '#fff', fontSize: 16, opacity: 0.8 },
  circle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#fff' },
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
  button: {
    backgroundColor: '#bfa556',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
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
  totalText: {
    color: '#fff',
    fontSize: 18,
  },
  bookButton: {
    backgroundColor: '#F5A623',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
  },
  bookButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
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
  recurringRow: {
    height: 40,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  recurringGuide: {
    width: 36,
    height: 24,
    marginLeft: 14,
    marginRight: 6,
    justifyContent: 'flex-end',
  },
  recurringGuideVertical: {
    position: 'absolute',
    left: 0,
    top: 2,
    width: 1,
    height: 19,
    borderLeftWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
    borderStyle: 'dotted',
  },
  recurringGuideHorizontal: {
    width: 20,
    height: 1,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
    borderStyle: 'dotted',
  },
  recurringText: {
    color: '#fff',
    fontSize: 16,
    marginLeft: 2,
  },
});

export default CreateAppointmentScreen;
