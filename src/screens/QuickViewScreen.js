import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchServices, fetchStaff } from '../store/createAppointmentSlice';
import {
  getWorkSchedulesByDateRange,
  getAllBlockTimesForStaff,
  getBookedSlots,
} from '../api/appointyClient';
import { computeQuickViewWeek } from '../utils/quickViewSlots';

const WEEK_DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FILTER_CATEGORIES = [
  { key: 'service', title: 'Service' },
  { key: 'staff', title: 'Staff' },
];
const QUICK_VIEW_DEBUG = __DEV__;

const toYmd = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const toDisplay = (date) =>
  date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

const startOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const parseRouteDate = (dateLike) => {
  if (!dateLike) return new Date();
  if (typeof dateLike === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateLike)) {
    const [y, m, d] = dateLike.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0);
  }
  const parsed = new Date(dateLike);
  if (Number.isNaN(parsed.getTime())) return new Date();
  return parsed;
};

const formatTime12 = (dateTimeString) => {
  if (!dateTimeString) return '';
  const raw = String(dateTimeString);
  const timePart = raw.includes('T') ? raw.split('T')[1] : raw.split(' ')[1];
  if (!timePart) return raw;
  const [h = '0', m = '00'] = timePart.split(':');
  let hour = Number(h);
  if (Number.isNaN(hour)) return raw;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${String(hour).padStart(2, '0')}:${m.padStart(2, '0')} ${ampm}`;
};

const parseApiDateLike = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const fromNum = new Date(value);
    return Number.isNaN(fromNum.getTime()) ? null : fromNum;
  }
  const str = String(value).trim();
  if (!str) return null;

  // .NET style date format: /Date(1708387200000+0000)/
  const dotNetMatch = str.match(/\/Date\((\d+)(?:[+-]\d+)?\)\//);
  if (dotNetMatch) {
    const ms = Number(dotNetMatch[1]);
    if (!Number.isNaN(ms)) {
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  const primary = new Date(str);
  if (!Number.isNaN(primary.getTime())) return primary;

  const normalized = new Date(str.replace(' ', 'T'));
  if (!Number.isNaN(normalized.getTime())) return normalized;

  return null;
};

const MONTH_NAME_TO_INDEX = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

const normalizeDateKey = (key) => {
  if (!key) return null;
  const str = String(key).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Keep date component stable across timezones for ISO-like keys.
  const isoLikeMatch = str.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/);
  if (isoLikeMatch) return isoLikeMatch[1];

  // Legacy API key example: "friday, 20 February 2026"
  const longDateMatch = str.match(/^(?:[a-z]+,\s*)?(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
  if (longDateMatch) {
    const day = Number(longDateMatch[1]);
    const monthName = longDateMatch[2].toLowerCase();
    const year = Number(longDateMatch[3]);
    const monthIndex = MONTH_NAME_TO_INDEX[monthName];
    if (
      Number.isFinite(day) &&
      Number.isFinite(year) &&
      monthIndex !== undefined &&
      day >= 1 &&
      day <= 31
    ) {
      const parsedLong = new Date(year, monthIndex, day, 0, 0, 0, 0);
      if (!Number.isNaN(parsedLong.getTime())) return toYmd(parsedLong);
    }
  }

  const parsed = parseApiDateLike(str);
  if (!parsed) return null;
  return toYmd(parsed);
};

const slotIsAvailable = (slot) => {
  return Boolean(slot?.isAvailable ?? slot?.IsAvailable);
};

const getSlotStart = (slot) =>
  slot?.startTime ||
  slot?.StartTime ||
  slot?.startDateTime ||
  slot?.StartDateTime ||
  slot?.date ||
  getSlotPrimaryData(slot)?.startTime ||
  getSlotPrimaryData(slot)?.StartTime ||
  '';

const getSlotPrimaryData = (slot) => {
  const data = slot?.data || slot?.Data;
  if (Array.isArray(data) && data.length > 0) return data[0];
  return null;
};

const getSlotAvailabilityCount = (slot) =>
  slot?.availabilityCount ??
  slot?.AvailabilityCount ??
  getSlotPrimaryData(slot)?.availabilityCount ??
  getSlotPrimaryData(slot)?.AvailabilityCount ??
  0;

const formatAvailabilityLabel = (count) => `${count} avl`;

const getEntityId = (entity) => entity?.id ?? entity?.Id ?? null;
const getServiceName = (item) => item?.title || item?.Name || 'Service';
const getStaffName = (item) => item?.name || item?.Name || 'Staff';
const getSlotsArray = (value) => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  const keys = ['slots', 'Slots', 'data', 'Data', 'results', 'Results', 'items', 'Items', 'value', 'Value'];
  for (const k of keys) {
    if (Array.isArray(value[k])) return value[k];
  }
  return [];
};

const QuickViewScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { token, tenantId } = useSelector((state) => state.auth);
  const services = useSelector((state) => state.createAppointment.services);
  const staff = useSelector((state) => state.createAppointment.staff);

  const initialDate = parseRouteDate(route.params?.date);
  const [weekStart, setWeekStart] = useState(startOfWeek(initialDate));
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState(null);
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [activeCategory, setActiveCategory] = useState('service');
  const [draftServiceId, setDraftServiceId] = useState(null);
  const [draftStaffId, setDraftStaffId] = useState(null);
  const [hasPromptedFilter, setHasPromptedFilter] = useState(false);

  useEffect(() => {
    if (!services || services.length === 0) {
      dispatch(fetchServices());
    }
    if (!staff || staff.length === 0) {
      dispatch(fetchStaff());
    }
  }, [dispatch, services, staff]);

  useEffect(() => {
    const hasData = (services && services.length > 0) || (staff && staff.length > 0);
    if (!hasPromptedFilter && !selectedServiceId && hasData) {
      setActiveCategory('service');
      setDraftServiceId(selectedServiceId);
      setDraftStaffId(selectedStaffId);
      setIsFilterVisible(true);
      setHasPromptedFilter(true);
    }
  }, [hasPromptedFilter, selectedServiceId, selectedStaffId, services, staff]);

  const selectedService = useMemo(
    () => (services || []).find((item) => String(getEntityId(item)) === String(selectedServiceId)),
    [services, selectedServiceId]
  );

  const hasActiveFilter =
    selectedServiceId !== null || (selectedStaffId !== null && selectedStaffId !== undefined);

  const effectiveStaffIds = useMemo(() => {
    if (selectedStaffId !== null && selectedStaffId !== undefined) return [selectedStaffId];
    return (staff || []).map((member) => getEntityId(member)).filter((id) => id !== null);
  }, [selectedStaffId, staff]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart]
  );

  useEffect(() => {
    let active = true;

    const fetchAvailability = async () => {
      if (!selectedServiceId || !selectedService) {
        setAvailabilityMap({});
        return;
      }
      if (!token || !tenantId) return;

      if (!effectiveStaffIds || effectiveStaffIds.length === 0) {
        setError('No active staff available for quick view.');
        setAvailabilityMap({});
        return;
      }

      const until = addDays(weekStart, 6);
      const rangeStart = new Date(weekStart);
      rangeStart.setDate(1);
      rangeStart.setDate(rangeStart.getDate() - rangeStart.getDay());
      const rangeEnd = new Date(rangeStart);
      rangeEnd.setDate(rangeEnd.getDate() + 42);
      const fmtUTC = (d) => d.toISOString();

      setLoading(true);
      setError('');
      try {
        if (QUICK_VIEW_DEBUG) {
          console.log('[QuickView] fetching batch data', {
            weekStart: toYmd(weekStart),
            weekEnd: toYmd(until),
            selectedServiceId,
            selectedStaffId,
            effectiveStaffIds,
          });
        }

        const [workSchedules, blockTimes, bookedSlots] = await Promise.all([
          getWorkSchedulesByDateRange(fmtUTC(rangeStart), fmtUTC(rangeEnd), token, tenantId),
          getAllBlockTimesForStaff(effectiveStaffIds, token, tenantId),
          getBookedSlots(fmtUTC(rangeStart), fmtUTC(rangeEnd), token, tenantId).catch(() => []),
        ]);
        if (!active) return;

        const result = computeQuickViewWeek({
          workSchedules: Array.isArray(workSchedules) ? workSchedules : [],
          blockTimes: Array.isArray(blockTimes) ? blockTimes : [],
          bookedSlots: Array.isArray(bookedSlots) ? bookedSlots : [],
          weekDays,
          staffIds: effectiveStaffIds,
          service: selectedService,
          currentTime: Date.now(),
        });

        if (!active) return;
        if (QUICK_VIEW_DEBUG) {
          const keys = Object.keys(result);
          const keySummary = keys.map((key) => ({
            key,
            slotCount: result[key].length,
            availableCount: result[key].filter((s) => s.isAvailable).length,
          }));
          console.log('[QuickView] client-side availability', { keys, keySummary });
        }
        setAvailabilityMap(result || {});
      } catch (_err) {
        if (!active) return;
        setAvailabilityMap({});
        setError('Unable to load quick view slots.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchAvailability();
    return () => {
      active = false;
    };
  }, [effectiveStaffIds, selectedService, selectedServiceId, tenantId, token, weekDays, weekStart]);

  const openFilterModal = () => {
    setActiveCategory('service');
    setDraftServiceId(selectedServiceId);
    setDraftStaffId(selectedStaffId);
    setIsFilterVisible(true);
  };

  const closeFilterModal = () => {
    setIsFilterVisible(false);
    navigation.navigate('Home');
  };

  const clearDraftFilter = () => {
    setDraftServiceId(null);
    setDraftStaffId(null);
  };

  const applyFilter = () => {
    if (draftServiceId === null || draftServiceId === undefined) {
      Alert.alert('Alert', 'Please select service');
      return;
    }
    // Match legacy Quick View: applying filters always jumps to the current week.
    setWeekStart(startOfWeek(new Date()));
    setSelectedServiceId(draftServiceId);
    setSelectedStaffId(draftStaffId ?? null);
    setIsFilterVisible(false);
  };

  const clearAppliedFilter = () => {
    setSelectedServiceId(null);
    setSelectedStaffId(null);
    setAvailabilityMap({});
    setError('');
  };

  const toggleDraftOption = (id) => {
    if (activeCategory === 'service') {
      setDraftServiceId((prev) => (String(prev) === String(id) ? null : id));
      return;
    }
    setDraftStaffId((prev) => (String(prev) === String(id) ? null : id));
  };

  const findSlotsForDay = (ymd) => {
    if (!availabilityMap || typeof availabilityMap !== 'object') return [];
    const direct = getSlotsArray(availabilityMap[ymd]);
    if (direct.length > 0) return direct;

    const matchedKey = Object.keys(availabilityMap).find((key) => normalizeDateKey(key) === ymd);
    if (!matchedKey) return [];

    const value = getSlotsArray(availabilityMap[matchedKey]);
    if (value.length > 0) return value;

    // Fallback: infer day by slot start date when response keys don't map cleanly.
    const allSlots = Object.values(availabilityMap).flatMap((entry) => getSlotsArray(entry));
    return allSlots.filter((slot) => normalizeDateKey(getSlotStart(slot)) === ymd);
  };

  const openCreateFromSlot = (dayYmd, slot) => {
    const primaryData = getSlotPrimaryData(slot);
    const slotStaffId = primaryData?.staff ?? primaryData?.Staff ?? primaryData?.staffId ?? primaryData?.StaffId;
    const fallbackStaffId = selectedStaffId ?? null;
    const resolvedStaffId = slotStaffId ?? fallbackStaffId;
    const matchedStaff = (staff || []).find(
      (member) => String(getEntityId(member)) === String(resolvedStaffId)
    );

    if (!matchedStaff || !selectedService) {
      Alert.alert('Unable to open appointment', 'This slot is missing staff or service details.');
      return;
    }

    // Extract the time from the slot to pre-select
    const slotStart = getSlotStart(slot);
    const preselectedTime = formatTime12(slotStart);

    navigation.navigate('CreateAppointment', {
      date: dayYmd,
      selectedService: selectedService,
      selectedStaff: matchedStaff,
      preselectedTime: preselectedTime,
    });
  };

  const activeOptions = activeCategory === 'service' ? services || [] : staff || [];
  const showSelectServiceHint = !selectedServiceId && hasPromptedFilter && !isFilterVisible;

  useEffect(() => {
    if (!QUICK_VIEW_DEBUG || !selectedServiceId) return;
    const daySummary = weekDays.map((day) => {
      const ymd = toYmd(day);
      const rawSlots = findSlotsForDay(ymd);
      const availableSlots = rawSlots.filter(slotIsAvailable);
      return {
        day: ymd,
        rawSlotCount: rawSlots.length,
        availableSlotCount: availableSlots.length,
      };
    });
    console.log('[QuickView] resolved week summary', {
      weekStart: toYmd(weekStart),
      selectedServiceId,
      selectedStaffId,
      daySummary,
    });
  }, [availabilityMap, selectedServiceId, selectedStaffId, weekDays, weekStart]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => setWeekStart((prev) => addDays(prev, -7))}
         testID="quickviewscreen-touchableopacity-1-btn">
          <Ionicons name="chevron-back" size={18} color="#03A9F4" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {toDisplay(weekDays[0])} - {toDisplay(weekDays[6])}
        </Text>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => setWeekStart((prev) => addDays(prev, 7))}
         testID="quickviewscreen-touchableopacity-2-btn">
          <Ionicons name="chevron-forward" size={18} color="#03A9F4" />
        </TouchableOpacity>
      </View>

      <ScrollView horizontal style={styles.scroll} contentContainerStyle={styles.scrollContent} showsHorizontalScrollIndicator={false}>
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#03A9F4" size="large" />
          </View>
        )}
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {showSelectServiceHint && (
          <Text style={styles.infoText}>Select a service to load quick view availability.</Text>
        )}

        {selectedServiceId &&
          weekDays.map((day, index) => {
            const ymd = toYmd(day);
            const rawSlots = findSlotsForDay(ymd);
            const availableSlots = rawSlots.filter(slotIsAvailable);
            const isLastColumn = index === weekDays.length - 1;

            return (
              <View key={ymd} style={[styles.dayColumn, isLastColumn && styles.dayColumnLast]}>
                <View style={styles.dayHeaderVertical}>
                  <Text style={styles.dayNameText}>{WEEK_DAY_LABELS[index]}</Text>
                  <Text style={styles.dayDateNumberText}>{String(day.getDate()).padStart(2, '0')}</Text>
                </View>

                {availableSlots.length === 0 ? (
                  <Text style={styles.emptyText}>NA</Text>
                ) : (
                  <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={styles.slotListContent}>
                    {availableSlots.map((slot, slotIndex) => {
                      const start = getSlotStart(slot);
                      const availabilityCount = getSlotAvailabilityCount(slot);
                      return (
                        <TouchableOpacity
                          key={`${ymd}-${slotIndex}-${start}`}
                          style={styles.verticalSlotPill}
                          onPress={() => openCreateFromSlot(ymd, slot)}
                         testID={`quickviewscreen-touchableopacity-3-btn-${String(slot?.id ?? slot?.Id ?? slot?.key ?? slot?.orderId ?? slot?.OrderId ?? slot?.name ?? slot?.label ?? slot?.value ?? 'item')}`}>
                          <Text style={styles.slotText} numberOfLines={1}>
                            {formatTime12(start)}
                          </Text>
                          <Text style={styles.slotAvailabilityText} numberOfLines={1}>
                            {formatAvailabilityLabel(availabilityCount)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            );
          })}
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.bottomBarLeft}>
          {hasActiveFilter && (
            <TouchableOpacity style={styles.clearFilterBottom} onPress={clearAppliedFilter} testID="quickviewscreen-touchableopacity-4-btn">
              <Text style={styles.clearFilterBottomText}>Clear Filter</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.filterIconBottom} onPress={openFilterModal} testID="quickviewscreen-touchableopacity-5-btn">
          <Ionicons name="filter" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <Modal visible={isFilterVisible} transparent animationType="fade" onRequestClose={closeFilterModal}>
        <SafeAreaView style={styles.modalOverlay} edges={['bottom']}>
          <View style={styles.modalCard}>
            <View style={[styles.modalHeader, { height: 56 + insets.top, paddingTop: insets.top }]}>
              <Text style={styles.modalTitle}>Filter by</Text>
              <TouchableOpacity 
                style={[styles.modalClose, { top: insets.top + (56 - 30) / 2 }]} 
                onPress={closeFilterModal}
               testID="quickviewscreen-touchableopacity-6-btn">
                <Text style={styles.modalCloseText}>X</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.categoryPane}>
                {FILTER_CATEGORIES.map((category) => {
                  const selected = category.key === activeCategory;
                  return (
                    <TouchableOpacity
                      key={category.key}
                      style={[styles.categoryItem, selected && styles.categoryItemActive]}
                      onPress={() => setActiveCategory(category.key)}
                     testID={`quickviewscreen-touchableopacity-7-btn-${String(category?.id ?? category?.Id ?? category?.key ?? category?.orderId ?? category?.OrderId ?? category?.name ?? category?.label ?? category?.value ?? 'item')}`}>
                      <Text style={[styles.categoryText, selected && styles.categoryTextActive]}>
                        {category.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <ScrollView style={styles.optionsPane} contentContainerStyle={styles.optionsPaneContent}>
                {activeOptions.map((item) => {
                  const id = getEntityId(item);
                  if (id === null) return null;
                  const selected =
                    activeCategory === 'service'
                      ? String(draftServiceId) === String(id)
                      : String(draftStaffId) === String(id);

                  return (
                    <TouchableOpacity
                      key={String(id)}
                      style={styles.optionRow}
                      onPress={() => toggleDraftOption(id)}
                     testID={`quickviewscreen-touchableopacity-8-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={18}
                        color={selected ? '#25a2c2' : '#c8d1d8'}
                      />
                      <Text style={styles.optionText}>
                        {activeCategory === 'service' ? getServiceName(item) : getStaffName(item)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalClearButton} onPress={clearDraftFilter} testID="quickviewscreen-touchableopacity-9-btn">
                <Text style={styles.modalClearText}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalApplyButton} onPress={applyFilter} testID="quickviewscreen-touchableopacity-10-btn">
                <Text style={styles.modalApplyText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e6ea',
  },
  navButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#d9e3ea',
  },
  headerTitle: {
    color: '#27333b',
    fontSize: 14,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  filterAction: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterActionText: {
    marginLeft: 6,
    color: '#5e6b76',
    fontSize: 13,
    fontWeight: '600',
  },
  filterActionTextActive: {
    color: '#03A9F4',
  },
  clearAction: {
    paddingVertical: 4,
  },
  clearActionText: {
    color: '#03A9F4',
    fontSize: 12,
    fontWeight: '600',
  },
  selectionButton: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#d6dee6',
    borderRadius: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectionText: {
    color: '#1591b2',
    fontSize: 13,
    fontWeight: '500',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 6,
    paddingBottom: 30,
    flexDirection: 'row',
  },
  loadingContainer: {
    paddingVertical: 10,
    alignSelf: 'center',
    width: '100%',
  },
  errorText: {
    color: '#d9534f',
    fontSize: 13,
    marginBottom: 10,
    alignSelf: 'center',
    width: '100%',
  },
  infoText: {
    color: '#66727d',
    fontSize: 13,
    marginBottom: 10,
    alignSelf: 'center',
    width: '100%',
  },
  dayColumn: {
    width: 94,
    backgroundColor: '#fff',
    borderRightWidth: 1,
    borderRightColor: '#8899aa',
    alignItems: 'center',
  },
  dayColumnLast: {
    borderRightWidth: 1,
    borderRightColor: '#8899aa',
  },
  dayHeaderVertical: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e5ea',
    width: '100%',
    backgroundColor: '#f9f9f9',
  },
  dayNameText: {
    color: '#687480',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  dayDateNumberText: {
    color: '#27333b',
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    color: '#6f7b87',
    fontSize: 12,
    marginTop: 20,
    textAlign: 'center',
  },
  slotListContent: {
    paddingTop: 10,
    paddingBottom: 20,
    alignItems: 'center',
    width: '100%',
  },
  verticalSlotPill: {
    paddingVertical: 4,
    paddingHorizontal: 2,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: {
    color: '#03A9F4',
    fontSize: 13,
    fontWeight: '600',
  },
  slotAvailabilityText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  bottomBar: {
    height: 56,
    backgroundColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  bottomBarLeft: {
    flex: 1,
  },
  clearFilterBottom: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  clearFilterBottomText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  filterIconBottom: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#f2f5f7',
  },
  modalCard: {
    flex: 1,
    width: '100%',
    backgroundColor: '#fff',
  },
  modalHeader: {
    height: 56, // Base height without safe area
    backgroundColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '300',
  },
  modalClose: {
    position: 'absolute',
    left: 12,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  modalBody: {
    flexDirection: 'row',
    flex: 1,
  },
  categoryPane: {
    width: 116,
    backgroundColor: '#eeeeee',
    borderRightWidth: 1,
    borderRightColor: '#dce3e8',
  },
  categoryItem: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#d8dde2',
    backgroundColor: '#eeeeee',
  },
  categoryItemActive: {
    backgroundColor: '#25a2c2',
  },
  categoryText: {
    color: '#333',
    fontSize: 14,
  },
  categoryTextActive: {
    color: '#fff',
  },
  optionsPane: {
    flex: 1,
    backgroundColor: '#fff',
  },
  optionsPaneContent: {
    paddingVertical: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eceff2',
  },
  optionText: {
    marginLeft: 10,
    color: '#596673',
    fontSize: 14,
  },
  modalFooter: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e0e5ea',
  },
  modalClearButton: {
    width: 116,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e6e6e6',
  },
  modalClearText: {
    color: '#4e5963',
    fontSize: 14,
    fontWeight: '600',
  },
  modalApplyButton: {
    flex: 1,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#25a2c2',
  },
  modalApplyText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});

export default QuickViewScreen;
